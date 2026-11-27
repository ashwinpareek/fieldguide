# Fieldguide

**A safety check for the forms that change your life.**
Fieldguide explains each question of a high-stakes form (visa, tax, insurance, benefits, medical intake) in plain words and in your language, keeps your personal data on your device, and catches mistakes before you submit.

Built for Google's **#BuildHybridAI 2026** with **Firebase AI Logic hybrid inference**: the device's own model first (Gemini Nano in Chrome, Apple Foundation Models on iPhone and Mac), cloud Gemini only with masked text.

- Live site and demo: https://fieldguide-weld.vercel.app (demo portal: `/demo/`)
- Chrome extension: download `fieldguide-extension.zip` from the site, or build it (below)
- Platforms: **Web** (Chrome) · **Chrome extension** · **iPhone and Mac** (SwiftUI, Apple Foundation Models via Firebase AI Logic, see [`apple/`](apple/README.md))
- One engine everywhere: the same `pii.js` + `checks.js` run in the browser, in the extension and inside the Apple app (JavaScriptCore).

> Fieldguide explains a form's own text. It is not legal, tax or immigration advice. The demo country (Republic of Examplia) is fictional.

---

## The problem

High-stakes forms rarely ask hard questions. They ask easy-looking ones, in formal language, with consequences hidden in a tick box. The people who struggle most are the same everywhere:

- **Second-language speakers**, who understand the words but not what an answer commits them to
- **Elderly people**, who hand their passport number to a stranger to get help
- **People with cognitive disabilities or dyslexia**, facing walls of legal text

Generic AI assistants make this worse in one way: to help, they want you to paste your personal data into a cloud chat.

## Three ideas: Understand · Protect · Verify

1. **Understand**: each question and the declaration explained in plain words, in your language (hybrid AI).
2. **Protect**: personal data stays on the device; code decides what may reach the cloud, and every request is logged.
3. **Verify**: deterministic rules catch contradictions, unofficial fees and look-alike sites before you pay.

## What Fieldguide does

| # | Feature | Where it runs |
|---|---|---|
| 1 | **Field explainer**: plain words, why it matters, the common mistake, what to check. Grounded in the form's own help text and a per-site guide | On-device (Gemini Nano), cloud fallback with masked text |
| 2 | **PII firewall**: passport, ID, card (Luhn), IBAN (mod-97), SSN, phone, email and protected-label fields are found by deterministic code and never placed in a prompt | Local code, no model |
| 3 | **Contradiction radar**: e.g. "unemployed" + salary + employer; passport expiring < 6 months after arrival; refusal "yes" with no details; tourist visa with a business host | Local rules |
| 4 | **Submission check**: intercepts submit; checks required answers, conflicts, fees against the official schedule, and whether the host is the official portal (look-alike sites) | Local rules |
| 5 | **Explain my declaration**: the legal paragraph above the tick box as the plain promises you are making; serious ones marked | On-device, cloud fallback (form text only) |
| 6 | **Personal facts vault**: confirmed answers, AES-256-GCM encrypted with a non-extractable key in IndexedDB; prefills the next form and warns when an answer changes | On-device only (`ONLY_ON_DEVICE`, never cloud) |
| 7 | **Family review**: share a masked copy with one trusted person (Google sign-in); they comment, protected fields stay hidden, only you submit | Firestore + Auth, masked snapshot |
| + | **Voice**: speech-to-text (on-device recognition when Chrome supports it, otherwise asks first) → hybrid text request → read-aloud | Hybrid |
| + | **What left this device**: a live log of every AI request: on-device / cloud (with the exact masked payload) / local rules / blocked | Local |

## Proof, not claims

- `npm test`: 10 unit tests (firewall detectors, contradiction rules).
- `npm run eval`: builds every prompt Fieldguide would send for 500 synthetic applicants (4,500 prompts) and checks them against the raw answers. Result: **0 raw answers leaked**; 100% of identifiers typed into a question removed. See [`docs/EVAL.md`](docs/EVAL.md).
- In the panel, **Protect** tab: every AI request shows the mode Fieldguide asked Firebase AI Logic for (`PREFER_ON_DEVICE` / `ONLY_ON_DEVICE` / `ONLY_IN_CLOUD`), the `inferenceSource` it got back, why, the latency, and the exact masked payload for cloud calls.
- **Four hybrid states you can switch live** (Protect tab): on-device → *Simulate: no on-device model* (masked cloud) → *Strict privacy* (cloud refused, on-device or rules) → offline/no model (rules only).

Where the hybrid SDK is called at runtime: `src/engine/ai.js` (`getGenerativeModel(fb.ai, { mode, inCloudParams, onDeviceParams })`, `response.inferenceSource`), initialised with App Check in `src/engine/firebase.js`.

## How the hybrid inference works

```
form DOM ──► extract.js (deterministic: labels, help text, types, fees, declaration)
                │
                ├─► checks.js ─────────────── contradictions, fees, site, required   (rules, no AI)
                │
                └─► pii.maskedFieldContext()   one field at a time; sensitive values → [PROTECTED],
                         │                    other values → shape only ("date", "number", "text")
                         ▼
                    ai.run(task)  ── pii.assertClean(prompt, rawValues) ──► BLOCKED if anything leaks
                         │
                         ▼  routing policy (src/engine/ai.js)
             ┌───────────┴─────────────────────────────────────────────┐
   private task (vault)          language en/es/ja/de/fr          any other language
   ONLY_ON_DEVICE                PREFER_ON_DEVICE                  ONLY_IN_CLOUD (masked)
   no model → rules, never cloud Nano, or cloud if unavailable     "Never use cloud" switch → ONLY_ON_DEVICE
                         │
                         ▼
          response.inferenceSource → ledger.js ("What left this device")
```

