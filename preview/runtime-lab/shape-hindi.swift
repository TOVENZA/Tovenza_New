import AppKit
import CoreText

// Fixed synthetic report copy, shaped by Core Text at 3x print resolution.
for (name, text, size) in [
    ("hindi-heading", "ज्योतिष · उदाहरण रिपोर्ट", 17.0),
    ("hindi-notice", "यह उदाहरण है। कोई सत्यापित गणना नहीं की गई।", 11.0)
] {
    let font = CTFontCreateWithName("Devanagari Sangam MN" as CFString, size, nil)
    let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [kCTFontAttributeName as NSAttributedString.Key: font]))
    let width = Int(ceil(CTLineGetTypographicBounds(line, nil, nil, nil))) + 2
    let context = CGContext(data: nil, width: width * 3, height: 84, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.scaleBy(x: 3, y: 3)
    context.textPosition = CGPoint(x: 1, y: 6)
    CTLineDraw(line, context)
    let bitmap = NSBitmapImageRep(cgImage: context.makeImage()!)
    try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "preview/runtime-lab/" + name + ".png"))
}
