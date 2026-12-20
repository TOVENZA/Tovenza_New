import Foundation
import CoreGraphics
import CoreText

struct Report: Decodable { let pages: [[String]] }

let report = try JSONDecoder().decode(Report.self, from: FileHandle.standardInput.readDataToEndOfFile())
let masterURL = URL(fileURLWithPath: CommandLine.arguments[1])
guard let master = CGPDFDocument(masterURL as CFURL), let page = master.page(at: 1),
      let output = CFDataCreateMutable(nil, 0), let consumer = CGDataConsumer(data: output) else {
    throw CocoaError(.fileReadCorruptFile)
}
var box = page.getBoxRect(.mediaBox)
guard let pdf = CGContext(consumer: consumer, mediaBox: &box, nil) else {
    throw CocoaError(.fileWriteUnknown)
}
guard !report.pages.isEmpty, report.pages.count <= 8, report.pages.allSatisfy({ $0.count <= 10 }) else {
    throw CocoaError(.fileWriteInapplicableStringEncoding)
}
for lines in report.pages {
    pdf.beginPDFPage(nil)
    pdf.drawPDFPage(page)
    for (index, line) in lines.enumerated() {
        let font = CTFontCreateWithName((index == 0 ? "Georgia" : "Helvetica") as CFString, index == 0 ? 17 : 11, nil)
        let attributes = [kCTFontAttributeName as NSAttributedString.Key: font]
        let text = CTLineCreateWithAttributedString(NSAttributedString(string: line, attributes: attributes))
        guard CTLineGetTypographicBounds(text, nil, nil, nil) < 452 else {
            throw CocoaError(.fileWriteInapplicableStringEncoding)
        }
        pdf.textPosition = CGPoint(x: 73, y: 394 - 34 * index)
        CTLineDraw(text, pdf)
    }
    pdf.endPDFPage()
}
pdf.closePDF()
FileHandle.standardOutput.write(output as Data)
