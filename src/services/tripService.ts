import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  addDoc,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import type {
  ConversationMessage,
  SavedTripRecord,
  TravelPlanResponse,
  TravelRequest,
} from '../shared/types';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  homeCity?: string;
  preferredAccommodation?: string;
  preferredFood?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

/**
 * Strip undefined values deeply so Firestore setDoc/updateDoc never rejects optional undefined fields.
 */
function stripUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefined(val);
      }
    }
    return out as T;
  }
  return obj;
}

export async function ensureUserProfile(): Promise<UserProfileRecord | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileRecord;
    }
    const profile = {
      uid: user.uid,
      displayName: clampStr(user.displayName || 'Traveller', 120),
      email: clampStr(user.email || '', 160),
      photoURL: clampStr(user.photoURL || '', 500),
      homeCity: '',
      preferredAccommodation: 'Comfortable Mid-Range Hotel',
      preferredFood: 'Local Cuisine & Vegetarian Options',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(updates: {
  displayName: string;
  homeCity: string;
  preferredAccommodation: string;
  preferredFood: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to update your profile.');
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      displayName: clampStr(updates.displayName || 'Traveller', 120),
      homeCity: clampStr(updates.homeCity, 120),
      preferredAccommodation: clampStr(updates.preferredAccommodation, 80),
      preferredFood: clampStr(updates.preferredFood, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveTripToFirestore(
  request: TravelRequest,
  plan: TravelPlanResponse
): Promise<SavedTripRecord> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to save this trip to My Trips.');
  }

  const tripId = plan.trip_id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `trips/${tripId}`;
  const title = clampStr(`${request.origin.split(',')[0]} to ${request.destination.split(',')[0]}`, 180);

  const payload = stripUndefined({
    tripId,
    ownerId: user.uid,
    title,
    origin: clampStr(request.origin, 120),
    destination: clampStr(request.destination, 120),
    departureDate: request.departureDate,
    returnDate: request.returnDate,
    travellers: request.adults + request.children,
    budgetInr: Number(request.budgetInr),
    status: plan.status,
    request,
    plan,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    const ref = doc(db, 'trips', tripId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        title: payload.title,
        origin: payload.origin,
        destination: payload.destination,
        departureDate: payload.departureDate,
        returnDate: payload.returnDate,
        travellers: payload.travellers,
        budgetInr: payload.budgetInr,
        status: payload.status,
        request: payload.request,
        plan: payload.plan,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
    return payload as unknown as SavedTripRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listUserTrips(): Promise<SavedTripRecord[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = 'trips';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', user.uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const records: SavedTripRecord[] = [];
    snap.forEach((d) => {
      records.push(d.data() as SavedTripRecord);
    });
    // Sort client-side by updated/created date descending to avoid composite index requirements
    records.sort((a, b) => {
      const aTime = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
      const bTime = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
      return bTime - aTime;
    });
    return records;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteSavedTrip(tripId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to delete a trip.');
  const path = `trips/${tripId}`;
  try {
    // Clean up messages first if any exist (bounded)
    const msgsQuery = query(
      collection(db, 'trips', tripId, 'messages'),
      where('ownerId', '==', user.uid),
      limit(50)
    );
    const msgsSnap = await getDocs(msgsQuery);
    await Promise.all(msgsSnap.docs.map((m) => deleteDoc(m.ref)));
    await deleteDoc(doc(db, 'trips', tripId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadTripMessages(tripId: string): Promise<ConversationMessage[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = `trips/${tripId}/messages`;
  try {
    const q = query(
      collection(db, 'trips', tripId, 'messages'),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as { toDate?: () => Date } | null;
      return {
        id: d.id,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: String(data.content || ''),
        createdAt: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (err) {
    // Fallback without orderBy in case index is building
    try {
      const fallbackQ = query(
        collection(db, 'trips', tripId, 'messages'),
        where('ownerId', '==', user.uid),
        limit(50)
      );
      const snap = await getDocs(fallbackQ);
      const items = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toDate?: () => Date; toMillis?: () => number } | null;
        return {
          id: d.id,
          role: (data.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
          content: String(data.content || ''),
          createdAt: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
          ms: ts?.toMillis ? ts.toMillis() : 0,
        };
      });
      items.sort((a, b) => a.ms - b.ms);
      return items.map(({ ms: _ms, ...rest }) => rest);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, path);
    }
  }
}

export async function addTripMessage(
  tripId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<ConversationMessage> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in required to save conversation messages.');
  }
  const path = `trips/${tripId}/messages`;
  const cleanContent = clampStr(content, 4000);
  try {
    const docRef = await addDoc(collection(db, 'trips', tripId, 'messages'), {
      ownerId: user.uid,
      role,
      content: cleanContent,
      createdAt: serverTimestamp(),
    });
    return {
      id: docRef.id,
      role,
      content: cleanContent,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
