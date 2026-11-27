// Family review: share a MASKED snapshot with one trusted person.
// Protected fields (IDs, numbers, contact, birth date) are replaced before upload and the
// snapshot passes the same firewall as AI requests. The reviewer can comment; only the owner submits.
import { auth, db } from './firebase.js';
import { isSensitiveLabel, assertClean, scrubText } from './pii.js';
import { record, ROUTE } from './ledger.js';

export function snapshot({ fields, contradictions, declaration, site }) {
  return {
    site: site?.name || location.hostname,
    fields: fields.filter((f) => f.type !== 'checkbox').map((f) => ({
      key: f.key,
      label: scrubText(f.label).text,
      section: f.section || '',
      // Protected fields hidden; choices shown as the words the user picked; free text still scrubbed for stray IDs.
      answer: !f.value ? '' : isSensitiveLabel(f.label) ? '🔒 protected'
        : f.display ? f.display
        : ['text', 'textarea', 'search'].includes(f.type) ? scrubText(String(f.value)).text : String(f.value),
      required: !!f.required,
    })),
    flags: contradictions.map((c) => ({ title: c.title, detail: scrubText(c.detail).text, severity: c.severity, fields: c.fields })),
    declaration: declaration || null,
  };
}

export async function shareForReview(snap, reviewerEmail, rawValues) {
  const check = assertClean(snap, rawValues);
  if (!check.clean) {
    record({ task: 'Share for family review', route: ROUTE.BLOCKED, reason: 'Firewall found sensitive values in the snapshot; nothing uploaded', sensitiveDetected: check.found.length });
    throw new Error('Blocked: the snapshot still contained sensitive values.');
  }
  const a = await auth(); const f = await db();
  if (!a || !f) throw new Error('Family review needs Firebase to be configured.');
  const { signInAnonymously } = a.authMod;
  if (!a.auth.currentUser) await signInAnonymously(a.auth);
  const { collection, addDoc, serverTimestamp } = f.fsMod;
  const ref = await addDoc(collection(f.db, 'reviews'), {
    ...snap, ownerUid: a.auth.currentUser.uid, reviewerEmail: reviewerEmail.trim().toLowerCase(), createdAt: serverTimestamp(), status: 'open',
  });
  record({ task: 'Share for family review', route: ROUTE.SHARED, reason: `Masked copy shared with ${reviewerEmail}`, bytesSent: check.bytes, sensitiveSent: 0, payload: `${snap.fields.length} answers (protected fields hidden), ${snap.flags.length} flags` });
  return ref.id;
}

export async function watchComments(reviewId, onChange) {
  const f = await db(); if (!f) return () => {};
  const { collection, query, orderBy, onSnapshot } = f.fsMod;
  return onSnapshot(query(collection(f.db, 'reviews', reviewId, 'comments'), orderBy('at')), (s) => onChange(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

// Reviewer side
// Load Auth BEFORE the click so signInWithPopup runs inside the user's click (browsers block popups otherwise).
// If a popup is still blocked, fall back to a full-page redirect.
export async function reviewerAuth() {
  const a = await auth(); if (!a) throw new Error('Firebase not configured');
  const { GoogleAuthProvider, getRedirectResult } = a.authMod;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' }); // always lets the reviewer choose which Google account
  try { await getRedirectResult(a.auth); } catch {}
  await a.auth.authStateReady?.();
  return { a, provider };
}

export function reviewerSignIn({ a, provider }) {
  const { signInWithPopup, signInWithRedirect } = a.authMod;
  return signInWithPopup(a.auth, provider).then((r) => r.user).catch((e) => {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(a.auth, provider);
    throw e;
  });
}

export async function reviewerSignOut({ a }) { await a.authMod.signOut(a.auth); }

export async function loadReview(id) {
  const f = await db();
  const { doc, getDoc } = f.fsMod;
  const s = await getDoc(doc(f.db, 'reviews', id));
  if (!s.exists()) throw new Error('Review not found or not shared with you.');
  return s.data();
}

export async function addComment(id, fieldKey, text) {
  const a = await auth(); const f = await db();
  const { collection, addDoc, serverTimestamp } = f.fsMod;
  await addDoc(collection(f.db, 'reviews', id, 'comments'), { fieldKey: fieldKey || null, text: text.slice(0, 1000), by: a.auth.currentUser.email || 'reviewer', uid: a.auth.currentUser.uid, at: serverTimestamp() });
}
