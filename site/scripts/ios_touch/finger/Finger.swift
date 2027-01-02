import UIKit
import XCTest

/// A finger on the simulated iPhone, for any page (../../ios_touch.mjs). It presses, holds, pulls and pinches where it's told to,
/// in points on the glass, and knows nothing of the page: the page says where its buttons are (../../ios_hand.mjs).
/// Looking for them from here, through the phone's accessibility, took minutes a button on a Mac this slow, or never came
/// back (打碟's chat found that out, Dec 24, and that a plain socket gets through to the Mac where a request doesn't).
/// It takes the pictures too: `simctl io screenshot` needed three or four minutes for one there.
final class Finger: XCTestCase {
  let glass = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let door = UInt16(ProcessInfo.processInfo.environment["DOOR"] ?? "") ?? 4173

  /// A word to the script on the Mac this phone runs in, and its answer.
  func ask(_ path: String, _ what: [String: Any] = [:]) -> [String: Any] {
    let body = (try? JSONSerialization.data(withJSONObject: what)) ?? Data()
    guard let answer = send(path, body) else { return [:] }
    return ((try? JSONSerialization.jsonObject(with: answer)) as? [String: Any]) ?? [:]
  }

  func send(_ path: String, _ body: Data) -> Data? {
    let line = socket(AF_INET, SOCK_STREAM, 0)
    guard line >= 0 else { return nil }
    defer { _ = Darwin.close(line) }
    var there = sockaddr_in()
    there.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    there.sin_family = sa_family_t(AF_INET)
    there.sin_port = in_port_t(door).bigEndian
    there.sin_addr.s_addr = inet_addr("127.0.0.1")
    let up = withUnsafePointer(to: &there) { p in
      p.withMemoryRebound(to: sockaddr.self, capacity: 1) { Darwin.connect(line, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) }
    }
    guard up == 0 else { return nil }
    var out = Data("POST \(path) HTTP/1.0\r\nHost: 127.0.0.1\r\nContent-Length: \(body.count)\r\n\r\n".utf8)
    out.append(body)
    let bytes = [UInt8](out)
    var sent = 0
    while sent < bytes.count {
      let n = bytes.withUnsafeBytes { Darwin.send(line, $0.baseAddress! + sent, bytes.count - sent, 0) }
      if n <= 0 { return nil }
      sent += n
    }
    var got = [UInt8]()
    var some = [UInt8](repeating: 0, count: 4096)
    while true {
      let n = Darwin.recv(line, &some, some.count, 0)
      if n <= 0 { break }
      got.append(contentsOf: some[0..<n])
    }
    guard let cut = Data(got).range(of: Data("\r\n\r\n".utf8)) else { return nil }
    return Data(Data(got)[cut.upperBound...])
  }

  /// what's on the glass, at two dots a point
  func look() -> Data {
    let full = XCUIScreen.main.screenshot().image
    let format = UIGraphicsImageRendererFormat()
    format.scale = 2
    return UIGraphicsImageRenderer(size: full.size, format: format).jpegData(withCompressionQuality: 0.86) { _ in full.draw(in: CGRect(origin: .zero, size: full.size)) }
  }

  func place(_ x: Double, _ y: Double) -> XCUICoordinate {
    glass.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0)).withOffset(CGVector(dx: x, dy: y))
  }

  func testWork() {
    continueAfterFailure = true
    let end = Date().addingTimeInterval(40 * 60)
    while Date() < end {
      let want = ask("/__next")
      guard let id = want["id"] as? Int, let what = want["do"] as? String else { usleep(120_000); continue }
      let number = { (k: String) in (want[k] as? NSNumber)?.doubleValue ?? 0 }
      let here = place(number("x"), number("y"))
      switch what {
      case "tap": here.tap()
      case "look": _ = send("/__look?id=\(id)", look())
      case "hold": here.press(forDuration: number("s"))
      // (an app's icon is looked for by its name, which is slow here, and done once)
      case "icon":
        XCUIDevice.shared.press(.home)
        sleep(2)
        let icon = glass.icons[want["name"] as? String ?? ""].firstMatch
        if icon.waitForExistence(timeout: 120) { icon.tap() }
      case "pull": here.press(forDuration: number("s"), thenDragTo: place(number("tx"), number("ty")), withVelocity: XCUIGestureVelocity(rawValue: CGFloat(number("speed"))), thenHoldForDuration: number("end"))
      // (two fingers about the middle of the glass: apart for a scale over 1, together for less, which goes at a speed under 0)
      case "pinch": glass.pinch(withScale: CGFloat(number("scale")), velocity: CGFloat(number("speed")))
      default: break
      }
      _ = ask("/__did", ["id": id])
      if what == "end" { return }
    }
  }
}
