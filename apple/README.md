# Fieldguide for iPhone and Mac

One SwiftUI app for iOS 27 and macOS 27. You photograph or open a paper form, and Fieldguide:

1. **reads it on the device** with Apple Vision (the image is never uploaded),
2. **rewrites every question in plain words** (Plain mode), in your language,
3. **explains any question** and can read the explanation aloud,
4. **checks the answers before you send** with deterministic rules: dates that contradict each other, a passport that expires too soon, a "Yes" with no details, a pre-ticked add-on that is not an official fee,
5. **shows exactly what left the device** in the privacy log.

## Hybrid AI with Firebase AI Logic

`AIRouter.swift` creates a `GenerativeModelSession` with
`.hybridModel(primary: FirebaseAI.SystemLanguageModel.default, secondary: ai.geminiModel(name: "gemini-3.5-flash-lite"))`.
Apple's on-device Foundation Model answers first. Gemini in the cloud answers only when the on-device model can't, and only ever sees the masked prompt.

| Situation | What Fieldguide asks Firebase AI Logic for | Where it runs |
|---|---|---|
| English, Spanish, French, German, Japanese… | hybrid, on device first | Apple Foundation Models |
| Hindi, Arabic, Vietnamese, Swahili… | cloud only | Gemini, with the masked prompt |
| **Strict privacy** switch | on device only | Apple model, or the built-in guide. Nothing is sent. |
| **Demo: no on-device model** switch | cloud only | Gemini, with the masked prompt |

The route that actually answered is read back from `response.rawResponse.modelVersion` and written to the privacy log.

## One engine on every platform

The app does **not** re-implement the safety logic in Swift. `Resources/engine.js` is the same
`src/engine/pii.js`, `checks.js` and `explain.js` that power the website and the Chrome extension,
run inside **JavaScriptCore**. The firewall (`assertClean`) is the final gate before any model call,
on device or cloud. Rebuild it after changing the web engine:

```bash
npm run build:apple-engine
```

## Build it

You need: a Mac with Apple silicon, macOS 27, Xcode 27, and Apple Intelligence turned on
(System Settings → Apple Intelligence & Siri). The iPhone Simulator uses the Mac's on-device model.

### 1. Firebase (one time)
1. Firebase console → project **fieldguide-dc13e** → Project settings → **Add app → Apple**.
   Bundle ID: `com.ashwinpareek.fieldguide`. Download **GoogleService-Info.plist** and put it in `apple/Fieldguide/`.
   (It is git-ignored.)
2. Build and run once (step 2). Xcode's console prints a line from **AppCheckCore** with a **debug token**.
   Firebase console → **Security → App Check → Apps** → the Apple app → ⋮ → **Manage debug tokens** → add it.
   Do this once for the Mac and once for the Simulator: each gets its own token.

### 2. Xcode project

**Option A (fastest, needs Homebrew):**
```bash
brew install xcodegen
cd apple && xcodegen && open Fieldguide.xcodeproj
```

**Option B (no Homebrew):**
1. Xcode → File → New → Project → **Multiplatform → App**. Name `Fieldguide`, organization identifier `com.ashwinpareek`, interface SwiftUI. Save it inside `apple/`.
2. Delete the generated `ContentView.swift` and `FieldguideApp.swift` (Move to Trash), and the generated `Assets.xcassets`.
3. Drag the folder `apple/Fieldguide` (all `.swift` files, `Views`, `Resources`, `Assets.xcassets`, `GoogleService-Info.plist`) into the project navigator. Choose **Copy items: off**, **Create groups**, target **Fieldguide** ticked.
4. File → **Add Package Dependencies** → `https://github.com/firebase/firebase-ios-sdk`, version **12.19.0** or later → add **FirebaseAILogic** and **FirebaseAppCheck** to the Fieldguide target.
5. Target → **Signing & Capabilities**: pick your Apple ID team. For macOS, under App Sandbox tick **Outgoing Connections (Client)** and **User Selected File: Read Only**.

### 3. Run
Choose **My Mac** or an **iPhone 17 Pro** simulator and press ⌘R. Tap **Try the sample visa form**.

## Demo script (60 seconds)
1. **Try the sample visa form.** The scan animation reads a photographed paper form on the device.
2. Turn on **Plain words.** Each printed question gets an ink line through it, and a plain version is written underneath (📱 = answered on this device).
3. Switch the language to **Hindi**. The rewrite goes to Gemini (☁︎) because Hindi isn't routed on device. Open **Privacy** to show the masked prompt: no name, no passport number.
4. Tap **?** on *Passport number*: an explanation with "stays here" and **Read aloud**.
5. **Check → Check my form.** The red NOT READY stamp lands: departure before arrival, passport valid under 6 months, a refusal with no details, a pension written as a salary, and the USD 149 "priority handling" that is not an official fee.
6. Turn on **Strict privacy** and show that nothing reaches the cloud.

## Files
- `AIRouter.swift`: hybrid routing, privacy log
- `Engine.swift`: JavaScriptCore bridge to the shared engine
- `OCR.swift`: Apple Vision text recognition, PDF rendering
- `FormParser.swift`: rows → fields (template for the demo form, generic "Label: value" for any other form)
- `AppModel.swift`: Plain mode, explanations, checks
- `Views/`: SwiftUI screens (paper-and-ink theme shared with the website)
- `Resources/`: `engine.js` (built), `examplia-ev1.json` (form template), `sample-form.png` (fictional form, drawn by `tools/make-sample-form.py`)
