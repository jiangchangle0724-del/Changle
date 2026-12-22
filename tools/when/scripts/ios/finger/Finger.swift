import XCTest

/// A friend with a finger: opens the gathering they were sent, says when they're free, and who they are on the
/// phone's own keyboard. What a script inside the page (drive.js) can't show: where things are once the keys are
/// up, and whether a finger reaches them. `PAGE` is the gathering's address (run.sh makes one).
final class Finger: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  var page: XCUIElement { safari.webViews.firstMatch }
  var keys: XCUIElement { safari.keyboards.firstMatch }

  func picture(_ name: String) {
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }

  /// Where something is, whether a finger reaches it, and where the keys begin.
  func look(_ when: String, _ things: [(String, XCUIElement)]) {
    let top = keys.exists ? "\(Int(keys.frame.minY))" : "none"
    for (name, thing) in things {
      let at = thing.exists ? "\(Int(thing.frame.minY))–\(Int(thing.frame.maxY))" : "–"
      print("FINGER | \(when) | \(name) | \(at) | \(thing.exists && thing.isHittable ? "yes" : "NO") | \(top) |")
    }
    picture(when)
  }

  func testFriend() throws {
    continueAfterFailure = true
    let address = try XCTUnwrap(URL(string: ProcessInfo.processInfo.environment["PAGE"] ?? ""))
    safari.launch()
    safari.open(address)
    let evenings = page.buttons["晚上都行"]
    XCTAssert(evenings.waitForExistence(timeout: 90))
    sleep(3)

    // a sentence, on the keyboard, in the middle of the page's other things
    page.buttons["说一句"].firstMatch.tap()
    let sentence = page.textViews.firstMatch
    XCTAssert(sentence.waitForExistence(timeout: 10))
    sleep(3)
    look("1 a sentence", [("field", sentence), ("button", page.buttons["就这样填"])])
    if !keys.exists { sentence.tap(); sleep(3) }
    sentence.typeText("周末都行")
    sleep(2)
    look("2 a sentence, typed", [("field", sentence), ("button", page.buttons["就这样填"])])
    page.buttons["就这样填"].tap()
    sleep(3)
    picture("3 filled in")

    // who they are
    let done = page.buttons["填好了"]
    XCTAssert(done.waitForExistence(timeout: 10))
    done.tap()
    let name = page.textFields.firstMatch
    XCTAssert(name.waitForExistence(timeout: 10))
    sleep(3)
    let sit = page.buttons["入座"]
    look("4 who are you, as it opens", [("field", name), ("button", sit)])
    if !keys.exists {
      name.tap()
      sleep(3)
      look("5 who are you, the field tapped", [("field", name), ("button", sit)])
    }
    name.typeText("小北")
    sleep(2)
    look("6 who are you, typed", [("field", name), ("button", sit)])

    // the phone on its side, and back
    XCUIDevice.shared.orientation = .landscapeLeft
    sleep(4)
    look("7 on its side", [("field", name), ("button", sit)])
    XCUIDevice.shared.orientation = .portrait
    sleep(4)
    look("8 upright again", [("field", name), ("button", sit)])

    sit.tap()
    sleep(5)
    picture("9 at the table")
    XCTAssert(!name.exists, "sat down")
  }
}
