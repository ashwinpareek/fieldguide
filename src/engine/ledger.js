// "What left this device" — an append-only log of every AI request and its route.
// The panel renders it live; nothing in here is ever uploaded.

const listeners = new Set();
const entries = [];

export const ROUTE = {
  ON_DEVICE: 'on_device',     // Gemini Nano / Apple Foundation Models, nothing sent
  IN_CLOUD: 'in_cloud',       // cloud Gemini via Firebase AI Logic, masked payload only
  LOCAL_RULES: 'local_rules', // deterministic code, no model at all
  BLOCKED: 'blocked',         // firewall stopped the request
  SHARED: 'shared',           // you chose to share a masked copy for family review
};

export function record(e) {
  const entry = {
    id: entries.length + 1,
    at: new Date(),
    task: e.task,
    route: e.route,
    reason: e.reason || '',
    asked: e.asked || '',     // inference mode requested from Firebase AI Logic
    source: e.source || '',   // response.inferenceSource reported back
    sensitiveDetected: e.sensitiveDetected || 0,
    sensitiveSent: [ROUTE.IN_CLOUD, ROUTE.SHARED].includes(e.route) ? (e.sensitiveSent || 0) : 0,
    bytesSent: [ROUTE.IN_CLOUD, ROUTE.SHARED].includes(e.route) ? (e.bytesSent || 0) : 0,
    payload: [ROUTE.IN_CLOUD, ROUTE.SHARED].includes(e.route) ? e.payload : undefined,
    ms: e.ms || 0,
  };
  entries.push(entry);
  listeners.forEach((fn) => fn(entry, entries));
  return entry;
}

export function totals() {
  return entries.reduce((t, e) => {
    t.requests++;
    t[e.route] = (t[e.route] || 0) + 1;
    t.sensitiveDetected += e.sensitiveDetected;
    t.sensitiveSent += e.sensitiveSent;
    t.bytesSent += e.bytesSent;
    return t;
  }, { requests: 0, sensitiveDetected: 0, sensitiveSent: 0, bytesSent: 0 });
}

export const all = () => entries.slice();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
