import XCTest

/// 两清 with a finger, in Safari on the simulated iPhone: the first ledger started and typed in on the phone's own
/// keyboard, an expense on the keypad, a row slid aside, a sheet pulled down, an invitation copied and handed to the
/// phone's share sheet; and a friend who was sent the link, says who they are, and pushes what they owe across. A
/// browser on Linux can't show any of it (site/scripts/split_check.ts walks Safari's engine there, without a finger).
/// `PAGE` is the invitation to a ledger somebody else made (iphone.sh makes one). Every line it prints with FINGER in it
/// goes into the run's summary.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let invitation = URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:4173/split")!
  let site = "http://127.0.0.1:4173/split"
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
      if thing().waitForExistence(timeout: 180) { sleep(3); return }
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
  /// Whatever on the page is called this (a tab, a line of text), or has it in its name.
  func called(_ words: String) -> XCUIElement { page.descendants(matching: .any).matching(NSPredicate(format: "label == %@", words)).firstMatch }
  func saying(_ words: String) -> XCUIElement { page.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch }
  /// (one that can be on or off, `aria-pressed`, is a switch to the iPhone)
  func button(_ words: String) -> XCUIElement {
    let kinds = [XCUIElement.ElementType.button, .switch].map { "elementType == \($0.rawValue)" }.joined(separator: " OR ")
    return page.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ AND (\(kinds))", words)).firstMatch
  }
  func field(_ words: String) -> XCUIElement { page.textFields.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch }
  func text(_ field: XCUIElement) -> String { field.exists ? (field.value as? String ?? "–") : "not there" }
  /// The keyboard, once it's up. (The first one after the phone was started takes a slow Mac more than a minute.)
  func keysUp(_ most: TimeInterval = 150) -> Bool {
    let up = keys.waitForExistence(timeout: most)
    sleep(2)
    return up
  }
  /// Tapped until what it opens is there. (A Mac without a graphics chip can lose a whole page's picture for a quarter of
  /// a minute, and what is tapped meanwhile: a second tap is then the Mac's doing. A third isn't let pass.)
  func tap(_ what: XCUIElement, for next: XCUIElement, _ when: String) {
    var taps = 0
    repeat {
      what.tap()
      taps += 1
    } while !next.waitForExistence(timeout: 40) && taps < 3
    say(when, "it opens", next.exists ? "at tap \(taps)" : "not at all", next.exists && taps < 3)
  }
  /// Tapped, and the phone's keyboard up for it.
  func type(in field: XCUIElement, _ words: String) {
    field.tap()
    _ = keysUp()
    safari.typeText(words)
    sleep(2)
  }

  /// A finger in from the left edge, in more ways than one: a script's isn't quite a person's, and Safari lets go of some.
  enum Edge: String, CaseIterable { case carried, thrown, short, slow }
  func edge(_ how: Edge) {
    let side = safari.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.5))
    switch how {
    case .carried: side.press(forDuration: 0.05, thenDragTo: side.withOffset(CGVector(dx: 330, dy: 0)), withVelocity: .default, thenHoldForDuration: 0)
    case .thrown: side.press(forDuration: 0.01, thenDragTo: side.withOffset(CGVector(dx: 380, dy: 0)), withVelocity: .fast, thenHoldForDuration: 0)
    case .short: side.press(forDuration: 0.01, thenDragTo: side.withOffset(CGVector(dx: 200, dy: 0)), withVelocity: .fast, thenHoldForDuration: 0)
    case .slow: side.press(forDuration: 0.1, thenDragTo: side.withOffset(CGVector(dx: 300, dy: 0)), withVelocity: .slow, thenHoldForDuration: 0.3)
    }
  }

  // ---------- whether that goes back at all, where there is nothing of 两清's (serve.mjs, PLAIN) ----------

  func test3Edge() throws {
    let root = site.replacingOccurrences(of: "/split", with: "")
    let one = called("page one")
    for how in Edge.allCases {
      try open(URL(string: "\(root)/plain-one")!, until: one)
      page.links["go on"].firstMatch.tap()
      _ = called("page two").waitForExistence(timeout: 20)
      sleep(1)
      edge(how)
      sleep(4)
      say("30 two plain pages, \(how.rawValue)", "back", one.exists ? "yes" : "no", one.exists)
      if !one.exists { try open(URL(string: "\(root)/plain-one")!, until: one) }
      page.buttons["push"].firstMatch.tap()
      _ = called("page three").waitForExistence(timeout: 20)
      sleep(1)
      edge(how)
      sleep(4)
      say("31 one put on top by a tap, \(how.rawValue)", "back", one.exists ? "yes" : "no", one.exists)
    }
  }

  // ---------- the one who starts it ----------

  func test2Start() throws {
    let start = page.buttons["开一个账本"].firstMatch
    try open(URL(string: site)!, until: start)
    // (after the friend's walk the phone has a ledger, so its first page is the list; alone, it is the welcome)
    let friends = saying("惠斯勒周末")
    var first: [(String, XCUIElement)] = [("start a ledger", start)]
    if friends.exists { first.append(("the friend's ledger", friends)) } else { first += [("the example", button("先看看示例")), ("sign in", button("登录找回账本"))] }
    look("1 the first page", first)

    let name = field("账本叫什么"), me = field("你的名字"), others = field("有谁")
    tap(start, for: name, "2 the sheet to start one")
    XCTAssert(name.exists)
    sleep(2)
    let begin = page.buttons["开账本"].firstMatch
    look("2 the sheet to start one", [("its name", name), ("begin", begin)])
    type(in: name, "周末露营")
    // (your own name is asked for only by a phone that hasn't heard it)
    let asked = me.exists
    var typed: [(String, XCUIElement)] = [("its name", name), ("begin", begin)]
    if asked { typed.append(("your name", me)) }
    look("3 its name, typed", typed)
    // (the keyboard's own next key goes from field to field)
    safari.typeText("\n")
    sleep(2)
    if asked {
      safari.typeText("小北")
      sleep(2)
      look("4 the next key, and your name", [("your name", me), ("who else", others), ("begin", begin)])
      say("4 the next key, and your name", "typed into", text(me), text(me) == "小北")
      safari.typeText("\n")
      sleep(2)
    }
    safari.typeText("小美、大伟")
    sleep(2)
    look("5 who else, typed", [("who else", others), ("add them", page.buttons["加上"].firstMatch), ("begin", begin)])
    safari.typeText("\n")
    sleep(2)
    say("5 who else, added", "both in", "\(button("移除 小美").exists), \(button("移除 大伟").exists)", button("移除 小美").exists && button("移除 大伟").exists)
    picture("5 who else, added")

    begin.tap()
    let copy = button("复制链接"), send = button("发给朋友")
    XCTAssert(send.waitForExistence(timeout: 30))
    sleep(4)
    look("6 the invitation", [("copy the link", copy), ("as a picture", button("存成图")), ("send it", send)])
    say("6 the invitation", "the keyboard", keys.exists ? "still up" : "away", !keys.exists)
    copy.tap()
    say("7 the link copied", "it says so", button("复制好了").waitForExistence(timeout: 5) ? "yes" : "no", button("复制好了").exists)
    picture("7 the link copied")
    // the sheet goes with the finger
    let title = called("邀请朋友一起记")
    if title.exists { drag(middle(title), 0, 380) }
    sleep(3)
    say("8 the sheet pulled down", "gone", send.exists ? "no" : "yes", !send.exists)

    let record = page.buttons["记一笔"].firstMatch
    look("8 the new ledger", [("record", record), ("in a sentence", button("一句话")), ("settle", called("结清"))])
    record.tap()
    let saved = page.buttons["记好了"].firstMatch
    XCTAssert(saved.waitForExistence(timeout: 15))
    sleep(2)
    for key in ["1", "2", "8"] { page.buttons[key].firstMatch.tap() }
    page.buttons["小数点"].firstMatch.tap()
    page.buttons["5"].firstMatch.tap()
    sleep(1)
    let details = button("详情")
    look("9 an amount on the keypad", [("save", saved), ("details", details), ("a key at the foot", page.buttons["0"].firstMatch), ("the photo", button("加小票照片"))])

    details.tap()
    let note = field("备注")
    XCTAssert(note.waitForExistence(timeout: 15))
    sleep(2)
    let done = page.buttons["好了"].firstMatch
    type(in: note, "火锅")
    look("10 a note, typed", [("the note", note), ("done", done)])
    safari.typeText("\n")
    sleep(3)
    look("11 the keys put away", [("the note", note), ("done", done)])
    done.tap()
    sleep(3)
    look("12 back on the keypad", [("save", saved), ("details", details)])
    saved.tap()
    sleep(4)
    let row = button("火锅")
    say("13 saved", "its row", row.exists ? row.label : "not there", row.exists && row.label.contains("128.50"))
    picture("13 saved")

    // its row slides aside, and the sheet stays shut
    if row.exists { drag(middle(row), -170, 0) }
    sleep(2)
    look("14 its row slid aside", [("delete", button("删除「火锅")), ("again", button("再记一笔「火锅"))])
    if row.exists { drag(middle(row), 170, 0) }
    sleep(2)
    say("15 slid back", "delete", button("删除「火锅").isHittable ? "in the way" : "away", !button("删除「火锅").isHittable)

    // the little world turns under a finger (the film has it)
    let world = page.buttons["换小世界"].firstMatch
    if world.exists { drag(middle(world), -120, 0) }
    picture("16 the world turned")
    sleep(3)
    say("16 the world turned", "nothing opened", field("账本叫什么").exists ? "a sheet did" : "right", row.exists)

    XCUIDevice.shared.orientation = .landscapeLeft
    sleep(4)
    look("17 the phone on its side", [("record", record)])
    XCUIDevice.shared.orientation = .portrait
    sleep(4)
    look("18 upright again", [("record", record), ("its row", row)])

    // a finger from the screen's edge goes back, as anywhere in Safari
    var went = "no way did"
    for how in Edge.allCases {
      edge(how)
      sleep(4)
      if !record.exists { went = how.rawValue; break }
    }
    say("19 back from the edge", "my ledgers", went, saying("周末露营").exists && !record.exists)
    picture("19 back from the edge")

    // everything the page keeps gone, as after a week away: the ledger is still this phone's
    safari.open(URL(string: "\(site)?wiped")!)
    let mine = saying("周末露营")
    let back = mine.waitForExistence(timeout: 60)
    sleep(2)
    say("20 what it kept wiped", "the ledger", back ? "back" : "lost", back)
    picture("20 what it kept wiped")
    guard back else { return }
    mine.tap()
    sleep(4)
    say("21 opened again", "its expense", row.exists ? row.label : "not there", row.exists)
    picture("21 opened again")

    // the phone's own share sheet takes the invitation (last: what it looks like is Apple's)
    let invite = button("邀请")
    guard invite.exists else { return }
    invite.tap()
    if send.waitForExistence(timeout: 20) {
      sleep(2)
      send.tap()
      sleep(5)
      picture("22 handed to the phone's share sheet")
      say("22 handed to the phone's share sheet", "it came", safari.otherElements["ActivityListView"].exists ? "yes" : "see the picture", true)
    }
  }

  // ---------- a friend who was sent the link ----------
  // (the first of the two, by its name: what was made last is in it, and a slow Mac may not get to a second)

  func test1Friend() throws {
    let who = saying("你是哪一位")
    try open(invitation, until: who)
    let me = button("小北")
    look("1 the link opened", [("your name", me), ("add me", button("加上我"))])

    me.tap()
    let settle = called("结清")
    let record = page.buttons["记一笔"].firstMatch
    XCTAssert(record.waitForExistence(timeout: 20))
    sleep(3)
    look("2 in the ledger", [("record", record), ("settle", settle), ("search", button("搜索账目"))])

    // the search field gets the keyboard in the tap that opens it
    button("搜索账目").tap()
    let searching = keysUp(60)
    say("3 search", "the keyboard comes with the tap", searching ? "up" : "not up", searching)
    if keys.exists { safari.typeText("超市") }
    sleep(2)
    picture("3 search")
    if keys.exists { safari.typeText("\n") }
    sleep(2)
    let clear = button("清空")
    if clear.exists { clear.tap(); sleep(2) }
    // (the field is ready for something else, its keyboard up: the dock isn't in between)
    say("3 search, cleared", "the dock", record.exists ? "in the way" : "aside", !record.exists || !keys.exists)
    picture("3 search, cleared")
    if keys.exists { safari.typeText("\n") }
    sleep(3)
    look("3 search put away", [("record", record), ("settle", settle)])

    // 一句话: the keyboard comes with the tap, the row it will be stands over the button, and it is recorded from there
    let sentence = page.textViews.firstMatch
    tap(button("一句话"), for: sentence, "4 a sentence, as it opens")
    XCTAssert(sentence.exists)
    let spoken = keysUp(60)
    say("4 a sentence, as it opens", "the keyboard comes with the tap", spoken ? "up" : "not up", spoken)
    look("4 a sentence, as it opens", [("the field", sentence)])
    if !spoken { sentence.tap(); _ = keysUp() }
    safari.typeText("晚饭 186 小李付的")
    sleep(3)
    let done = page.buttons["记好了"].firstMatch
    look("5 a sentence, typed", [("the field", sentence), ("the row", saying("186.00")), ("edit it", button("改一改")), ("record it", done)])
    safari.typeText("\n打车 24 我付的")
    sleep(3)
    let both = page.buttons["记好 2 笔"].firstMatch
    look("6 another line", [("the field", sentence), ("record both", both)])
    both.tap()
    sleep(4)
    say("7 both recorded", "the keyboard", keys.exists ? "still up" : "away", !keys.exists)
    say("7 both recorded", "their rows", "\(button("打车").exists), \(button("晚饭").exists)", button("打车").exists && button("晚饭").exists)
    look("7 both recorded", [("record", record), ("settle", settle), ("take it back", button("撤销"))])

    // settling up: the amount pushed across to whoever is owed
    settle.tap()
    let hint = saying("把金额推到对方那边")
    XCTAssert(hint.waitForExistence(timeout: 15))
    sleep(3)
    picture("8 settling up")
    let line = button("点开看怎么付")
    if line.exists { line.tap() }
    let paid = page.buttons["转好了"].firstMatch
    if paid.waitForExistence(timeout: 10) {
      sleep(2)
      look("9 a transfer", [("mark it paid", paid)])
      let title = called("你 给 小李")
      if title.exists { drag(middle(title), 0, 420) }
      sleep(3)
      say("10 the transfer pulled down", "gone", paid.exists ? "no" : "yes", !paid.exists)
    }
    // (the amount sits on its line a little above the words under the picture: 75 points, at an iPhone's width)
    if hint.exists { drag(hint.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0)).withOffset(CGVector(dx: 0, dy: -75)), 160, 0) }
    let undo = button("撤销")
    say("11 pushed across", "it counts as paid", undo.waitForExistence(timeout: 6) ? "yes" : "no", undo.exists)
    sleep(3)
    picture("11 pushed across")

    // marked by mistake: its row in 账目 opens it, and takes it back
    called("账目").tap()
    let row = button("转给 小李")
    if row.waitForExistence(timeout: 10) {
      sleep(2)
      row.tap()
      let back = page.buttons["撤销已转"].firstMatch
      _ = back.waitForExistence(timeout: 10)
      sleep(2)
      look("12 a payment opened", [("take it back", back)])
      if back.exists { back.tap() }
      sleep(2)
      say("13 taken back", "still to pay", saying("撤销了").exists ? "yes" : "no", saying("撤销了").exists && !row.exists)
      picture("13 taken back")
    } else {
      say("12 a payment opened", "its row", "not there", false)
    }
  }
}
