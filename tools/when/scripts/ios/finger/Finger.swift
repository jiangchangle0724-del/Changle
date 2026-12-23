import XCTest

/// 约时间 with a finger, in Safari on the simulated iPhone. A script inside the page (drive.js) can show how things
/// look; this shows what a finger can do: where each field and button is once the phone's keyboard is up, whether
/// it can be reached, and whether what is dragged follows. `PAGE` is the address of a gathering somebody else made
/// (run.sh makes one). Every line it prints with FINGER in it goes into the run's summary.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let gathering = URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:8787/when/")!
  var page: XCUIElement { safari.webViews.firstMatch }
  var keys: XCUIElement { safari.keyboards.firstMatch }

  override func setUp() {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = .portrait
  }

  // ---------- what it says ----------

  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ when: String, _ what: String, _ found: String, _ good: Bool, _ more: String = "") {
    print("FINGER | \(when) | \(what) | \(found) | \(good ? "yes" : "NO") | \(more) |")
  }
  /// Where things are, whether a finger reaches them, and where the keys begin.
  func look(_ when: String, _ things: [(String, XCUIElement)]) {
    let up = keys.exists
    for (name, thing) in things {
      let at = thing.exists ? "\(Int(thing.frame.minY))–\(Int(thing.frame.maxY))" : "not there"
      say(when, name, at, thing.exists && thing.isHittable, up ? "keys from \(Int(keys.frame.minY))" : "no keys")
    }
    picture(when)
  }

  // ---------- what it does ----------

  func open(_ address: URL, until thing: @autoclosure () -> XCUIElement) throws {
    for _ in 1...2 {
      safari.launch()
      safari.open(address)
      // (and whatever comes in with the page has settled)
      if thing().waitForExistence(timeout: 90) { sleep(3); return }
      picture("didn't open")
      safari.terminate()
    }
    say("0 opening", address.absoluteString, "it never came", false)
    throw XCTSkip("the page never came")
  }
  func drag(_ from: XCUICoordinate, _ dx: CGFloat, _ dy: CGFloat) {
    from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: dx, dy: dy)), withVelocity: .default, thenHoldForDuration: 0)
  }
  func middle(_ thing: XCUIElement) -> XCUICoordinate { thing.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)) }
  func labelled(_ words: String) -> XCUIElementQuery { page.buttons.matching(NSPredicate(format: "label CONTAINS %@", words)) }

  /// A friend who was sent the link: a sentence, their name on the keyboard, the phone on its side, a seat.
  func testFriend() throws {
    let evenings = page.buttons["晚上都行"]
    try open(gathering, until: evenings)
    picture("1 the link opened")

    page.buttons["说一句"].firstMatch.tap()
    let sentence = page.textViews.firstMatch
    XCTAssert(sentence.waitForExistence(timeout: 10))
    sleep(3)
    let fill = page.buttons["就这样填"]
    look("2 a sentence, as it opens", [("field", sentence), ("button", fill)])
    if !keys.exists { sentence.tap(); sleep(3) }
    sentence.typeText("周末都行")
    sleep(2)
    look("3 a sentence, typed", [("field", sentence), ("button", fill)])
    fill.tap()
    sleep(3)
    say("4 filled in", "times marked", "\(labelled(": 有空").count)", labelled(": 有空").count > 0)
    picture("4 filled in")

    page.buttons["填好了"].tap()
    let name = page.textFields.firstMatch
    XCTAssert(name.waitForExistence(timeout: 10))
    sleep(3)
    let sit = page.buttons["入座"]
    look("5 who are you, as it opens", [("field", name), ("button", sit)])
    if !keys.exists {
      name.tap()
      sleep(3)
      look("6 who are you, the field tapped", [("field", name), ("button", sit)])
    }
    name.typeText("小北")
    sleep(2)
    look("7 who are you, typed", [("field", name), ("button", sit)])

    XCUIDevice.shared.orientation = .landscapeLeft
    sleep(4)
    look("8 the phone on its side", [("field", name), ("button", sit)])
    XCUIDevice.shared.orientation = .portrait
    sleep(4)
    look("9 upright again", [("field", name), ("button", sit)])

    sit.tap()
    sleep(5)
    say("10 at the table", "the sheet has gone", name.exists ? "no" : "yes", !name.exists)
    picture("10 at the table")
  }

  /// The one who asks: turns the turntable, names the gathering, sends it, paints with a thumb.
  func testHost() throws {
    let home = gathering.deletingLastPathComponent()
    let send = page.buttons["发给朋友"]
    try open(home, until: send)
    let name = page.textFields.firstMatch
    let first = name.value as? String ?? "–"
    picture("1 the first page")

    // the turntable follows, and another dish comes to the front
    let table = page.buttons[first].firstMatch
    if table.exists { drag(middle(table), -110, 0) } else { say("2 the turntable", "the dish in front", "no \(first)", false) }
    sleep(3)
    let second = name.value as? String ?? "–"
    say("2 the turntable dragged", "what's in front", "\(first) → \(second)", first != second)
    picture("2 the turntable dragged")

    name.tap()
    sleep(3)
    look("3 its name, tapped", [("field", name), ("button", send)])
    name.typeText("局")
    sleep(1)
    picture("3 its name, typed")
    name.typeText("\n")
    sleep(3)
    look("4 the keys put away", [("field", name), ("button", send)])

    send.tap()
    let copy = page.buttons["复制，发到群里"]
    XCTAssert(copy.waitForExistence(timeout: 40))
    sleep(3)
    look("5 the sheet to send it with", [("button", copy)])
    // the sheet goes with the finger
    let title = page.staticTexts["桌子摆好了"].firstMatch
    if title.exists { drag(middle(title), 0, 330) }
    sleep(3)
    say("6 the sheet dragged down", "gone", copy.exists ? "no" : "yes", !copy.exists)
    picture("6 the sheet dragged down")

    // a thumb across the evenings fills them; up the page it only scrolls
    let empty = labelled("晚上: 没空")
    let many = empty.count
    if many > 1 { drag(middle(empty.element(boundBy: 0)), empty.element(boundBy: many - 1).frame.midX - empty.element(boundBy: 0).frame.midX, 0) }
    sleep(2)
    let full = labelled("晚上: 有空").count
    say("7 a thumb across the evenings", "marked", "\(full) of \(many)", many > 1 && full == many)
    picture("7 a thumb across the evenings")
    let before = labelled(": 有空").count
    page.swipeUp()
    sleep(2)
    say("8 a swipe up the page", "marked by it", "\(labelled(": 有空").count - before)", labelled(": 有空").count == before)
    picture("8 a swipe up the page")
  }
}
