// Lazy Firebase bootstrap: App, App Check, Auth, Firestore, Remote Config, AI Logic.
import { firebaseConfig, recaptchaSiteKey, recaptchaProvider } from '../firebase-config.js';

let ctx = null;

export const hasFirebase = () => !!firebaseConfig;

export async function firebase() {
  if (ctx) return ctx;
  if (!firebaseConfig) return (ctx = { ready: false });
  const [{ initializeApp }, appCheckMod, { getAI, GoogleAIBackend }] = await Promise.all([
    import('firebase/app'),
    import('firebase/app-check'),
    import('firebase/ai'),
  ]);
  const app = initializeApp(firebaseConfig);
  if (recaptchaSiteKey) {
    // Debug tokens (accepted by the hackathon) for local dev and the extension origin, where reCAPTCHA can't run.
    if (['localhost', '127.0.0.1'].includes(location.hostname) || /^(chrome|safari-web|moz)-extension:$/.test(location.protocol)) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    appCheckMod.initializeAppCheck(app, {
      provider: recaptchaProvider === 'v3' ? new appCheckMod.ReCaptchaV3Provider(recaptchaSiteKey) : new appCheckMod.ReCaptchaEnterpriseProvider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  ctx = { ready: true, app, ai };
  return ctx;
}

export async function auth() {
  const c = await firebase();
  if (!c.ready) return null;
  if (!c.auth) {
    const m = await import('firebase/auth');
    c.auth = m.getAuth(c.app);
    c.authMod = m;
  }
  return c;
}

export async function db() {
  const c = await firebase();
  if (!c.ready) return null;
  if (!c.db) {
    const m = await import('firebase/firestore');
    c.db = m.getFirestore(c.app);
    c.fsMod = m;
  }
  return c;
}

export async function remoteConfig(defaults) {
  const c = await firebase();
  if (!c.ready) return null;
  if (!c.rc) {
    const m = await import('firebase/remote-config');
    c.rc = m.getRemoteConfig(c.app);
    c.rc.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
    c.rc.defaultConfig = defaults;
    c.rcMod = m;
    try { await m.fetchAndActivate(c.rc); } catch { /* offline: defaults stay */ }
  }
  return c;
}
