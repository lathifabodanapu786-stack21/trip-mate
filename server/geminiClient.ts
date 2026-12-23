import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 45000,
      },
    });
  }
  return cachedClient;
}

export interface SearchSource {
  title: string;
  url: string;
}

export function isNonRetryableApiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  const status = (error as { status?: number })?.status;
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 429) {
    return true;
  }
  return /\b(429|401|403|404)\b|RESOURCE_EXHAUSTED|quota|rate limit|API_KEY_INVALID|PERMISSION_DENIED/i.test(
    msg
  );
}

export function formatFriendlyGeminiError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (/GEMINI_API_KEY is not configured/i.test(msg)) {
    return 'The AI planning service is not configured yet. Please check your API key in Settings > Secrets.';
  }
  if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
    return 'The Gemini API quota or rate limit for the current key has been reached. Please wait and retry later, or select a higher-quota API key in Settings > Secrets.';
  }
  if (/\b(401|403)\b|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
    return 'The configured Gemini API key was rejected. Please verify or update it in Settings > Secrets.';
  }
  return msg;
}

export function extractJsonFromText<T>(raw: string): T {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      return JSON.parse(fenceMatch[1].trim()) as T;
    }
    const firstObj = trimmed.indexOf('{');
    const lastObj = trimmed.lastIndexOf('}');
    const firstArr = trimmed.indexOf('[');
    const lastArr = trimmed.lastIndexOf(']');

    let slice = '';
    if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr) && lastObj > firstObj) {
      slice = trimmed.slice(firstObj, lastObj + 1);
    } else if (firstArr !== -1 && lastArr > firstArr) {
      slice = trimmed.slice(firstArr, lastArr + 1);
    }
    if (slice) {
      return JSON.parse(slice) as T;
    }
    throw new Error('Could not parse structured JSON from model response.');
  }
}

export function extractCitations(steps: unknown): SearchSource[] {
  const sources: SearchSource[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(steps)) return sources;

  for (const step of steps) {
    if (step && typeof step === 'object' && (step as { type?: string }).type === 'model_output') {
      const content = (step as { content?: unknown[] }).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (block && typeof block === 'object' && (block as { type?: string }).type === 'text') {
          const annotations = (block as { annotations?: unknown[] }).annotations;
          if (!Array.isArray(annotations)) continue;
          for (const ann of annotations) {
            if (
              ann &&
              typeof ann === 'object' &&
              (ann as { type?: string }).type === 'url_citation'
            ) {
              const url = String((ann as { url?: string }).url || '').trim();
              const title = String((ann as { title?: string }).title || url).trim();
              if (url && !seen.has(url)) {
                seen.add(url);
                sources.push({ title, url });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

export async function withRetry<T>(
  label: string,
  fn: () => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      console.warn(
        `[${label}] Attempt ${attempt}/${maxAttempts} failed:`,
        error instanceof Error ? error.message : error
      );
      if (isNonRetryableApiError(error)) {
        throw error;
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }
  }
  throw lastError;
}

export async function callGeminiJson<T>(options: {
  label: string;
  systemInstruction: string;
  prompt: string;
  schema?: Record<string, unknown>;
  useSearch?: boolean;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}): Promise<{ data: T; sources: SearchSource[] }> {
  const ai = getGeminiClient();

  return withRetry(
    options.label,
    async () => {
      const basePayload: Record<string, unknown> = {
        model: GEMINI_MODEL,
        system_instruction: options.systemInstruction,
        input: options.prompt,
        store: false,
        stream: false,
        generation_config: {
          thinking_level: options.thinkingLevel ?? 'low',
        },
      };

      if (options.useSearch) {
        basePayload.tools = [{ type: 'google_search' }];
      }

      if (options.schema) {
        basePayload.response_format = {
          type: 'text',
          mime_type: 'application/json',
          schema: options.schema,
        };
      }

      let interaction: { output_text?: string; steps?: unknown };
      try {
        interaction = (await ai.interactions.create(
          basePayload as Parameters<typeof ai.interactions.create>[0]
        )) as { output_text?: string; steps?: unknown };
      } catch (err) {
        if (isNonRetryableApiError(err)) {
          throw err;
        }
        // Only fall back when a search + response_format incompatibility error happens
        if (options.useSearch && options.schema) {
          const fallbackPayload: Record<string, unknown> = { ...basePayload };
          delete fallbackPayload.response_format;
          fallbackPayload.input = `${options.prompt}\n\nIMPORTANT: Return ONLY valid JSON matching the requested shape. No prose before or after the JSON.`;
          interaction = (await ai.interactions.create(
            fallbackPayload as Parameters<typeof ai.interactions.create>[0]
          )) as { output_text?: string; steps?: unknown };
        } else {
          throw err;
        }
      }

      const text = interaction.output_text;
      if (!text || !text.trim()) {
        throw new Error(`Empty response received from model for ${options.label}.`);
      }

      const data = extractJsonFromText<T>(text);
      const sources = extractCitations(interaction.steps);
      return { data, sources };
    },
    3
  );
}

export async function callGeminiText(options: {
  label: string;
  systemInstruction: string;
  input:
    | string
    | Array<{ type: 'user_input' | 'model_output'; content: Array<{ type: 'text'; text: string }> }>;
  useSearch?: boolean;
}): Promise<{ text: string; sources: SearchSource[] }> {
  const ai = getGeminiClient();

  return withRetry(
    options.label,
    async () => {
      const payload: Record<string, unknown> = {
        model: GEMINI_MODEL,
        system_instruction: options.systemInstruction,
        input: options.input,
        store: false,
        stream: false,
        generation_config: {
          thinking_level: 'minimal',
        },
      };
      if (options.useSearch) {
        payload.tools = [{ type: 'google_search' }];
      }
      const interaction = (await ai.interactions.create(
        payload as Parameters<typeof ai.interactions.create>[0]
      )) as { output_text?: string; steps?: unknown };
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error(`Empty text response from model for ${options.label}.`);
      }
      return { text, sources: extractCitations(interaction.steps) };
    },
    2
  );
}
