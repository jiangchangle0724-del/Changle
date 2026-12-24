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

  /// Safari has something to say about its own buttons the first time it's used, over the page, and the next touch
  /// only puts that away: once, the first two go to the top of the page, where they do nothing.
  static var greeted = false
  func open(_ address: URL, until thing: @autoclosure () -> XCUIElement) throws {
    for _ in 1...2 {
      safari.launch()
      safari.open(address)
      // (and whatever comes in with the page has settled)
      if thing().waitForExistence(timeout: 90) {
        sleep(Self.greeted ? 3 : 25)
        if !Self.greeted { for _ in 1...2 { safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.08)).tap(); sleep(2) } }
        Self.greeted = true
        return
      }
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
  /// A button that can be on or off (`aria-pressed`) is a switch to the iPhone: the dishes, the shortcuts, the times.
  func times(_ words: String) -> XCUIElementQuery { page.switches.matching(NSPredicate(format: "label CONTAINS %@", words)) }
  /// The keyboard, once it's up. (The first one after the phone was started takes a slow Mac more than a minute.)
  func keysUp() -> Bool {
    let up = keys.waitForExistence(timeout: 150)
    sleep(3)
    return up
  }

  /// A friend who was sent the link: a sentence, their name on the keyboard, the phone on its side, a seat.
  func test2Friend() throws {
    let evenings = page.switches["晚上都行"]
    try open(gathering, until: evenings)
    picture("1 the link opened")

    page.buttons["说一句"].firstMatch.tap()
    let sentence = page.textViews.firstMatch
    XCTAssert(sentence.waitForExistence(timeout: 10))
    let fill = page.buttons["就这样填"]
    say("2 a sentence, as it opens", "the keyboard comes by itself", "", keysUp())
    look("2 a sentence, as it opens", [("field", sentence), ("button", fill)])
    if !keys.exists { sentence.tap(); _ = keysUp() }
    sentence.typeText("周末都行")
    sleep(2)
    look("3 a sentence, typed", [("field", sentence), ("button", fill)])
    fill.tap()
    sleep(3)
    say("4 filled in", "times marked", "\(times(": 有空").count)", times(": 有空").count > 0)
    picture("4 filled in")

    page.buttons["填好了"].tap()
    let name = page.textFields.firstMatch
    XCTAssert(name.waitForExistence(timeout: 10))
    let sit = page.buttons["入座"]
    say("5 who are you, as it opens", "the keyboard comes by itself", "", keysUp())
    look("5 who are you, as it opens", [("field", name), ("button", sit)])
    if !keys.exists {
      name.tap()
      _ = keysUp()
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
  func test1Host() throws {
    let home = gathering.deletingLastPathComponent()
    let send = page.buttons["发给朋友"]
    try open(home, until: send)
    let name = page.textFields.firstMatch
    let first = name.value as? String ?? "–"
    picture("1 the first page")

    // the turntable follows, and another dish comes to the front
    let table = page.switches[first].firstMatch
    if table.exists { drag(middle(table), -110, 0) } else { say("2 the turntable", "the dish in front", "no \(first)", false) }
    sleep(3)
    let second = name.value as? String ?? "–"
    say("2 the turntable dragged", "what's in front", "\(first) → \(second)", first != second)
    picture("2 the turntable dragged")

    name.tap()
    say("3 its name, tapped", "the keyboard comes", "", keysUp())
    look("3 its name, tapped", [("field", name)])
    name.typeText("局")
    sleep(1)
    picture("3 its name, typed")
    name.typeText("\n")
    sleep(3)
    look("4 the keys put away", [("field", name), ("button", send)])

    send.tap()
    let title = page.staticTexts["桌子摆好了"].firstMatch
    XCTAssert(title.waitForExistence(timeout: 60))
    sleep(3)
    look("5 the sheet to send it with", [("button", send)])
    // the sheet goes with the finger
    if title.exists { drag(middle(title), 0, 330) }
    sleep(3)
    say("6 the sheet dragged down", "gone", title.exists ? "no" : "yes", !title.exists)
    picture("6 the sheet dragged down")

    // a thumb across the evenings fills them; up the page it only scrolls
    let empty = times("晚上: 没空")
    let many = empty.count
    if many > 1 { drag(middle(empty.element(boundBy: 0)), empty.element(boundBy: many - 1).frame.midX - empty.element(boundBy: 0).frame.midX, 0) }
    sleep(2)
    let full = times("晚上: 有空").count
    say("7 a thumb across the evenings", "marked", "\(full) of \(many)", many > 1 && full == many)
    picture("7 a thumb across the evenings")
    let before = times(": 有空").count
    page.swipeUp()
    sleep(2)
    say("8 a swipe up the page", "marked by it", "\(times(": 有空").count - before)", times(": 有空").count == before)
    picture("8 a swipe up the page")
  }

  /// The one who asks, once the time is set: where it is, pasted from what a map's 分享 leaves (run.sh put it on the
  /// phone's clipboard), with the phone's own menu and then with our button. This phone has said its name at the
  /// friend's table by now.
  func test3Place() throws {
    func button(_ words: String) -> XCUIElement { page.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", words)).firstMatch }
    let send = page.buttons["发给朋友"]
    try open(gathering.deletingLastPathComponent(), until: send)
    send.tap()
    let title = page.staticTexts["桌子摆好了"].firstMatch
    guard title.waitForExistence(timeout: 60) else { return say("8 another gathering", "the sheet to send it with", "not there", false) }
    sleep(3)
    drag(middle(title), 0, 330)
    sleep(3)
    let evening = times("晚上: 没空").element(boundBy: 0)
    guard evening.waitForExistence(timeout: 10) else { return say("8 another gathering", "an evening", "not there", false) }
    evening.tap()
    page.buttons["填好了"].tap()
    let field = page.textFields.firstMatch
    // (a friend answers too, run.sh sees to it: nobody sets a time alone)
    guard button("就定").waitForExistence(timeout: 90) else { picture("8 a seat"); return say("8 a seat", "the button that sets the time", "not there", false) }
    sleep(4)
    button("就定").tap()
    let add = page.buttons["加上地点"]
    guard add.waitForExistence(timeout: 60) else { picture("9 the ticket"); return say("9 the ticket", "the place for a place", "not there", false) }
    sleep(12)
    look("9 the ticket", [("the place for a place", add), ("加到日历", page.links["加到日历"]), ("发到群里", page.buttons["发到群里"])])

    add.tap()
    guard field.waitForExistence(timeout: 20) else { return say("10 where it is, as it opens", "field", "not there", false) }
    let save = page.buttons["写到票上"]
    say("10 where it is, as it opens", "the keyboard comes by itself", "", keysUp())
    look("10 where it is, as it opens", [("field", field)])
    if !keys.exists { field.tap(); _ = keysUp() }

    /// What came in from the map: the name by itself, and its link kept.
    func came(_ when: String) {
      sleep(4)
      let name = field.value as? String ?? "–"
      say(when, "the name by itself", name, name == "Science World")
      say(when, "its link is kept", "", page.staticTexts["地图链接带上了"].exists)
      look(when, [("field", field), ("button", save)])
    }
    // (the phone's own menu over the field, in whichever language it speaks)
    let menu = safari.menuItems.matching(NSPredicate(format: "label IN {'粘贴', 'Paste'}")).firstMatch
    field.press(forDuration: 1.2)
    if !menu.waitForExistence(timeout: 8) { field.tap() }
    if menu.waitForExistence(timeout: 8) { picture("11 the phone's own menu"); menu.tap() } else { say("11 pasted with the phone's menu", "the menu", "not there", false) }
    came("11 pasted with the phone's menu")

    if page.buttons["不带"].exists { page.buttons["不带"].tap() }
    field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 14))
    let button = page.buttons["粘贴"]
    look("12 the field empty again", [("field", field), ("粘贴", button)])
    button.tap()
    // (the phone asks, wherever the finger was)
    let asks = menu.waitForExistence(timeout: 8)
    say("13 粘贴, tapped", "the phone asks first", asks ? "yes" : "no", true)
    picture("13 the phone asks first")
    if asks { menu.tap() }
    came("13 粘贴, tapped")
    if (field.value as? String) != "Science World" { field.tap(); field.typeText("Science World") }

    save.tap()
    sleep(5)
    let there = page.links.matching(NSPredicate(format: "label CONTAINS 'Science World'")).firstMatch
    look("14 on the ticket", [("the place", there)])
    say("14 on the ticket", "the sheet has gone", save.exists ? "no" : "yes", !save.exists)
  }
}
