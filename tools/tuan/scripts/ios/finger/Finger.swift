import XCTest

/// Pages turned on an iPhone, with a finger, in Safari itself (turns.sh films it): forward by a tap, back by the
/// phone's own swipe from the edge, slow and quick, and by the page's own buttons. Every turn is marked with the clock,
/// so the film can be cut at it.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let at = ProcessInfo.processInfo.environment["PAGE"] ?? "https://changle.test:8799"
  var page: XCUIElement { safari.webViews.firstMatch }

  override func setUp() { continueAfterFailure = true; XCUIDevice.shared.orientation = .portrait }

  func mark(_ what: String) { print("TURN | \(String(format: "%.3f", Date().timeIntervalSince1970)) | \(what) |") }
  func open(_ path: String, _ wait: UInt32 = 10) { mark("open \(path)"); safari.open(URL(string: at + path)!); sleep(wait); mark("opened \(path)") }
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
    for _ in 1...3 where e == nil { sleep(2); e = link(words) }
    guard let e else { mark("NOT THERE: \(words)"); return }
    let f = e.frame
    let c = safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: min(f.midY, f.minY + 60)))
    mark("tap \(words)"); c.tap(); sleep(wait)
  }
  func edge(_ from: CGFloat, _ to: CGFloat, _ speed: XCUIGestureVelocity, _ what: String, _ wait: UInt32 = 4) {
    let a = safari.coordinate(withNormalizedOffset: CGVector(dx: from, dy: 0.42)), b = safari.coordinate(withNormalizedOffset: CGVector(dx: to, dy: 0.42))
    mark(what); a.press(forDuration: 0.03, thenDragTo: b, withVelocity: speed, thenHoldForDuration: 0); mark("\(what), done"); sleep(wait)
  }
  func back(_ speed: XCUIGestureVelocity = .fast, _ wait: UInt32 = 4) { edge(0.002, 0.93, speed, speed == .fast ? "swipe back" : "swipe back, slowly", wait) }
  func forward(_ wait: UInt32 = 4) { edge(0.998, 0.07, .fast, "swipe forward", wait) }

  func test1Buyer() {
    for _ in 1...3 { safari.launch(); if safari.wait(for: .runningForeground, timeout: 90) { break } }
    sleep(4)
    open("/tuan/", 25)
    if let shut = [safari.buttons["xmark.circle.fill"], safari.buttons["关闭"]].first(where: { $0.exists && $0.isHittable }) { shut.tap(); sleep(2) }
    open("/tuan/", 10)
    // a good, and back by the edge: quick, then slow
    tap("北海道牛奶吐司"); back()
    tap("北海道牛奶吐司"); back(XCUIGestureVelocity(rawValue: 400))
    forward(); back()
    // the page's own way back
    tap("北海道牛奶吐司")
    tap("返回")
    // further down: a shop, a good in it, and both back
    safari.swipeUp(); sleep(1); safari.swipeUp(); sleep(2)
    tap("云朵烘焙 示例店", 5); safari.swipeUp(); sleep(2)
    tap("黄油可颂"); back(); back()
    // the places along the bottom
    tab("购物车", 3); tab("我的", 3); back(.fast, 3); back(.fast, 3)
    // out to the site and back again
    safari.swipeDown(); safari.swipeDown(); sleep(1); safari.swipeDown(); sleep(2)
    tap("回大厅", 6); back(.fast, 6)
  }

  func test2Merchant() {
    if safari.state != .runningForeground { safari.activate(); sleep(4) }
    open("/tuan/my?look=demo-cloud-bakery", 14)
    tab("订单"); tap("王小明", 5); back()
    tab("商品"); tap("店里的商品", 5); back(); back(); back()
    tap("待确认", 5); back()
    tab("店铺"); tap("看店铺主页", 6); back(.fast, 5); forward(5); back(.fast, 5)
    tap("装修店铺", 6); back(.fast, 5)
    tap("销售报表", 5); back(.fast, 5)
  }
}
