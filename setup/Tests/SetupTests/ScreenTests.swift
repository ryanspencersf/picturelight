import AppKit
import SetupUI
import WebKit
import XCTest
@testable import PretendTV
@testable import SetupKit

/// The real pages in the real window, worked by pressing their own buttons. Pictures of each go to .build/shots.
final class ScreenTests: XCTestCase {
    static let shots = FlowTests.setup.appendingPathComponent(".build/shots")
    var tv: PretendTV!, vault: Vault!, flow: Flow!, w: SetupWindow!, n = 0

    override func setUpWithError() throws {
        NSApplication.shared.setActivationPolicy(.accessory); try? FileManager.default.createDirectory(at: Self.shots, withIntermediateDirectories: true)
        tv = try PretendTV(shell: FlowTests.shell, quick: true); vault = Vault(folder: FileManager.default.temporaryDirectory.appendingPathComponent("setup screens \(UUID().uuidString)"))
        flow = Flow(net: Net(tv.ports), vault: vault, packages: FlowTests.packages); w = SetupWindow(flow: flow, screens: FlowTests.setup.appendingPathComponent("screens"))
        flow.open = { _ in }; flow.quit = {}
        w.page.window.setFrameOrigin(NSPoint(x: -4000, y: 0)); w.page.window.orderFront(nil); w.page.web.appearance = NSAppearance(named: .aqua)
        // A window nobody can see does not animate, and a picture would catch everything half faded in.
        w.page.web.configuration.userContentController.addUserScript(WKUserScript(source: "var s=document.createElement('style');s.textContent='*,*::before{animation:none!important;transition:none!important}';document.head.appendChild(s)", injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }
    override func tearDown() { flow.act("quit"); tv.stop(); vault.forget(); w.page.window.close() }

    func js(_ s: String) -> Any? { var r: Any?, done = false; w.page.web.evaluateJavaScript(s) { v, e in r = v; if let e = e { XCTFail("\(e) in \(s)") }; done = true }; while !done { RunLoop.main.run(until: Date().addingTimeInterval(0.01)) }; return r }
    func rest(_ s: Double) { RunLoop.main.run(until: Date().addingTimeInterval(s)) }
    func title(_ t: String, file: StaticString = #filePath, line: UInt = #line) {
        let end = Date().addingTimeInterval(20); var now = ""
        while Date() < end { now = js("(document.querySelector('h1')||{}).textContent") as? String ?? ""; if now.contains(t) { return }; rest(0.05) }
        XCTFail("waited for “\(t)”, saw “\(now)”", file: file, line: line)
    }
    func press(_ label: String, file: StaticString = #filePath, line: UInt = #line) {
        let ok = js("(function(){var b=[].filter.call(document.querySelectorAll('#words button'),function(b){return b.textContent.indexOf(\(quote(label)))>=0})[0];if(b)b.click();return !!b})()") as? Bool
        XCTAssertEqual(ok, true, "no button “\(label)”", file: file, line: line); rest(0.1)
    }
    func type(_ s: String) { _ = js("document.querySelector('input').value=\(quote(s))") }
    func quote(_ s: String) -> String { String(String(decoding: try! JSONEncoder().encode([s]), as: UTF8.self).dropFirst().dropLast()) }
    func picture(_ name: String) {
        rest(1.1); n += 1; var done = false; let c = WKSnapshotConfiguration(); c.afterScreenUpdates = true
        w.page.web.takeSnapshot(with: c) { i, _ in
            if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .jpeg, properties: [.compressionFactor: 0.8])?.write(to: Self.shots.appendingPathComponent(String(format: "%02d-%@.jpg", self.n, name))) }; done = true
        }
        while !done { rest(0.02) }
        XCTAssertEqual(js("document.documentElement.scrollWidth<=innerWidth&&document.getElementById('words').scrollWidth<=document.getElementById('words').clientWidth") as? Bool, true, "\(name) is too wide")
    }

