import XCTest

/// 放到手机桌面 (T116), learned and done by a finger on the simulated iPhone: a merchant taps 教我 on 今天, and
/// then does what the sheet says, in the sheet's own words: whatever stands between 「」 is what it looks for and taps
/// (src/client/ui/InstallSheet.tsx, src/engine/install.ts). So the day Safari moves a button or calls it something else,
/// this stops where a merchant would. Then the app is opened from its icon, signed in to, and the bell turned on. Every
/// step gets a picture; every line with FINGER in it goes into the run's summary. `PAGE` is where it starts (run.sh).
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let webapp = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let address = URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:8790/in")!
  lazy var app: XCUIApplication = safari
  var page: XCUIElement { app.webViews.firstMatch }
  var n = 0

  override func setUp() {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = .portrait
  }

  // ---------- what it says ----------

  func picture(_ name: String) {
    n += 1
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = "\(String(format: "%02d", n)) \(name)"
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ what: String, _ found: String, _ good: Bool) {
    print("FINGER | \(what) | \(found) | \(good ? "yes" : "NO") |")
    if !good { XCTFail("\(what): \(found)") }
  }

  // ---------- what it does ----------

  /// Something of the phone's own, by its name there or by Apple's for it.
  func find(_ names: [String], in app: XCUIApplication) -> XCUIElement? {
    for name in names {
      for q in [app.buttons, app.cells, app.menuItems, app.staticTexts] {
        let e = q.matching(NSPredicate(format: "label == %@ OR identifier == %@", name, name)).firstMatch
        if e.exists && e.isHittable { return e }
      }
    }
    return nil
  }
  func press(_ names: [String], in app: XCUIApplication, _ what: String) -> Bool {
    var e = find(names, in: app)
    for _ in 1...3 where e == nil { sleep(2); e = find(names, in: app) }
    guard let e else { picture("no \(what)"); say(what, "\(names.joined(separator: " / ")): not there", false); return false }
    let f = e.frame
    say(what, "\(e.label), \(Int(f.midX)),\(Int(f.midY)) of \(Int(app.frame.width))x\(Int(app.frame.height))", true)
    e.tap()
    sleep(3)
    return true
  }
  func button(_ words: String) -> XCUIElement { page.buttons.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch }
  /// A button of the page's, brought into sight first.
  func tap(_ words: String, _ what: String) -> Bool {
    let b = button(words)
    guard b.waitForExistence(timeout: 60) else { picture("no \(what)"); say(what, "\(words): not there", false); return false }
    for _ in 1...6 where !b.isHittable { app.swipeUp(); sleep(1) }
    b.tap()
    sleep(2)
    return true
  }
  /// The site's sign-in, as the page asks it (proxy.mjs answers for the site: any email, and the code comes by itself).
  func signIn() -> Bool {
    let email = page.textFields.firstMatch
    guard email.waitForExistence(timeout: 90) else { picture("nowhere to sign in"); say("signing in", "nowhere to", false); return false }
    sleep(4)
    picture("signed out")
    // (the first keyboard after the phone was started takes a slow Mac more than a minute)
    for _ in 1...4 { email.tap(); if app.keyboards.firstMatch.waitForExistence(timeout: 60) { break } }
    guard app.keyboards.firstMatch.exists else { picture("no keyboard"); say("signing in", "no keyboard came", false); return false }
    sleep(1)
    email.typeText("leader@example.com"); sleep(1)
    guard tap("发验证码", "the code asked for") else { return false }
    sleep(3)
    return tap("登录", "signed in")
  }
  /// Safari's button for a tap the sheet tells by its place and its look. (iOS 27's page menu is what 26 called its three dots, to Apple.)
  func real(_ words: String) -> [String] {
    words.contains("左边") ? ["页面菜单", "PageFormatMenuButton"] : words.contains("三个点") ? ["MoreMenuButton"] : ["ShareButton"]
  }
  /// The taps the sheet teaches, as it words them now.
  func taps() -> [String] {
    page.buttons.allElementsBoundByIndex.map { $0.label }.filter { $0.contains("点") && ($0.contains("按钮") || $0.contains("网址") || $0.contains("「")) && !$0.contains("一样") }
  }

  func testTaught() {
    for _ in 1...3 { safari.launch(); if safari.wait(for: .runningForeground, timeout: 90) { break } }
    sleep(4)
    safari.open(address); sleep(20)
    // (Safari says something about its own buttons the first time: put away)
    if let shut = find(["xmark.circle.fill"], in: safari) { shut.tap(); sleep(2) }
    guard button("教我").waitForExistence(timeout: 90) else { picture("今天 didn't ask"); return say("今天 asks for the bell", "it doesn't", false) }
    sleep(3)
    picture("今天 asks for the bell")

    // from 今天, with Safari's bar as it is; the arrow over the button to begin with
    guard tap("教我", "教我") else { return }
    picture("taught")
    let first = taps()
    say("the taps it teaches", first.joined(separator: " → "), first.count >= 3)
    let here = page.staticTexts["从这里开始"].firstMatch
    if let its = find(real(first.first ?? ""), in: safari), here.exists {
      say("the arrow, and the button it's for", "\(Int(here.frame.minX))–\(Int(here.frame.maxX)), \(Int(its.frame.midX))", here.frame.minX - 4 < its.frame.midX && its.frame.midX < here.frame.maxX + 4 && here.frame.maxY < its.frame.minY + 4)
    }
    button("关闭").tap(); sleep(2)

    // from the foot of the page, the bar drawn in: then that comes first, and the rest once it's back
    for _ in 1...3 { app.swipeUp(); sleep(1) }
    guard tap("锁屏通知", "the bell") else { return }
    let drawnIn = taps()
    picture("taught with the bar drawn in")
    say("with the bar drawn in", drawnIn.first ?? "nothing", drawnIn.first?.contains("先点最下面的网址") == true)
    if drawnIn.count > first.count {
      safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.967)).tap(); sleep(3)
      picture("its bar back")
      say("its bar back", taps().first ?? "nothing", taps().first == first.first)
    }

    // and now what it says, word for word
    for (at, words) in taps().enumerated() {
      let name = words.contains("「") ? String(words.split(separator: "「")[1].split(separator: "」")[0]) : ""
      guard press(name.isEmpty ? real(words) : [name], in: safari, "\(at + 1) \(words)") else { return }
      picture("\(at + 1) done")
    }
    sleep(4)
    let icon = springboard.icons["温村好物商家"].firstMatch
    guard icon.waitForExistence(timeout: 15) else { picture("no icon"); return say("its icon", "not there", false) }
    picture("on the home screen")
    say("its icon", "\(icon.label) \(icon.frame)", true)

    // opened from there: the back office, signed in to once more, and the one step left
    icon.tap(); sleep(12)
    app = webapp
    picture("opened from its icon")
    say("opened from its icon", webapp.state == .runningForeground ? "by itself" : "state \(webapp.state.rawValue)", webapp.webViews.firstMatch.exists)
    guard signIn() else { return }
    let last = page.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "还差一步")).firstMatch
    guard last.waitForExistence(timeout: 60) else { picture("nothing left to do"); return say("the one step left", "not said", false) }
    picture("one step left")
    guard tap("打开", "打开") else { return }
    sleep(3)
    picture("the phone asks")
    let asks = springboard.alerts.firstMatch
    say("the phone asks", asks.exists ? asks.label : "no", asks.exists)
    if let yes = find(["允许", "Allow"], in: springboard) { yes.tap(); sleep(8) }
    picture("the bell, on")
    // how many wait, on its icon: counted as 今天 looks again (src/client/waiting.ts)
    XCUIDevice.shared.press(.home); sleep(3)
    webapp.activate(); sleep(6)
    XCUIDevice.shared.press(.home); sleep(3)
    picture("its icon, and how many wait")
    say("its icon, and how many wait", "\(icon.value ?? "nothing")", "\(icon.value ?? "")".contains("1"))
  }
}
