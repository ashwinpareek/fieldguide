# Fieldguide · demo video (2:55)

Style: Ashwin's roll-down comp (purple 3D glides, big 3D pointer, pixel dissolve, paper roll-down after a click), re-skinned to the paper-and-ink palette. English voice-over + burned-in English captions. 1920×1080, 30 fps.

## Clips to record (QuickTime: File → New Screen Recording, or Simulator ⏺)
Record each clip silently, 1440×900 browser window or the Simulator, cursor visible. Keep 2 s of stillness at the start and end of each.

| # | Where | What to do | Length |
|---|---|---|---|
| C1 | Chrome, `/demo/` | Click **Fill sample answers**. Scroll slowly through the form. | 10 s |
| C2 | Chrome, `/demo/` | Panel → turn on **Plain words**. Let the lines write themselves (●). Scroll down through 2–3 sections. | 15 s |
| C3 | Chrome | Click **Valid until** → explanation appears → click **🔊 Read aloud** (keep audio off). | 8 s |
| C4 | Chrome | Language → **العربية**. Plain lines rewrite in Arabic (☁). | 8 s |
| C5 | Chrome | **Protect** tab → open "Exactly what was sent" on one cloud entry. Hover the masked `[PROTECTED]`. | 10 s |
| C6 | Chrome | Tick **Strict privacy** → click a question → log shows "cloud refused". | 8 s |
| C7 | Chrome | Tick declaration → **Pay and submit** → the submission check sheet (fee USD 149 flagged). | 10 s |
| C8 | Chrome | `/demo/?lookalike=1` → submit → "NOT the official site". | 6 s |
| C9 | Chrome extension | Side panel open on the demo portal (shows it works as an extension). | 6 s |
| C10 | iPhone Simulator | Home → **Try the sample visa form** → scan animation → form appears. | 10 s |
| C11 | iPhone Simulator | **Plain words** on → lines write in (📱). Scroll. | 12 s |
| C12 | iPhone Simulator | Language → **Hindi** → lines rewrite (☁). | 8 s |
| C13 | iPhone Simulator | **Check** → **Check my form** → stamp lands. Scroll the cards. | 10 s |
| C14 | Mac app | **Privacy** tab: "18 on this device · 0 personal answers sent", open one entry. | 8 s |

## Script

| Time | Picture | Voice-over (≈150 words/min) | Caption on screen |
|---|---|---|---|
| 0:00–0:12 | Paper form drops in and rolls down. Pen strokes highlight "Means of subsistence…", "occupational status". | Some forms decide where you can live, work, or see your family. And they are written in a language most people don't speak: legal English. | Some forms change your life. |
| 0:12–0:27 | Big numbers dissolve in: **12.2 M** applications · **1 in 7 refused** (Schengen 2025). Then: **26 M+** people in the US with limited English. | Last year one in seven Schengen visa applications was refused. Millions of people fill these forms in a second language, and the people who need help most are the last people who should paste a passport number into a chatbot. | 1 in 7 refused · 26 M+ limited English |
| 0:27–0:35 | Logo card: FIELDGUIDE. Three words stamp in: Understand · Protect · Verify. | This is Fieldguide: a safety check for high-stakes forms, built on Firebase AI Logic hybrid inference. | Understand · Protect · Verify |
| 0:35–0:58 | C1 → C2 (Plain words writing in, ● on device) | Turn on Plain words and every question on the page is rewritten, right on the form, by Gemini Nano running in Chrome. Nothing about your answers is sent. | Gemini Nano · on this device |
| 0:58–1:10 | C3 → C4 (Arabic, ☁) | Tap any question for what it means and the common mistake. Switch to Arabic, which Nano doesn't support yet, and Fieldguide routes to Gemini in the cloud, but only with the masked question. | Not on device yet → cloud, masked |
| 1:10–1:28 | C5 → C6 (log, payload, strict) | Every request is logged: the mode we asked Firebase AI Logic for, who answered, and the exact text that left. A deterministic firewall, not a model, decides what is private. And with strict privacy on, the cloud is refused entirely. | 4,500 prompts tested · 0 answers leaked |
| 1:28–1:48 | C7 → C8 (submission check, look-alike) | Before you submit, rules check what AI shouldn't: departure before arrival, a passport that expires too soon, a pre-ticked add-on that isn't an official fee, and a look-alike website. | Rules decide. AI explains. |
| 1:48–1:54 | C9 | The same panel runs as a Chrome extension on any form. | Chrome extension |
| 1:54–2:24 | C10 → C11 → C12 → C13 (iPhone) | Many forms are still paper. On iPhone, photograph the form: Apple Vision reads it on the device, Apple's Foundation Model rewrites every question through Firebase AI Logic, and Gemini takes over only when the device can't, like Hindi. Then the same check: not ready to send. | Apple Foundation Models · Firebase AI Logic |
| 2:24–2:38 | C14 (Mac Privacy: 18 / 0) + diagram: one engine → Web · Extension · iPhone · Mac | Eighteen requests, all on this device. Zero personal answers sent. The firewall and rules are one JavaScript engine running in Chrome, in the extension, and inside the Apple app, so privacy can't drift between platforms. | One engine · four platforms |
| 2:38–2:50 | Firebase product strip: AI Logic · App Check · Remote Config · Firestore · Auth. Then family review comment bubble. | App Check protects every call, Remote Config updates fee schedules without a release, and Firestore lets a family member review a masked copy. | Built on Firebase |
| 2:50–2:55 | Paper rolls up into the logo. URL. | Fieldguide. Understand the form, keep your data, catch the mistake before it costs you. | fieldguide-weld.vercel.app |

Sources for the numbers: Schengen 2025 (European Commission data via AXA Schengen); US limited English proficiency (Migration Policy Institute). See `docs/DEVPOST.md`.