    func testClickedThrough() throws {
        title("Paintings on your LG TV"); picture("welcome"); press("Credits"); title("Credits"); picture("credits"); press("Back")
        press("Start"); title("Looking for"); picture("looking"); title("Is this your TV?"); picture("found")
        press("OLED65G1PUA"); title("First, a free LG account"); picture("account"); press("I have an account"); title("Add LG"); picture("app"); press("I see it"); title("Turn on Developer Mode"); picture("mode")
        tv.pressAndWait("get-devmode"); tv.pressAndWait("sign-in"); tv.pressAndWait("mode"); press("The TV has restarted"); title("Type the passphrase"); picture("passphrase")
        tv.pressAndWait("open-devmode"); tv.pressAndWait("key-server"); type("zzzzz9"); press("Connect"); title("did not fit"); XCTAssertEqual(js("document.querySelector('input').value") as? String, ""); picture("wrong-passphrase")
        type(tv.now.passphrase); press("Connect"); title("Here is your TV"); XCTAssertEqual(js("document.querySelector('dl').textContent.indexOf('webOS 6')>0") as? Bool, true); picture("check")
        press("Put Picturelight"); title("Putting Picturelight"); picture("installing"); title("Answer two questions"); picture("pair")
        tv.pressAndWait("ok"); tv.pressAndWait("allow"); title("Now press Home"); picture("press"); press("LG’s own Home"); title("LG’s Home opened instead"); picture("lg-instead"); press("Tell someone"); title("Read it, then send it"); picture("report"); press("Go back"); title("LG’s Home opened instead"); press("Start it again"); title("Now press Home"); tv.pressAndWait("home"); title("heard you"); picture("heard")
        press("Yes"); title("One thing to do"); picture("reminder"); press("Remind me"); title("Check your calendar"); press("Continue"); title("Where is your TV?"); picture("town"); type("Springfield, Illinois"); press("Search"); title("Which one is yours?"); picture("town-list")
        press("Illinois"); title("Springfield it is"); picture("town-saved"); press("Continue"); title("is on your TV"); picture("done")
        press("Take it off"); title("Take Picturelight off this TV?"); picture("undo"); press("Take it off"); title("Press Home once more"); picture("undo-press"); press("Yes"); title("LG’s Home is back"); picture("undone")
        press("Start over"); title("Paintings on your LG TV")
    }