Why this split matters:

- **Privacy is enforced by code, not by a model.** The model never decides what is sensitive. The firewall runs on every outbound prompt and on the family-review snapshot, and compares against the raw answers on the page.
- **The model only ever sees the field it is helping with.** That keeps prompts small enough for Gemini Nano and Apple Foundation Models, and limits what could ever leave.
- **Language decides the route, and the user sees it.** Chrome's on-device model supports English, Spanish, Japanese, German and French. Arabic, Hindi, Chinese and others go to cloud Gemini, masked, with the reason shown.
- **Rules decide, AI explains.** Blocking a submission or flagging a fee is deterministic and testable. AI is used where it is good: plain-language explanation and translation.

### Firebase products used

| Product | Job |
|---|---|
| **Firebase AI Logic** (`firebase/ai`) | `getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })` with `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`; structured JSON output (`responseConstraint` on-device); `inferenceSource` read back per response — see `src/engine/ai.js` |
| **App Check** | reCAPTCHA Enterprise (Fraud Defense) on the web; debug tokens for localhost and the extension origin |
| **Remote Config** | Per-site guides (`fieldguide_guides`): official fee schedule, official hosts, passport-validity rule, field notes. New portal or fee change = no release |
| **Firestore** | Family-review snapshots (masked) and comments; rules in `firestore.rules` allow only the owner and the one verified reviewer email |
| **Authentication** | Anonymous for the applicant, Google sign-in for the reviewer |

## Project structure

```
src/engine/   pii.js (firewall) · ai.js (hybrid router) · ledger.js · extract.js · checks.js
              explain.js · declaration.js · vault.js · voice.js · review.js · guides.js · firebase.js
src/adapters/ page.js  — the only code that touches the host page DOM
src/ui/       panel.js + panel.css — the Fieldguide panel (shadow DOM), same code in-page and in the extension
demo/         fictional Examplia eVisa portal (with "Fill sample answers" and a look-alike-site mode)
review/       reviewer page for family review
extension/    MV3: content script bridge + side panel (engine runs in the extension origin)
apple/        SwiftUI app for iOS 27 + macOS 27: Vision OCR of paper forms, Plain mode, hybrid Apple FM → Gemini, same JS engine via JavaScriptCore
index.html    landing page: paper & ink theme; motion built from my motion-library modules (papers, sticker, ink dissolve, keyhole, wordmark)
```

## Run it

```bash
npm install
npm run dev            # http://localhost:5173  (landing), /demo/ (portal), /review/
npm run build:ext      # builds dist-ext/ and public/fieldguide-extension.zip
npm run build          # production build of the site into dist/
```

### Firebase setup (5 minutes)

1. Create a Firebase project → **AI Logic → Get started → Gemini Developer API**.
2. Register a **Web app** and paste its config into `src/firebase-config.js`.
3. **Authentication**: enable Anonymous and Google. **Firestore**: create a database, deploy `firestore.rules`.
4. **App Check**: register the web app with a score-based reCAPTCHA Enterprise key; put the key ID in `src/firebase-config.js`. For localhost and the extension, register the debug token printed in the console.

Without a config, Fieldguide runs in **local rules mode**: explanations come from the site guide, all checks still work, nothing leaves the device.

### On-device model

Desktop Chrome with Gemini Nano (built-in AI). Check `chrome://on-device-internals`. If the model is missing or still downloading, Firebase AI Logic falls back to the cloud (masked), and the panel says so.

### Install the extension

`chrome://extensions` → Developer mode → **Load unpacked** → select `dist-ext/` (or unzip `fieldguide-extension.zip`). Open any page with a form and click the Fieldguide icon. The side panel runs the engine; the content script only reads the form, marks fields and holds submit while the check runs.

## Try the demo in 60 seconds

1. Open `/demo/`, click **Fill sample answers** (fictional data with three planted mistakes).
2. Click **Valid until**: the explanation appears; the badge shows *On this device* (or *Cloud · masked* / *Local rules*).
3. Switch the language to **العربية**: the route changes to cloud; open **Privacy log** and expand *Exactly what was sent* — no passport number, no dates, 0 sensitive values.
4. Open **Checks**: three conflicts are flagged and outlined on the form. Click **Explain my declaration**.
5. Tick the declaration and press **Pay and submit**: the submission check blocks it and also flags the USD 149 "priority handling" add-on as not on the official fee schedule.
6. Open `/demo/?lookalike=1` and submit again: the site check fails because the host is not the official portal.

## Honest limits

- Masking is pattern- and label-based. It is tested on common formats, but unusual identifiers in free-text answers could be missed; that is why free-text *values* are never sent at all (only their shape).
- Guides exist for one deep vertical (visa); the engine works on any form, with lighter explanations elsewhere.
- Voice recognition is only fully on-device where Chrome supports `processLocally`; otherwise Fieldguide asks before listening.

## Built during the hackathon

Everything in this repository was written during the #BuildHybridAI submission period (new project). The landing page combines modules from my own motion library (`ashwinpareek/motion-library`: scene runtime, stickers, ink dissolve, keyhole, block wordmark) into new Fieldguide-specific pieces.

## License

Apache-2.0. See `LICENSE`.
