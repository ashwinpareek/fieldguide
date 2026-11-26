// Voice: speech-to-text -> hybrid text request -> text-to-speech.
// Chrome's speech recognition can run on-device (processLocally). If it can't, we tell the
// user that their voice would go to the browser's speech service and ask before listening.
const SR = self.SpeechRecognition || self.webkitSpeechRecognition;

export const voiceSupported = () => !!SR;

const BCP = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', ja: 'ja-JP', ar: 'ar-SA', hi: 'hi-IN', zh: 'zh-CN', pt: 'pt-BR', ru: 'ru-RU', tr: 'tr-TR', vi: 'vi-VN', tl: 'fil-PH', sw: 'sw-KE' };

export async function localRecognition(lang) {
  try {
    if (SR?.available) {
      const a = await SR.available({ langs: [BCP[lang] || 'en-US'], processLocally: true });
      return a === 'available';
    }
  } catch {}
  return false;
}

export function listen(lang, { local } = {}) {
  return new Promise((resolve, reject) => {
    if (!SR) return reject(new Error('Speech recognition not supported in this browser'));
    const r = new SR();
    r.lang = BCP[lang] || 'en-US';
    r.interimResults = false;
    r.maxAlternatives = 1;
    if (local) try { r.processLocally = true; } catch {}
    r.onresult = (e) => resolve(e.results[0][0].transcript);
    r.onerror = (e) => reject(new Error(e.error));
    r.onend = () => resolve('');
    r.start();
  });
}

export function speak(text, lang) {
  if (!self.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP[lang] || 'en-US';
  u.rate = 0.92;
  speechSynthesis.speak(u);
}
export const stopSpeaking = () => self.speechSynthesis?.cancel();