    /// Every problem the engine can name has words, fits, and offers a way on.
    func testEveryProblemHasWords() throws {
        title("Paintings on your LG TV")
        let source = try ["Net", "Vault", "Television", "Flow"].map { try String(contentsOf: FlowTests.setup.appendingPathComponent("Sources/SetupKit/\($0).swift")) }.joined()
        var codes = Set<String>(); let rx = try NSRegularExpression(pattern: #"(?:Trouble\((?:[^"()]*\? )?|problem = (?:[^"\n]*\? )?|return (?:[^"\n]*\? )?|: )"([a-z]+(?:-[a-z]+)+|asleep|dropped|unknown)""#)
        for m in rx.matches(in: source, range: NSRange(source.startIndex..., in: source)) { codes.insert(String(source[Range(m.range(at: 1), in: source)!])) }
        codes.subtract(["clean-your-tv", "made-on", "same-version", "sending-helper", "waiting-mode"])
        let have = Set(js("Object.keys(TROUBLES)") as! [String]); XCTAssertGreaterThan(codes.count, 20)
        XCTAssertEqual(codes.subtracting(have).subtracting(["cancelled"]), [], "no words for these")
        let at = ["bad-address": "address", "key-server-off": "passphrase", "wrong-passphrase": "passphrase", "passphrase-length": "passphrase", "key-damaged": "passphrase", "key-refused": "passphrase", "different-tv": "passphrase", "too-old": "check", "no-space": "check", "none-found": "find", "developer-mode-off": "mode", "town-short": "town", "town-not-found": "town", "town-no-answer": "town", "remove-refused": "undoing", "not-ours": "undoing", "still-there": "undoing", "lg-not-back": "undo-press", "home-not-heard": "press", "home-is-lgs": "press", "home-not-ours": "press", "helper-stopped": "press"]
        for c in have.sorted() {
            var l = Look(); l.screen = at[c] ?? "installing"; l.problem = c; l.needMB = 21; l.facts = Facts(); l.facts!.release = "4.10.2"; l.facts!.freeKB = 9000; l.tv = .init(address: "192.168.1.20", name: "LG TV", model: "OLED55B8PUA")
            w.page.show(l); rest(0.05); XCTAssertEqual(js("!!document.querySelector('.key')") as? Bool, true, c)
            XCTAssertEqual(js("/undefined|null|NaN/.test(document.getElementById('words').textContent)") as? Bool, false, c); picture("problem-" + c)
        }
    }
    /// The practice app's second window: the pretend TV, worked with its own buttons.
    func testThePretendTVsWindow() throws {
        let set = PageWindow(title: "TV", page: FlowTests.setup.appendingPathComponent("screens/tv.html"), size: NSSize(width: 520, height: 740), least: NSSize(width: 420, height: 560)); defer { set.window.close() }
        set.web.appearance = NSAppearance(named: .aqua); tv.changed = { [weak set] in set?.show($0) }; set.pressed = { a, _ in self.tv.press(a) }; set.show(tv.now); set.window.setFrameOrigin(NSPoint(x: -4000, y: 0)); set.window.orderFront(nil); rest(1)
        for a in ["get-devmode", "sign-in", "mode", "wait", "open-devmode", "key-server", "trouble:no-space"] { if a != "wait" { set.web.evaluateJavaScript("document.querySelector('[data-a=\"\(a)\"]').click()") }; rest(0.8) }
        XCTAssertTrue(tv.now.keyServer && tv.now.mode && tv.now.troubles == ["no-space"])
        var done = false; set.web.evaluateJavaScript("var s=document.createElement('style');s.textContent='*{transition:none!important}';document.head.appendChild(s)"); rest(0.5)
        set.web.takeSnapshot(with: nil) { i, _ in if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .jpeg, properties: [:])?.write(to: Self.shots.appendingPathComponent("00-pretend.jpg")) }; done = true }
        while !done { rest(0.02) }
    }
    func testOtherStates() throws {
        title("Paintings on your LG TV"); var l = Look(); l.tv = .init(address: "192.168.1.20", name: "Living Room", model: "OLED65C5PUA"); l.known = true; w.page.show(l); title("Welcome back"); picture("state-known")
        for n in [2, 3] { l.screen = "press"; l.problem = "home-is-lgs"; l.tries = n; w.page.show(l); picture("state-home-try-\(n)") }; l.problem = nil; l.screen = "check"; l.standing = "older"; l.facts = Facts(); l.facts!.model = "OLED77GXPUA"; l.facts!.release = "5.4.0"; l.facts!.freeKB = 300_000; w.page.show(l); title("Here is your TV"); picture("state-gx"); l.needMB = 21; l.standing = "untested"; l.facts = Facts(); l.facts!.model = "OLED65C5PUA"; l.facts!.release = "10.3.2"; l.facts!.freeKB = 300_000; l.facts!.helper = "other"; l.facts!.others = ["com.gathin.tvhome"]; w.page.show(l); title("Here is your TV"); picture("state-untested")
        for s in ["declined", "closed", "unavailable"] { l.screen = "pair"; l.pairing = s; w.page.show(l); picture("state-pair-" + s) }
        l.screen = "undo-release"; w.page.show(l); picture("state-undo-release"); l.screen = "address"; w.page.show(l); picture("state-address")
        l.screen = "installing"; l.busy = true; l.progress = 0.8; l.doing = "sending-helper"; w.page.show(l); picture("state-installing-80")
        l.screen = "find"; l.busy = false; l.found = [Found(address: "192.168.1.2", name: "<img src=x onerror=alert(1)>", model: nil), Found(address: "192.168.1.20", name: "Living Room", model: "OLED65C5PUA")]; w.page.show(l); title("Which one"); XCTAssertEqual(js("document.querySelectorAll('#words img').length") as? Int, 0); picture("state-two")
        w.page.web.appearance = NSAppearance(named: .darkAqua); l = Look(); w.page.show(l); picture("dark-welcome"); l.screen = "passphrase"; w.page.show(l); picture("dark-passphrase")
        w.page.web.appearance = NSAppearance(named: .aqua); w.page.window.setContentSize(NSSize(width: 940, height: 640)); for s in ["account", "passphrase", "reminder", "pair", "town"] { l = Look(); l.screen = s; w.page.show(l); picture("small-" + s) }
    }
}
