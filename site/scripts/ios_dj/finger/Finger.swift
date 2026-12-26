import XCTest

/// A finger on the simulated iPhone, for 打碟's phone page (run.sh). It presses and pulls where the page tells it to
/// (serve.mjs, DRIVE: the page goes through the night's steps itself) and knows nothing of the page. Until Dec 24 it
/// looked for the page's buttons itself, through the phone's accessibility: on a Mac this slow, with a page that moves,
/// that took minutes a button or never came back. In Safari first, then from the home screen as an app, as Steve has it.
/// Every line it prints with FINGER in it goes into the run's summary.
final class Finger: XCTestCase {
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let table = ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:4173/"
  /// (what the page is called on the home screen: 两清 has a walk of its own, tools/split/scripts/phones/dock.mjs)
  let icon = ProcessInfo.processInfo.environment["ICON"] ?? "打碟"

  override func setUp() {
    continueAfterFailure = true
  }

  /// A word to serve.mjs, on the Mac this phone runs in, and its answer. (A plain socket: a test isn't let through to a page without https.)
  func ask(_ path: String, _ what: [String: Any] = [:]) -> [String: Any] {
    let line = socket(AF_INET, SOCK_STREAM, 0)
    guard line >= 0 else { return [:] }
    defer { _ = Darwin.close(line) }
    var there = sockaddr_in()
    there.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    there.sin_family = sa_family_t(AF_INET)
    there.sin_port = in_port_t(4173).bigEndian
    there.sin_addr.s_addr = inet_addr("127.0.0.1")
    let up = withUnsafePointer(to: &there) { p in
      p.withMemoryRebound(to: sockaddr.self, capacity: 1) { Darwin.connect(line, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) }
    }
    guard up == 0 else { return [:] }
    let body = (try? JSONSerialization.data(withJSONObject: what)) ?? Data()
    var out = Data("POST \(path) HTTP/1.0\r\nHost: 127.0.0.1\r\nContent-Length: \(body.count)\r\n\r\n".utf8)
    out.append(body)
    let bytes = [UInt8](out)
    guard Darwin.send(line, bytes, bytes.count, 0) == bytes.count else { return [:] }
    var got = [UInt8]()
    var some = [UInt8](repeating: 0, count: 4096)
    while true {
      let n = Darwin.recv(line, &some, some.count, 0)
      if n <= 0 { break }
      got.append(contentsOf: some[0..<n])
    }
    guard let cut = Data(got).range(of: Data("\r\n\r\n".utf8)) else { return [:] }
    let answer = Data(Data(got)[cut.upperBound...])
    return ((try? JSONSerialization.jsonObject(with: answer)) as? [String: Any]) ?? [:]
  }

  /// a place on the glass, in points from its top left corner
  func place(_ x: Double, _ y: Double) -> XCUICoordinate {
    springboard.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0)).withOffset(CGVector(dx: x, dy: y))
  }

  /// what the page wants pressed, one after another, until it says it's through
  func serve(_ part: String, minutes: Double) {
    let end = Date().addingTimeInterval(minutes * 60)
    var n = 0
    while Date() < end {
      let want = ask("/__next")
      guard let id = want["id"] as? Int, let what = want["do"] as? String else { usleep(250_000); continue }
      let x = (want["x"] as? NSNumber)?.doubleValue ?? 0
      let y = (want["y"] as? NSNumber)?.doubleValue ?? 0
      if what == "tap" { place(x, y).tap() }
      if what == "pull" {
        let to = (want["to"] as? NSNumber)?.doubleValue ?? y
        place(x, y).press(forDuration: 0.05, thenDragTo: place(x, to), withVelocity: .fast, thenHoldForDuration: 0)
      }
      _ = ask("/__did", ["id": id])
      n += 1
      if what == "away" { away(part) }
      if what == "end" { print("FINGER | \(part) | went through it, \(n) presses and pulls |"); return }
    }
    print("FINGER | \(part) | time ran out after \(n) presses and pulls |")
    XCTFail("\(part): time ran out after \(n)")
  }

  /// the page's icon on the home screen
  var onHome: XCUIElement { springboard.icons.matching(NSPredicate(format: "label CONTAINS %@", icon)).firstMatch }

  /// out to the home screen in the middle of something, and back in, as to another app and back
  func away(_ part: String) {
    XCUIDevice.shared.press(.home)
    sleep(5)
    if part == "in Safari" { XCUIApplication(bundleIdentifier: "com.apple.mobilesafari").activate() } else { onHome.tap() }
    sleep(3)
  }

  func test1Safari() {
    _ = ask("/__open", ["url": table])
    serve("in Safari", minutes: 16)
  }

  /// The big screen on an iPad (../ipad/run.sh): the walk opens its own pages.
  func test3BigScreen() {
    guard ProcessInfo.processInfo.environment["BIG"] != nil else { return }
    XCUIDevice.shared.orientation = .landscapeLeft
    sleep(2)
    _ = ask("/__open")
    serve("the big screen", minutes: 20)
  }

  /// The same as an app: run.sh put it on the home screen before the phone came up.
  func test2HomeScreen() {
    _ = ask("/__quit")
    XCUIDevice.shared.press(.home)
    sleep(4)
    let there = onHome
    for _ in 1...4 where !(there.waitForExistence(timeout: 8) && there.isHittable) { springboard.swipeLeft(); sleep(2) }
    _ = ask("/__look", ["name": "B00 the home screen"])
    guard there.exists else { print("FINGER | from the home screen | its icon isn't there |"); XCTFail("no icon"); return }
    there.tap()
    serve("from the home screen", minutes: 16)
  }
}
