import XCTest

/// (experiment, never for main) A finger presses the field in a sheet and pastes, on our ticket with one thing changed
/// at a time, and on plain pages: when does the sheet go blank, and does what's pasted arrive?
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let ticket = ProcessInfo.processInfo.environment["PAGE"] ?? "http://127.0.0.1:8890/when/"
  var page: XCUIElement { safari.webViews.firstMatch }
  var keys: XCUIElement { safari.keyboards.firstMatch }

  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ x: String, _ what: String, _ found: String) { print("FINGER | \(x) | \(what) | \(found) |") }

  func testPress() throws {
    continueAfterFailure = true
    safari.launch()
    var first = true
    for x in ["0", "A", "B", "C", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "D"] {
      let plain = x.first!.isLetter
      safari.open(URL(string: plain ? "http://127.0.0.1:8890/plain/\(x)" : "\(ticket)?x=\(x)")!)
      let add = page.buttons["加上地点"]
      guard add.waitForExistence(timeout: first ? 180 : 60) else { say(x, "the page", "never came"); picture("\(x) stuck"); continue }
      sleep(first ? 15 : 3)
      if first { for _ in 1...2 { safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.08)).tap(); sleep(2) } }
      add.tap()
      let field = page.textFields.firstMatch
      guard field.waitForExistence(timeout: 20) else { say(x, "the sheet", "never came"); picture("\(x) no sheet"); continue }
      _ = keys.waitForExistence(timeout: first ? 150 : 20)
      sleep(first ? 5 : 2)
      first = false
      picture("\(x) 1 open")
      let paste = safari.descendants(matching: .any).matching(NSPredicate(format: "label IN {'粘贴', 'Paste'}")).firstMatch
      if x == "D" {
        page.buttons["从剪贴板粘贴"].tap()
        sleep(2)
        picture("\(x) 2 asked")
        let there = paste.waitForExistence(timeout: 6)
        if there { paste.tap(); sleep(3) }
        picture("\(x) 3 read")
        say(x, "a button that reads the clipboard: asked first \(there)", page.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'got' OR label BEGINSWITH 'refused'")).firstMatch.label.replacingOccurrences(of: "\n", with: " / "))
        continue
      }
      field.press(forDuration: 1.2)
      sleep(2)
      picture("\(x) 2 pressed")
      let menu = paste.waitForExistence(timeout: 8)
      if menu { paste.tap(); sleep(3) }
      picture("\(x) 3 pasted")
      say(x, "the menu \(menu), then in the field", (field.value as? String ?? "–").replacingOccurrences(of: "\n", with: " / "))
    }
  }
}
