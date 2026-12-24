import XCTest

/// Pages turned on an iPhone, with a finger, in Safari itself (turns.sh films it): forward by a tap, back by the
/// phone's own swipe from the edge, slow and quick. Every turn is marked with the clock, so the film can be cut at it.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let at = ProcessInfo.processInfo.environment["PAGE"] ?? "https://changle.test:8799"
  var page: XCUIElement { safari.webViews.firstMatch }

  override func setUp() { continueAfterFailure = true; XCUIDevice.shared.orientation = .portrait }

  func mark(_ what: String) { print("TURN | \(String(format: "%.3f", Date().timeIntervalSince1970)) | \(what) |") }
  /// Opened, and drawn (a shared Mac has taken minutes over a first page).
  func open(_ path: String, _ wait: UInt32 = 10) {
    mark("open \(path)"); safari.open(URL(string: at + path)!); sleep(wait)
    let drawn = page.links.firstMatch.waitForExistence(timeout: 240); sleep(3); mark("opened \(path)\(drawn ? "" : ", NOTHING DRAWN")")
  }
  func link(_ words: String) -> XCUIElement? {
    for all in [page.links, page.buttons] {
      let q = all.matching(NSPredicate(format: "label CONTAINS %@", words))
      for i in 0..<min(q.count, 6) { let e = q.element(boundBy: i); if e.exists && e.isHittable { return e } }
    }
    return nil
  }
  /// One of the places along the bottom: the last link of that name.
  func tab(_ words: String, _ wait: UInt32 = 4) {
    let q = page.links.matching(NSPredicate(format: "label CONTAINS %@", words)), n = q.count
    guard n > 0 else { mark("NOT THERE: \(words) below"); return }
    let f = q.element(boundBy: n - 1).frame
    mark("tap \(words) below"); safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap(); sleep(wait)
  }
  func tap(_ words: String, _ wait: UInt32 = 4) {
    var e = link(words)
    for _ in 1...20 where e == nil { sleep(3); e = link(words) }
    guard let e else { mark("NOT THERE: \(words)"); return }
    let f = e.frame
    let c = safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: min(f.midY, f.minY + 60)))
    mark("tap \(words)"); c.tap(); sleep(wait)
  }
  /// The phone's own swipe from the edge. Which way of lifting the finger Safari takes for going (and not for changing its
  /// mind) is found out first, on 购物车 (`learn`).
  var how: (XCUIGestureVelocity, TimeInterval) = (.fast, 0.1)
  func edge(_ from: CGFloat, _ to: CGFloat, _ what: String, _ wait: UInt32 = 5) {
    let a = safari.coordinate(withNormalizedOffset: CGVector(dx: from, dy: 0.42)), b = safari.coordinate(withNormalizedOffset: CGVector(dx: to, dy: 0.42))
    mark(what); a.press(forDuration: 0.05, thenDragTo: b, withVelocity: how.0, thenHoldForDuration: how.1); mark("\(what), done"); sleep(wait)
  }
  func back(_ wait: UInt32 = 5) { edge(0.0, 0.97, "swipe back", wait) }
  func forward(_ wait: UInt32 = 5) { edge(1.0, 0.03, "swipe forward", wait) }
  func learn() {
    for (speed, hold) in [(XCUIGestureVelocity.fast, 0.15), (.default, 0.3), (XCUIGestureVelocity(rawValue: 1500), 0.02), (.slow, 0.5), (XCUIGestureVelocity(rawValue: 3000), 0)] as [(XCUIGestureVelocity, TimeInterval)] {
      how = (speed, hold)
      tab("购物车", 4)
      guard page.staticTexts["购物车是空的。"].waitForExistence(timeout: 30) else { mark("the cart didn't come"); continue }
      back()
      let gone = !page.staticTexts["购物车是空的。"].exists
      mark("a swipe at \(speed.rawValue), held \(hold): \(gone ? "went back" : "stayed")")
      if gone { return }
    }
  }

  func scrollDown() {
    let up = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75)), down = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25))
    up.press(forDuration: 0.05, thenDragTo: down, withVelocity: .slow, thenHoldForDuration: 0.4); sleep(2)
  }
  func tapLink(_ words: String, _ mode: String) {
    let go = page.links[words]
    if go.exists { let f = go.frame; mark("\(mode): tap the link at \(Int(f.midY))"); safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap() } else { mark("\(mode): NO LINK") }
    sleep(4)
  }
  func swipeBack(_ mode: String) {
    let a = safari.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.5)), b = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.75, dy: 0.5))
    mark("\(mode): swipe back"); a.press(forDuration: 0.05, thenDragTo: b, withVelocity: .slow, thenHoldForDuration: 1.5); mark("\(mode): let go"); sleep(5)
  }
  func shut() { if let x = [safari.buttons["xmark.circle.fill"], safari.buttons["关闭"]].first(where: { $0.exists && $0.isHittable }) { x.tap(); sleep(2) } }
  /// Safari's own button for going back, wherever this Safari has it.
  func safariBack(_ what: String) {
    for name in ["BackButton", "返回", "Back"] {
      let b = safari.buttons[name].firstMatch
      if b.exists && b.isHittable { mark("\(what): Safari's back button"); b.tap(); sleep(6); return }
    }
    mark("\(what): NO BACK BUTTON"); print(safari.buttons.allElementsBoundByIndex.prefix(30).map { "\($0.identifier)|\($0.label)" })
  }
  func begin() {
    for _ in 1...3 { safari.launch(); if safari.wait(for: .runningForeground, timeout: 90) { break } }
    sleep(4)
  }
  let plain = ProcessInfo.processInfo.environment["PLAIN"] ?? "https://changle.test:8899"

  /// Two documents, kept to go back to or not (swipe-server.py): back by the page's own hand, then by Safari's.
  func test1Kept() {
    begin()
    for mode in ["keep", "store", "keep"] {
      mark("open \(mode)"); safari.open(URL(string: "\(plain)/a?m=\(mode)")!); sleep(6); shut()
      _ = page.links.firstMatch.waitForExistence(timeout: 120)
      scrollDown(); tapLink("open the other", mode); scrollDown(); tapLink("go back", mode); tapLink("open the other", mode); safariBack(mode)
    }
  }

  /// The tool itself (turns-seed.mjs): from home over to the merchants' side and back, from their own page to the shop and back.
  func test2Tool() {
    begin()
    open("/tuan/"); shut(); open("/tuan/", 6)
    for _ in 1...7 where link("商家入口") == nil { page.swipeUp(velocity: .fast); sleep(1) }
    tap("商家入口", 8); safariBack("home")
    tap("商家入口", 8); safariBack("home again")
    open("/in", 12); tab("店铺", 6); tap("看店铺主页", 8); safariBack("their shop page")
    tap("看店铺主页", 8); scrollDown(); safariBack("their shop page again")
  }
}
