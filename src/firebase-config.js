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

// reCAPTCHA v3 SITE key for App Check (the secret key lives only in the Firebase console).
export const recaptchaSiteKey = '6Ldj1jMuAAAAAGq18nzUwH0r1nZgLFatQpS2k1x2';

// Cloud fallback model used by Firebase AI Logic when on-device inference is unavailable.
export const cloudModel = 'gemini-3.5-flash-lite';
