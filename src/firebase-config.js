// Web app config from Firebase console → Project settings → Your apps.
// These values are public identifiers, not secrets. Access is protected by App Check.
export const firebaseConfig = {
  apiKey: 'AIzaSyBCyLIFzm79xL-buxq_BUaIHxbzprzOxuM',
  authDomain: 'fieldguide-dc13e.firebaseapp.com',
  projectId: 'fieldguide-dc13e',
  storageBucket: 'fieldguide-dc13e.firebasestorage.app',
  messagingSenderId: '944689477406',
  appId: '1:944689477406:web:024fc1e9c1ddb127677b0f',
  measurementId: 'G-0GKWT79CE4',
};

// App Check provider. 'enterprise' = reCAPTCHA Enterprise (Fraud Defense) score-based key, 'v3' = classic reCAPTCHA v3.
export const recaptchaProvider = 'enterprise';
// Public SITE key / key ID. No secret ever goes in this file.
export const recaptchaSiteKey = '6LdovjMuAAAAAHq2f3ltRiiR2pghsFRKUQrNNRsF';

// Cloud fallback model used by Firebase AI Logic when on-device inference is unavailable.
export const cloudModel = 'gemini-3.5-flash-lite';
