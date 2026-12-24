import XCTest

/// 许愿罐 with a finger, in Safari on the simulated iPhone (run.sh; the Xcode project is ../ios_dj/finger, this file in
/// the place of its own). What only a finger can show: that the glass and the star, which are dragged as well as tapped,
/// take a tap for a tap; that each tap does its one thing though a switch lies under it for the phone's tick
/// (src/lib/tick.tsx); that from the glass the page still scrolls; and a wish written on the phone's own keyboard.
/// The page keeps its own account of all of it (ear.js). Each step here says when it began and ended, and judge.py
/// puts the two side by side.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let address = URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:4173/wish")!
  var page: XCUIElement { safari.webViews.firstMatch }
  var keys: XCUIElement { safari.keyboards.firstMatch }

  override func setUp() {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = .portrait
  }

  // ---------- what it says ----------

  func now() -> Int { Int(Date().timeIntervalSince1970 * 1000) }
  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ what: String) { print("FINGER-SAYS | \(now()) | \(what)") }
  /// One thing done, and what comes of it for so many seconds.
  func step(_ name: String, _ seconds: UInt32, _ act: () -> Void) {
    print("FINGER-STEP | \(now()) | \(name)")
    act()
    sleep(seconds)
    print("FINGER-DONE | \(now()) | \(name)")
    picture(name)
  }

  // ---------- what it does ----------

  func called(_ words: String) -> XCUIElementQuery { page.descendants(matching: .any).matching(NSPredicate(format: "label == %@", words)) }
  func button(_ words: String) -> XCUIElement { page.buttons.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch }
  func middle(_ thing: XCUIElement) -> XCUICoordinate { thing.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)) }
  func drag(_ from: XCUICoordinate, _ dx: CGFloat, _ dy: CGFloat) {
    from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: dx, dy: dy)), withVelocity: .default, thenHoldForDuration: 0.1)
  }
  /// What is touched has to be there: a touch on what isn't ends the test, and the steps after it are never seen.
  func touch(_ thing: XCUIElement, _ act: (XCUIElement) -> Void) {
    if thing.waitForExistence(timeout: 5) { act(thing) } else { say("NOT THERE: \(thing)") }
  }
  /// The glass and the button under it are both called 摇一颗: the glass is the tall one.
  var shakes: [XCUIElement] { page.buttons.matching(NSPredicate(format: "label == %@", "摇一颗")).allElementsBoundByIndex.sorted { $0.frame.height > $1.frame.height } }
  /// The star that hangs over the jar.
  var star: XCUIElement { page.buttons.matching(NSPredicate(format: "label == %@", "放回罐子里")).firstMatch }
  /// 我也想要 on the paper: a button that can be on or off is a switch to the iPhone, and this one comes before the
  /// list's (without a paper it's the list's first, and that lies under the bar at the foot of the screen).
  var want: XCUIElement { page.switches.matching(NSPredicate(format: "label CONTAINS %@", "想要")).firstMatch }

  /// Safari has something to say about its own buttons the first time it is used, in a balloon over the page, and the
  /// next touch on the page only puts that away: the page hears a finger, and no click (2026-12-24). Asked not to show
  /// any; if one is there all the same, its cross is tapped.
  var balloon: XCUIElement { safari.staticTexts.matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", "共享菜单", "share menu")).firstMatch }
  func noBalloon() {
    guard balloon.exists else { return }
    let at = balloon.frame
    say("Safari's balloon, its words at \(at)")
    let cross = safari.buttons.matching(NSPredicate(format: "label IN %@", ["关闭", "Close", "close", "xmark"])).allElementsBoundByIndex.first { abs($0.frame.midY - at.minY) < 60 }
    if let cross { cross.tap() } else { safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: safari.frame.maxX - 38, dy: at.minY + 12)).tap() }
    sleep(2)
    say("the balloon \(balloon.exists ? "STILL THERE" : "is gone")")
  }
  func open() -> Bool {
    safari.launchArguments = ["-com.apple.TipKit.HideAllTips", "1"]
    for _ in 1...3 {
      safari.launch()
      safari.open(address)
      if page.buttons["许个愿"].firstMatch.waitForExistence(timeout: 90) {
        sleep(25)
        noBalloon()
        return true
      }
      picture("0 it didn't open")
      safari.terminate()
    }
    return false
  }

  func testWish() throws {
    guard open() else { say("the page never came"); throw XCTSkip("the page never came") }
    picture("0 the jar")
    guard let glass = shakes.first else { say("no glass"); print(page.debugDescription.prefix(9000)); return XCTFail("no glass") }
    say("the glass \(glass.frame), the buttons called the same: \(shakes.count)")

    // (a star has to come out for the rest: if the tap went nowhere, once more, and the first one stands as it was)
    for go in 1...3 {
      step("1 the glass tapped\(go > 1 ? ", again" : "")", 5) { middle(glass).tap() }
      if star.waitForExistence(timeout: 15) { break }
      say("no star came out; Safari's balloon: \(balloon.exists)"); noBalloon()
    }
    step("2 wanted", 2) { touch(want) { $0.tap() } }
    step("3 the star tapped", 5) { touch(star) { middle($0).tap() } }
    step("4 摇一颗", 5) { if let b = shakes.last { b.tap() } }
    _ = star.waitForExistence(timeout: 20)
    step("5 the star carried aside", 5) { touch(star) { drag(middle($0), 110, 24) } }
    step("6 the star dropped into the mouth", 5) { touch(star) { drag(middle($0), 0, 90) } }
    step("7 the stars stirred", 4) {
      let from = glass.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.65))
      drag(from, glass.frame.width * 0.4, 4)
      drag(from.withOffset(CGVector(dx: glass.frame.width * 0.4, dy: 4)), -glass.frame.width * 0.4, 0)
    }
    step("8 the page moved from the glass", 3) { drag(middle(glass), 0, -190) }
    step("9 许个愿", 4) { touch(page.buttons["许个愿"].firstMatch) { $0.tap() } }
    step("10 another paper", 2) { touch(called("水蓝").firstMatch) { $0.tap() } }
    step("11 written", 2) {
      touch(page.textViews.firstMatch) {
        $0.tap()
        say("the keyboard \(keys.waitForExistence(timeout: 150))")
        sleep(2)
        $0.typeText("桌上冰球")
      }
    }
    let send = button("放进罐子")
    say("放进罐子 at \(send.exists ? "\(send.frame), \(send.isHittable ? "reached" : "OUT OF REACH")" : "nowhere"), the keys from \(keys.exists ? "\(keys.frame.minY)" : "none")")
    step("12 into the jar", 9) { touch(send) { $0.tap() } }
    step("13 down to the tip", 3) {
      let tip = button("请 Steve 喝一杯")
      for _ in 1...4 where !tip.isHittable { page.swipeUp(); sleep(1) }
      touch(tip) { $0.tap() }
    }
    step("14 the address copied", 2) { touch(button("复制邮箱")) { $0.tap() } }
  }
}
