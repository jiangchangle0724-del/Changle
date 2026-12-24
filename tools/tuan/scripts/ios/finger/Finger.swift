import UIKit
import XCTest

/// A whole order and a merchant's day on a simulated iPhone, with a finger, a picture at every step: what a computer's
/// browser can't show (the keyboard over the page, the phone's own pickers, Safari's bars, a row dragged by touch).
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let at = "http://127.0.0.1:8790"
  var page: XCUIElement { safari.webViews.firstMatch }
  var n = 0

  override func setUp() { continueAfterFailure = true; XCUIDevice.shared.orientation = .portrait }

  func picture(_ name: String) {
    n += 1
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = "\(String(format: "%02d", n)) \(name)"
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ what: String, _ found: String, _ good: Bool = true) { print("FINGER | \(what) | \(found) | \(good ? "yes" : "NO") |") }
  /// Opened, and drawn: a shared Mac has taken two minutes to show a first page.
  func open(_ path: String, _ wait: UInt32 = 8) {
    safari.open(URL(string: at + path)!); sleep(wait)
    if !page.staticTexts.firstMatch.waitForExistence(timeout: 240) { say("open \(path)", "nothing drawn in four minutes", false); picture("blank \(path.replacingOccurrences(of: "/", with: " "))") }
    sleep(2)
  }

  func find(_ words: String, _ exact: Bool = false) -> XCUIElement? {
    let p = exact ? NSPredicate(format: "label == %@", words) : NSPredicate(format: "label CONTAINS %@", words)
    for all in [page.buttons, page.links, page.staticTexts, page.otherElements] {
      let q = all.matching(p)
      for i in 0..<min(q.count, 5) { let e = q.element(boundBy: i); if e.exists && e.isHittable { return e } }
    }
    return nil
  }
  @discardableResult func tap(_ words: String, _ name: String? = nil, wait: UInt32 = 3, exact: Bool = false) -> Bool {
    var e = find(words, exact)
    for go in 1...8 where e == nil { if go > 3 { safari.swipeUp(velocity: .slow) }; sleep(2); e = find(words, exact) }
    guard let e else { say("tap \(words)", "not there", false); picture("no \(words)"); return false }
    let f = e.frame
    e.tap(); sleep(wait)
    say("tap \(words)", "\(Int(f.midX)),\(Int(f.midY))")
    if let name, !name.isEmpty { picture(name) }
    return true
  }
  func field(_ words: String) -> XCUIElement? {
    let p = NSPredicate(format: "label CONTAINS %@ OR placeholderValue CONTAINS %@", words, words)
    for all in [page.textFields, page.textViews, page.searchFields] { let q = all.matching(p); for i in 0..<min(q.count, 4) { let e = q.element(boundBy: i); if e.exists { return e } } }
    return nil
  }
  /// Into a field: tapped, typed into; and whether it stands in sight over the keyboard.
  func type(_ text: String, _ words: String, _ name: String) {
    guard let f = field(words) else { say("into \(words)", "no such field", false); picture("no field \(words)"); return }
    if !f.isHittable { safari.swipeUp(velocity: .slow); sleep(1) }
    f.tap()
    let keys = safari.keyboards.firstMatch
    if !keys.waitForExistence(timeout: 40) { f.tap(); sleep(3) }
    sleep(1)
    picture("\(name) tapped")
    let b = f.frame, k = keys.exists ? keys.frame : CGRect.zero
    say("\(words), over the keyboard", "field \(Int(b.minY))–\(Int(b.maxY)), keyboard from \(Int(k.minY)), page seen \(Int(page.frame.minY))–\(Int(page.frame.maxY))", keys.exists && b.maxY <= k.minY && b.minY >= 50)
    f.typeText(text); sleep(1)
    picture("\(name) typed")
  }
  func done() {
    // (the bar over the keyboard)
    for name in ["完成", "Done", "selected"] { let b = safari.toolbars.buttons[name].firstMatch; if b.exists && b.isHittable { b.tap(); sleep(2); return } }
    let b = safari.buttons.matching(NSPredicate(format: "label == '完成' OR label == 'Done'")).firstMatch
    if b.exists && b.isHittable { b.tap(); sleep(2) } else { say("the keyboard's 完成", "not there", false) }
  }
  func down(_ name: String) { safari.swipeUp(velocity: .default); sleep(2); picture(name) }

  func test1Order() {
    for _ in 1...3 { safari.launch(); if safari.wait(for: .runningForeground, timeout: 90) { break } }
    sleep(4)
    open("/tuan/s/ios-shop", 25)
    if let shut = [safari.buttons["xmark.circle.fill"], safari.buttons["关闭"]].first(where: { $0.exists && $0.isHittable }) { shut.tap(); sleep(2) }
    picture("a shop")
    tap("黄小米 2lb", "a good", wait: 4)
    down("a good, further down")
    tap("立即购买", "checkout", wait: 4)
    tap("大学区", "a place chosen", wait: 3)
    type("Lin Xiao", "称呼", "name")
    type("6045550188", "电话", "phone")
    tap("加微信号或给商家留言", "more to say", wait: 2)
    type("Ring the bell please", "备注", "note")
    done(); picture("the keyboard gone")
    tap("提交订单", "sent", wait: 8)
    down("the ticket, further down"); down("the ticket, at the end")
    tap("通知我", "the bell", wait: 3)
    if find("从这里开始") != nil || find("关闭") != nil { tap("关闭") }
    // looking for something
    open("/tuan/", 8); picture("home")
    type("rice", "搜店", "search")
    open("/tuan/cart", 6); picture("the cart, an order under way")
    open("/tuan/me", 6); picture("me")
  }

  /// 先试试 and 把接龙搬过来: a list copied somewhere else, pasted by the page's own button (iOS asks with a small 粘贴).
  func test3Paste() {
    if safari.state != .runningForeground { safari.activate(); sleep(4) }
    let list = "【周末小厨房】\n1️⃣ 手工猪肉水饺（50个/袋）$22\n2️⃣ 梅菜扣肉 $18/份\n3️⃣ 红烧狮子头 原价$20 特价$16\n4️⃣ 巴斯克蛋糕 6寸$36 8寸$48\n周五晚8点截单，周六列治文自取\n运费$5，满$60免运"
    UIPasteboard.general.string = list
    func allow() {
      sleep(2); picture("asked to paste")
      for all in [safari.menuItems, safari.buttons, safari.staticTexts, safari.otherElements] {
        for name in ["粘贴", "Paste"] {
          let q = all.matching(NSPredicate(format: "label == %@", name))
          for i in 0..<min(q.count, 4) { let e = q.element(boundBy: i); if e.exists && e.isHittable && !page.frame.isEmpty && e.frame.height < 60 && e.elementType != .button { e.tap(); sleep(3); return } }
        }
      }
    }
    open("/tuan/sell", 6); picture("the invite page")
    tap("粘贴", "", wait: 1, exact: true); allow()
    let made = page.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS '的样子'")).firstMatch
    say("the shop it makes", made.exists ? made.label : "none", made.exists)
    picture("the shop it makes")
    tap("就用这", "going on with it", wait: 6)
    // in a shop: a new group buy from the same list
    open("/tuan/my/new/ios-shop", 8); picture("a new group buy")
    if find("看看这") == nil && find("加上这") == nil { tap("群里有现成的接龙", "the sheet", wait: 4) }
    if find("加上这") == nil { tap("粘贴", "", wait: 1, exact: true); allow() }
    if find("看看这") != nil { tap("看看这", "looked over", wait: 3) }
    picture("the goods read out of it")
    if tap("一次选好照片", "the phone's album", wait: 5) {
      for name in ["照片图库", "Photo Library"] { let b = safari.buttons[name].firstMatch; if b.exists { b.tap(); sleep(6); break } }
      picture("the album")
      for dx in [0.17, 0.5, 0.83] { safari.coordinate(withNormalizedOffset: CGVector(dx: dx, dy: 0.42)).tap(); sleep(1) }
      picture("three picked")
      for name in ["添加", "完成", "Add", "Done"] { let b = safari.buttons[name].firstMatch; if b.exists && b.isHittable { b.tap(); sleep(3); break } }
      picture("on their way"); sleep(8); picture("in their rows")
    }
    tap("加上这", "put in", wait: 4)
    tap("下一步", "when and where", wait: 3)
    tap("下一步", "one last look", wait: 3)
  }

  func test2Shop() {
    if safari.state != .runningForeground { safari.activate(); sleep(4) }
    open("/in", 14); picture("today")
    tap("全部确认"); if find("确认全部") != nil { tap("确认全部", "all confirmed", wait: 4) }
    open("/tuan/my/orders", 8); picture("orders")
    if tap("全部确认", "asked again", wait: 2) { tap("确认全部", "all confirmed", wait: 5) }
    // a round of deliveries: a row taken by its handle and put first
    if tap("单要送", "the round", wait: 6) {
      let grips = page.buttons.matching(NSPredicate(format: "label BEGINSWITH '挪动'"))
      say("handles", "\(grips.count)", grips.count >= 4)
      if grips.count >= 3 {
        let from = grips.element(boundBy: grips.count - 1), to = grips.element(boundBy: 0)
        if !from.isHittable { safari.swipeUp(velocity: .slow); sleep(2) }
        let was = from.label
        let a = from.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)), b = to.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1))
        a.press(forDuration: 0.1, thenDragTo: b, withVelocity: .slow, thenHoldForDuration: 0.6); sleep(2)
        picture("dragged")
        let who = was.replacingOccurrences(of: "挪动", with: "").components(separatedBy: "，").first ?? ""
        let now = page.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "挪动\(who)")).firstMatch.label
        say("dragged to the top", "\(was) → \(now)", now.hasSuffix("第 1 家"))
      }
      tap("出发，送", "on the road", wait: 5)
      down("on the road, further down")
      tap("送到了", "the first door", wait: 5)
      tap("没人在", "nobody in", wait: 3)
      if find("最后再来一次") != nil { tap("最后再来一次", "last", wait: 3) }
      tap("结束这趟", "ending it", wait: 3)
      if tap("结束这趟", "over", wait: 4) {}
    }
    // a new good, with a picture from the phone
    open("/tuan/my/goods", 8); picture("goods")
    tap("改商品和库存", "the store", wait: 5)
    tap("加商品", "a new good", wait: 4)
    type("Milk bread", "名称", "good's name")
    type("12.5", "多少钱", "price")
    done(); picture("priced")
    if tap("添加照片", "where from", wait: 3) {
      for name in ["照片图库", "Photo Library"] { let b = safari.buttons[name].firstMatch; if b.exists { b.tap(); sleep(6); break } }
      picture("the phone's pictures")
      safari.coordinate(withNormalizedOffset: CGVector(dx: 0.17, dy: 0.42)).tap(); sleep(4)
      picture("one chosen")
      for name in ["添加", "完成", "Add", "Done"] { let b = safari.buttons[name].firstMatch; if b.exists && b.isHittable { b.tap(); sleep(6); break } }
      picture("the picture in")
    }
    tap("确定", "the good made", wait: 4)
    picture("before saving"); tap("保存", "saved", wait: 5)
    // the shop's page dressed, words typed at the foot of a long form
    open("/tuan/my/s/ios-shop", 9); picture("dressing the shop")
    down("dressing, further down"); down("dressing, further still")
    open("/tuan/my/shop", 7); picture("the shop's place")
    tap("店铺海报", "the poster", wait: 6)
    tap("关闭")
    tap("发小红书", "for xhs", wait: 5)
  }
}
