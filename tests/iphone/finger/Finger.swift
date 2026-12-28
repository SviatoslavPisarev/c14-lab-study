import XCTest

/// Does what run.mjs asks: it waits for /tmp/finger/1.ask, 2.ask and so on, and answers with 1.done, 2.done.
/// The simulator shares the Mac's files, so no network is needed.
final class Finger: XCTestCase {
  let dir = URL(fileURLWithPath: "/tmp/finger"), screen = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  func testRun() throws {
    continueAfterFailure = true
    let end = Date().addingTimeInterval(20 * 60)
    var n = 1
    while Date() < end {
      guard let data = try? Data(contentsOf: dir.appendingPathComponent("\(n).ask")), let ask = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { Thread.sleep(forTimeInterval: 0.05); continue }
      let answer = act(ask), part = dir.appendingPathComponent("\(n).part")
      try JSONSerialization.data(withJSONObject: ["value": answer]).write(to: part)
      try FileManager.default.moveItem(at: part, to: dir.appendingPathComponent("\(n).done"))
      if ask["do"] as? String == "quit" { return }
      n += 1
    }
  }

  func point(_ xy: Any?) -> XCUICoordinate {
    let p = xy as? [Double] ?? [0, 0]
    return screen.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: p[0], dy: p[1]))
  }

  func act(_ ask: [String: Any]) -> Any {
    let app = XCUIApplication(bundleIdentifier: ask["app"] as? String ?? "com.apple.springboard")
    switch ask["do"] as? String {
    case "tap": point(ask["at"]).tap()
    case "hold": point(ask["at"]).press(forDuration: ask["for"] as? Double ?? 1.2)
    case "swipe": point(ask["from"]).press(forDuration: 0.05, thenDragTo: point(ask["to"]), withVelocity: .fast, thenHoldForDuration: 0)
    case "home": XCUIDevice.shared.press(.home)
    case "turn": XCUIDevice.shared.orientation = ask["to"] as? String == "wide" ? .landscapeLeft : .portrait
    case "size": return [screen.frame.width, screen.frame.height]
    case "tree": return app.debugDescription
    case "shot":
      do { try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: ask["file"] as! String)) } catch { return "\(error)" }
    case "press": // the first button, menu item or icon with one of these names, not the same words in a page's text
      let names = ask["names"] as? [String] ?? [], until = Date().addingTimeInterval(ask["wait"] as? Double ?? 5)
      let kinds = [XCUIElement.ElementType.button, .cell, .icon, .menuItem].map { NSNumber(value: $0.rawValue) }
      let named = app.descendants(matching: .any).matching(NSPredicate(format: "elementType IN %@ AND (label IN %@ OR identifier IN %@)", kinds, names, names))
      repeat {
        for i in 0..<min(named.count, 6) where named.element(boundBy: i).isHittable && named.element(boundBy: i).isEnabled { named.element(boundBy: i).tap(); return true }
        Thread.sleep(forTimeInterval: 0.3)
      } while Date() < until
      return false
    default: break
    }
    return true
  }
}
