import AVFoundation

/// Reads explanations aloud with the system voice (on device). For people who find reading forms hard.
@MainActor
final class Speaker {
    private let synth = AVSpeechSynthesizer()
    private static let codes = ["English": "en-US", "Spanish": "es-ES", "French": "fr-FR", "German": "de-DE", "Portuguese": "pt-BR",
                                "Italian": "it-IT", "Japanese": "ja-JP", "Chinese": "zh-CN", "Korean": "ko-KR", "Hindi": "hi-IN",
                                "Arabic": "ar-SA", "Vietnamese": "vi-VN", "Tagalog": "fil-PH", "Swahili": "sw-KE"]

    func say(_ text: String, lang: String) {
        if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
        let u = AVSpeechUtterance(string: text)
        u.voice = AVSpeechSynthesisVoice(language: Self.codes[lang] ?? "en-US")
        u.rate = AVSpeechUtteranceDefaultSpeechRate * 0.9
        synth.speak(u)
    }

    func stop() { synth.stopSpeaking(at: .immediate) }
}
