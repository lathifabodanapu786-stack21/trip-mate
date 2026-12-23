import express from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { TravelRequestSchema, TravelPlanResponseSchema } from './src/shared/types.ts';
import { runTravelPlanningWorkflow } from './server/agents/coordinator.ts';
import { callGeminiText, formatFriendlyGeminiError } from './server/geminiClient.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'TripMate AI',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    aviationStackConfigured: Boolean(process.env.AVIATIONSTACK_API_KEY?.trim()),
  });
});

// Standard JSON planning endpoint
app.post('/api/travel/plan', async (req, res) => {
  const parsed = TravelRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      error: 'Please fix the highlighted travel form errors.',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const plan = await runTravelPlanningWorkflow(parsed.data);
    return res.status(200).json(plan);
  } catch (err) {
    const friendly = formatFriendlyGeminiError(err);
    const isQuota = /\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(String(err));
    console.error('[POST /api/travel/plan] Error:', friendly);
    return res.status(isQuota ? 429 : 502).json({
      status: 'error',
      error: friendly,
    });
  }
});

// SSE streaming planning endpoint with genuine per-agent progress updates
app.post('/api/travel/plan/stream', async (req, res) => {
  const parsed = TravelRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      error: 'Invalid travel request details. Please review your form inputs.',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const heartbeat = setInterval(() => {
    if (!clientClosed) {
      res.write(': keep-alive\n\n');
    }
  }, 8000);

  try {
    sendEvent({
      type: 'stage',
      stage: 'validating',
      stageStatus: 'running',
      message: 'Understanding your travel request and validating dates, travellers, and budget...',
    });

    const plan = await runTravelPlanningWorkflow(parsed.data, (progress) => {
      sendEvent({ ...progress });
    });

    sendEvent({
      type: 'complete',
      stage: 'complete',
      stageStatus: 'done',
      message:
        plan.status === 'partial'
          ? 'Travel plan ready with a few unavailable live sections noted.'
          : 'Your complete travel plan is ready.',
      plan,
    });
  } catch (err) {
    const friendly = formatFriendlyGeminiError(err);
    console.error('[POST /api/travel/plan/stream] Error:', friendly);
    sendEvent({
      type: 'error',
      error: friendly,
    });
  } finally {
    clearInterval(heartbeat);
    if (!clientClosed) {
      res.end();
    }
  }
});

// Follow-up conversation endpoint tied to an existing travel plan
const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(3000),
      })
    )
    .max(20)
    .default([]),
  plan: TravelPlanResponseSchema.pick({
    trip_id: true,
    origin: true,
    destination: true,
    travel_dates: true,
    travellers: true,
    summary: true,
    budget_breakdown: true,
    daily_itinerary: true,
    hotel_recommendations: true,
  }),
});

app.post('/api/travel/chat', async (req, res) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid chat message payload.' });
  }

  const { message, history, plan } = parsed.data;
  const planContext = `Trip ID: ${plan.trip_id}
Route: ${plan.origin} -> ${plan.destination}
Dates: ${plan.travel_dates.departure} to ${plan.travel_dates.return} (${plan.travel_dates.days} days)
Travellers: ${plan.travellers}
Budget Target: ₹${plan.budget_breakdown.user_budget} | Estimated Total: ₹${plan.budget_breakdown.total}
Hotels: ${plan.hotel_recommendations.map((h) => h.name).join(', ') || 'None listed'}
Day themes: ${plan.daily_itinerary.map((d) => `Day ${d.day}: ${d.theme}`).join('; ')}`;

  const turnHistory = history.slice(-8).map((m) => ({
    type: (m.role === 'user' ? 'user_input' : 'model_output') as 'user_input' | 'model_output',
    content: [{ type: 'text' as const, text: m.content }],
  }));

  try {
    const { text } = await callGeminiText({
      label: 'TripFollowUpChat',
      systemInstruction: `You are TripMate AI, a warm, knowledgeable travel planning assistant. Answer follow-up questions about the user's saved trip clearly and concisely in plain prose or short bullet lists. Do not fabricate live ticket confirmations or real-time hotel availability. Here is the saved trip context:\n\n${planContext}`,
      input: [
        ...turnHistory,
        { type: 'user_input', content: [{ type: 'text', text: message }] },
      ],
      useSearch: false,
    });

    return res.json({ reply: text });
  } catch (err) {
    const friendly = formatFriendlyGeminiError(err);
    const isQuota = /\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(String(err));
    console.error('[POST /api/travel/chat] Error:', friendly);
    return res.status(isQuota ? 429 : 502).json({ error: friendly });
  }
});

// Mount Vite in dev or serve static build in production
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripMate AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TripMate AI server:', err);
  process.exit(1);
});
