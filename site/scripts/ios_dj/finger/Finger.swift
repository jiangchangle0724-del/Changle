import XCTest

/// 打碟's phone page with a finger, on the simulated iPhone: the player at the foot of the screen and the sheets, after
/// what an iPhone gets wrong: the keyboard up and away again, the page scrolled, a tab changed, a sheet opened. Once in
/// Safari and once opened from the home screen, as Steve has it. `PAGE` is the table's address (run.sh makes one).
/// Every line it prints with FINGER in it goes into the run's summary.
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let webapp = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let table = URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:4173/")!
  /// whichever has the page
  lazy var app: XCUIApplication = safari
  var page: XCUIElement { app.webViews.firstMatch }
  var keys: XCUIElement { app.keyboards.firstMatch }
  var part = ""

  override func setUp() {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = .portrait
  }

  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = "\(part) \(name)"
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ when: String, _ what: String, _ found: String, _ good: Bool, _ more: String = "") {
    print("FINGER | \(part) \(when) | \(what) | \(found) | \(good ? "yes" : "NO") | \(more) |")
  }
  func called(_ words: String) -> XCUIElement { page.descendants(matching: .any).matching(NSPredicate(format: "label == %@", words)).firstMatch }
  func button(_ words: String) -> XCUIElement { page.buttons.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch }
  func middle(_ thing: XCUIElement) -> XCUICoordinate { thing.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)) }
  /// The player's own place: its last row, the tabs, stands on the foot of the screen (or of Safari's page).
  func player(_ when: String) {
    let tab = called("气氛")
    let screen = app.frame.maxY
    let up = keys.exists
    let foot = tab.exists ? tab.frame.maxY : -1
    // (8 points of air, the home bar's 34, and Safari's own bar under a page that isn't an app)
    let far = screen - foot
    say(when, "the player's foot", tab.exists ? "\(Int(foot)) of \(Int(screen))" : "not there", up || (tab.exists && far > 20 && far < (app == safari ? 150 : 70)), up ? "keys from \(Int(keys.frame.minY))" : "no keys")
    picture(when)
  }
  func sheet(_ when: String, _ title: String) {
    let t = called(title)
    say(when, "the sheet \(title)", t.exists ? "\(Int(t.frame.minY))–\(Int(t.frame.maxY)), \(t.isHittable ? "reached" : "out of reach")" : "not there", t.exists && t.isHittable)
    picture(when)
  }
  func close() {
    page.buttons.matching(NSPredicate(format: "label == %@", "关闭")).allElementsBoundByIndex.last { $0.isHittable }?.tap()
    sleep(2)
  }
  func pull(_ from: CGFloat, _ to: CGFloat) {
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: from)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: to)), withVelocity: .fast, thenHoldForDuration: 0)
    sleep(2)
  }
  /// The first song on the list a finger can reach, asked for.
  func ask() {
    let songs = page.buttons.matching(NSPredicate(format: "label CONTAINS %@", "点这首")).allElementsBoundByIndex
    let low = keys.exists ? keys.frame.minY - 60 : app.frame.maxY - 260
    if let s = songs.first(where: { $0.frame.minY > 160 && $0.frame.maxY < low }) { s.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)).tap() }
    sleep(1)
  }

  /// Safari's tips on a new phone lie over its foot, and our player there: a tap on the page's own name, where there's nothing to press, puts one away.
  func tips() {
    guard app == safari else { return }
    for _ in 1...2 { app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.13)).tap(); sleep(2) }
  }

  func night() {
    let name = page.textFields.firstMatch
    guard name.waitForExistence(timeout: 90) else { say("0", "the page", "it never came", false); picture("0 never came"); return }
    // (the door asks the rooms server who's there first; on a Mac this slow that took over a minute)
    let door = button("坐下")
    for _ in 1...60 where !(door.exists && door.isEnabled) { sleep(2) }
    say("0", "坐下 can be tapped", door.exists ? (door.isEnabled ? "yes" : "still waiting") : "not there", door.exists && door.isEnabled)
    sleep(2)
    name.tap(); sleep(2); app.typeText("小北"); sleep(1); picture("0 my name")
    app.typeText("\n"); sleep(2)
    if button("坐下").exists { button("坐下").tap() }
    guard called("气氛").waitForExistence(timeout: 40) else { say("0", "sat down", "no", false); picture("0 not in"); return }
    sleep(3); tips()
    player("1 sat down")
    // (a search box is its own kind of field here, and asking for one that isn't there takes five minutes to give up)
    let find = page.searchFields.firstMatch.waitForExistence(timeout: 10) ? page.searchFields.firstMatch : page.textFields.firstMatch
    guard find.exists else { say("2", "the search box", "not there", false); picture("2 no search box"); return }
    find.tap(); sleep(2); app.typeText("zjl"); sleep(2); player("2 looking for a song")
    pull(0.45, 0.2); player("3 the songs pulled up, keys still there")
    ask(); player("4 one asked for"); sleep(4); player("5 a moment later")
    pull(0.6, 0.3); player("6 pulled up"); pull(0.3, 0.6); player("7 and down")
    for _ in 1...4 { pull(0.25, 0.75) }
    let clear = button("清掉"); if clear.exists && clear.isHittable { clear.tap(); sleep(2) }
    player("8 the words cleared"); if keys.exists { app.typeText("\n"); sleep(2) }
    player("9 keys away")
    pull(0.65, 0.25); player("10 down the list"); ask(); player("11 one asked for there"); sleep(8); player("12 its card gone")
    pull(0.65, 0.25); player("13 further down")
    called("歌单").tap(); sleep(2); player("14 the playlist")
    button("派对设置").tap(); sleep(3); sheet("15 party settings", "派对设置"); close(); player("16 shut")
    called("点歌").tap(); sleep(2); pull(0.65, 0.25); pull(0.65, 0.25); player("17 songs, far down")
    called("歌单").tap(); sleep(2); button("让 DJ 配").tap(); sleep(3); sheet("18 DJ's list", "今晚什么局？")
    let say_ = page.textViews.firstMatch
    if say_.exists { say_.tap(); sleep(2); app.typeText("chifan"); sleep(1); sheet("19 typed in it", "今晚什么局？") }
    close(); sleep(1); player("20 shut")
    called("点歌").tap(); sleep(2); player("21 songs again"); pull(0.65, 0.25); player("22 down")
    button("气球").exists ? () : (); picture("23 the end")
  }

  /// Safari, started: a Mac that's only just up can need more than one go.
  func start() {
    // (up already, from the part before: a Mac this slow can't put it away to start it afresh)
    if safari.state == .runningForeground || safari.state == .runningBackground || safari.state == .runningBackgroundSuspended {
      safari.activate()
      if safari.wait(for: .runningForeground, timeout: 60) { sleep(5); return }
    }
    for _ in 1...3 {
      safari.launch()
      if safari.wait(for: .runningForeground, timeout: 90) { sleep(5); return }
    }
  }
  /// From the home page, where an app on the home screen opens: 入座, then the table's four letters.
  func sit() {
    let door = button("入座")
    guard door.waitForExistence(timeout: 60) else { return }
    sleep(4); door.tap(); sleep(3); picture("0 入座")
    let box = page.textFields.matching(NSPredicate(format: "label CONTAINS %@", "桌号")).firstMatch
    (box.exists ? box : page.textFields.firstMatch).tap(); sleep(2)
    app.typeText(table.absoluteString.components(separatedBy: "/").last ?? ""); sleep(5); picture("0 the code typed")
  }

  // (Safari first: after the app from the home screen, on a slow Mac it wouldn't start again)
  func test1Safari() {
    part = "A"
    start(); safari.open(table); night()
  }

  /// The same from the home screen: Safari's own 添加到主屏幕, then its icon.
  func test2HomeScreen() {
    part = "B"
    start(); safari.open(table); sleep(12)
    func press(_ names: [String], in app: XCUIApplication, _ what: String) -> Bool {
      for n in names {
        for q in [app.buttons, app.cells, app.menuItems, app.staticTexts] {
          let e = q.matching(NSPredicate(format: "label == %@ OR identifier == %@", n, n)).firstMatch
          if e.exists && e.isHittable { e.tap(); sleep(3); picture("0 \(what)"); return true }
        }
      }
      picture("0 no \(what)"); print("FINGER-TREE \(what)\n\(app.debugDescription.prefix(9000))")
      return false
    }
    // Safari's tips on a new phone lie over its buttons, and the first tap only puts one away: so by turns, until 共享 is pressed
    let share = safari.buttons.matching(NSPredicate(format: "identifier == 'ShareButton' OR label IN {'共享', '分享', 'Share'}")).firstMatch
    let more = safari.buttons["MoreMenuButton"].firstMatch
    var opened = false
    for _ in 1...8 where !opened {
      if share.exists && share.isHittable { share.tap(); sleep(4); opened = true; break }
      if more.exists && more.isHittable { more.tap() } else { safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap() }
      sleep(3)
    }
    picture("0 the share sheet"); say("0", "Safari's share sheet", opened ? "open" : "not reached", opened)
    let add = ["添加到主屏幕", "添加至主屏幕", "Add to Home Screen"]
    var found = press(add, in: safari, "add to the home screen")
    for _ in 1...3 where !found {
      _ = press(["查看更多", "更多", "More", "View More"], in: safari, "more in the sheet")
      safari.swipeUp(); sleep(2); found = press(add, in: safari, "add to the home screen")
    }
    _ = press(["添加", "Add"], in: safari, "add"); sleep(4)
    picture("0 the home screen")
    let icon = springboard.icons.matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@ OR label CONTAINS %@", "开席", "changle", "打碟")).firstMatch
    guard icon.waitForExistence(timeout: 10) else { say("0", "its icon", "not there", false); return }
    icon.tap(); sleep(8); picture("0 opened from the home screen")
    app = webapp
    say("0", "opened from the home screen", webapp.state == .runningForeground ? "running" : "state \(webapp.state.rawValue)", webapp.webViews.firstMatch.exists)
    sit(); night()
  }
}
