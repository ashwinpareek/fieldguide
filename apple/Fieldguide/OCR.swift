import Foundation
import CoreGraphics
import ImageIO
import Vision

/// Reads a photographed or scanned paper form ON THIS DEVICE with Apple Vision.
/// Nothing about the image leaves the device; only masked field context is ever sent anywhere.
enum OCR {
    struct Line { let text: String; let box: CGRect }

    static func lines(in image: CGImage) async throws -> [String] {
        try await Task.detached(priority: .userInitiated) {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = true
            let handler = VNImageRequestHandler(cgImage: image, options: [:])
            try handler.perform([request])
            let observations = request.results ?? []
            let items: [Line] = observations.compactMap { obs in
                guard let top = obs.topCandidates(1).first else { return nil }
                return Line(text: top.string, box: obs.boundingBox)
            }
            return groupIntoRows(items)
        }.value
    }

    /// Vision can split "Label:" and the handwritten value into separate boxes.
    /// Join boxes that sit on the same row, left to right, top to bottom.
    static func groupIntoRows(_ items: [Line]) -> [String] {
        let sorted = items.sorted { $0.box.midY > $1.box.midY }
        var rows: [[Line]] = []
        for item in sorted {
            if let last = rows.last?.first, abs(last.box.midY - item.box.midY) < max(0.006, min(last.box.height, item.box.height) * 0.5) {
                rows[rows.count - 1].append(item)
            } else {
                rows.append([item])
            }
        }
        return rows.map { row in row.sorted { $0.box.minX < $1.box.minX }.map(\.text).joined(separator: " ") }
    }

    // MARK: Loading images (shared by iOS and macOS)

    static func image(from data: Data) -> CGImage? {
        if let pdf = pdfFirstPage(data) { return pdf }
        guard let src = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        let opts: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                     kCGImageSourceCreateThumbnailWithTransform: true,
                                     kCGImageSourceThumbnailMaxPixelSize: 2600]
        return CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary)
    }

    static func image(at url: URL) -> CGImage? {
        guard let data = try? Data(contentsOf: url) else { return nil }
        return image(from: data)
    }

    /// Renders page 1 of a PDF with Core Graphics (works the same on iOS and macOS).
    static func pdfFirstPage(_ data: Data) -> CGImage? {
        guard data.starts(with: Array("%PDF".utf8)),
              let provider = CGDataProvider(data: data as CFData),
              let doc = CGPDFDocument(provider), let page = doc.page(at: 1) else { return nil }
        let box = page.getBoxRect(.mediaBox)
        let scale = 2200 / max(box.width, box.height)
        let w = Int(box.width * scale), h = Int(box.height * scale)
        guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
        ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
        ctx.scaleBy(x: scale, y: scale)
        ctx.drawPDFPage(page)
        return ctx.makeImage()
    }

    static var sample: CGImage? {
        Bundle.main.url(forResource: "sample-form", withExtension: "png").flatMap(image(at:))
    }
}
