import XCTest

/// 温村好物 put on the home screen the way a person does it, with a finger, in Safari on the simulated iPhone: every
/// step gets a picture and what Safari calls its own buttons, so that what the site teaches (src/client/ui/Home.tsx)
/// is what the phone shows. `PAGE` is where it starts. Every line with FINGER in it goes into the run's summary.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let webapp = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let address = URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:8793/tuan/")!
  var n = 0
  var part = ""

  override func setUp() {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = .portrait
  }

  func picture(_ name: String) {
    n += 1
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = "\(String(format: "%02d", n)) \(part) \(name)"
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ when: String, _ what: String, _ found: String, _ good: Bool) {
    print("FINGER | \(part) \(when) | \(what) | \(found) | \(good ? "yes" : "NO") |")
  }
  /// Everything on the screen a finger can press, as the phone calls it.
  func names(_ app: XCUIApplication, _ when: String) {
    for line in app.debugDescription.split(separator: "\n") where line.contains("label: ") || line.contains("identifier: ") {
      let l = line.trimmingCharacters(in: .whitespaces)
      if l.hasPrefix("Button") || l.hasPrefix("Cell") || l.hasPrefix("MenuItem") || l.hasPrefix("Switch") || l.hasPrefix("TextField") || l.hasPrefix("Icon") || l.hasPrefix("NavigationBar") {
        print("NAMES \(part) \(when) :: \(l.prefix(220))")
      }
    }
  }
  func find(_ names: [String], in app: XCUIApplication) -> XCUIElement? {
    for name in names {
      for q in [app.buttons, app.cells, app.menuItems, app.collectionViews.buttons, app.staticTexts] {
        let e = q.matching(NSPredicate(format: "label == %@ OR identifier == %@", name, name)).firstMatch
        if e.exists && e.isHittable { return e }
      }
    }
    return nil
  }
  @discardableResult
  func press(_ names: [String], in app: XCUIApplication, _ what: String) -> Bool {
    guard let e = find(names, in: app) else { say(what, names.joined(separator: " / "), "not there", false); return false }
    let f = e.frame
    say(what, "\(e.label) (\(e.identifier))", "\(Int(f.minX)),\(Int(f.minY)) \(Int(f.width))x\(Int(f.height)) of \(Int(app.frame.width))x\(Int(app.frame.height))", true)
    e.tap()
    sleep(3)
    return true
  }

  /// The page that says what the phone tells it (probe.mjs), then 温村好物 itself.
  func test1Probe() { part = "probe"; walk(URL(string: "https://changle.test:8799/?in=safari")!) }

  func walk(_ address: URL) {
    for _ in 1...3 { safari.launch(); if safari.wait(for: .runningForeground, timeout: 90) { break } }
    sleep(4)
    safari.open(address)
    sleep(25)
    picture("as it opens")
    // (Safari says something about its own buttons the first time: put away)
    if let shut = find(["xmark.circle.fill"], in: safari) { shut.tap(); sleep(2) }
    picture("the page")
    names(safari, "the page")
    // its bar, once the page is scrolled, and tapped again
    safari.swipeUp(); sleep(2)
    picture("scrolled")
    names(safari, "scrolled")
    safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.965)).tap(); sleep(2)
    picture("its small bar tapped")
    names(safari, "its small bar tapped")
    if let cancel = find(["取消", "Cancel", "关闭", "Close"], in: safari) { cancel.tap(); sleep(2) }
    safari.swipeDown(); safari.swipeDown(); sleep(2)
    picture("back at the top")

    let share = ["ShareButton", "共享", "分享", "Share"]
    if find(share, in: safari) == nil {
      if !press(["MoreMenuButton"], in: safari, "the … button") || find(share, in: safari) == nil {
        picture("no share there")
        press(["PageFormatMenuButton", "页面菜单", "Page Menu"], in: safari, "the page menu")
      }
      picture("its menu")
      names(safari, "its menu")
    }
    press(share, in: safari, "share")
    sleep(2)
    picture("the share sheet")
    names(safari, "the share sheet")
    let toHome = ["添加到主屏幕", "添加至主屏幕", "Add to Home Screen"]
    if find(toHome, in: safari) == nil {
      press(["查看更多", "更多", "View More", "More"], in: safari, "more in the sheet")
      picture("more of the sheet")
      names(safari, "more of the sheet")
    }
    for _ in 1...4 where find(toHome, in: safari) == nil { safari.swipeUp(); sleep(2); picture("the sheet pulled up") }
    press(toHome, in: safari, "add to the home screen")
    sleep(3)
    picture("adding it")
    names(safari, "adding it")
    press(["添加", "Add"], in: safari, "add")
    sleep(5)
    picture("the home screen")
    names(springboard, "the home screen")
    let icon = springboard.icons.matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", part == "probe" ? "商家" : "好物", part == "probe" ? "商家" : "Van Finds")).firstMatch
    guard icon.waitForExistence(timeout: 10) else { say("its icon", "on the home screen", "not there", false); return }
    say("its icon", icon.label, "\(icon.frame)", true)
    icon.tap()
    sleep(12)
    picture("opened from its icon")
    say("opened from its icon", "running by itself", webapp.state == .runningForeground ? "yes" : "state \(webapp.state.rawValue)", webapp.webViews.firstMatch.exists)
    names(webapp, "opened from its icon")
    let out = webapp.webViews.firstMatch.links["去外面"].firstMatch
    if part == "probe" && out.exists { out.tap(); sleep(4); picture("a page outside, from the app"); names(webapp, "outside") }
  }
}
