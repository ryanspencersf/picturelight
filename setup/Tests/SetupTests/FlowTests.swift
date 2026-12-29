import XCTest
@testable import SetupKit
@testable import PretendTV

/// The whole way through, and every way it can go wrong, with the real engine against the pretend TV.
final class FlowTests: XCTestCase {
    static let setup = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    static let shell = Bundle(for: FlowTests.self).bundleURL.deletingLastPathComponent().appendingPathComponent("PretendShell")
    static let packages = setup.appendingPathComponent(".build/packages")
    var tv: PretendTV!, vault: Vault!, flow: Flow!, opened: [URL] = [], filed: (name: String, text: String)?

    override func setUpWithError() throws {
        XCTAssertTrue(FileManager.default.fileExists(atPath: Self.packages.appendingPathComponent("manifest.json").path), "run packages/build.py first")
    }
    override func tearDown() { flow?.act("quit"); tv?.stop(); vault?.forget(); tv = nil }

    func open(ready: Bool = true) throws {
        tv = try PretendTV(shell: Self.shell, ready: ready, quick: true)
        vault = Vault(folder: FileManager.default.temporaryDirectory.appendingPathComponent("setup test \(UUID().uuidString)"))
        fresh()
    }
    /// The app closed and opened again.
    func fresh() {
        flow = Flow(net: Net(tv.ports), vault: vault, packages: Self.packages)
        flow.open = { [weak self] in self?.opened.append($0) }; flow.save = { [weak self] n, t, done in self?.filed = (n, t); done() }
    }
    func rest(_ s: Double) { RunLoop.main.run(until: Date().addingTimeInterval(s)) }
    @discardableResult
    func until(_ what: String, _ seconds: Double = 25, file: StaticString = #filePath, line: UInt = #line, _ ok: () -> Bool) -> Bool {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end { if ok() { return true }; RunLoop.main.run(until: Date().addingTimeInterval(0.02)) }
        XCTFail("waited for \(what); at \(flow.look.screen), busy \(flow.look.busy), problem \(flow.look.problem ?? "none") \(flow.look.detail ?? "")", file: file, line: line); return false
    }
    func screen(_ s: String, file: StaticString = #filePath, line: UInt = #line) { until(s, file: file, line: line) { flow.look.screen == s && (!flow.look.busy) && flow.look.problem == nil } }
    func problem(_ p: String, file: StaticString = #filePath, line: UInt = #line) { until("problem \(p)", file: file, line: line) { flow.look.problem == p && !flow.look.busy } }

    func toCheck() { flow.act("start"); until("the TV") { flow.look.searched && !flow.look.found.isEmpty && !flow.look.busy }; flow.act("choose", flow.look.found[0].address); screen("passphrase"); flow.act("passphrase", tv.now.passphrase) }
    func toPress() { toCheck(); screen("check"); flow.act("install"); pairUp(); screen("press") }
    func pairUp() { until("the question") { flow.look.screen == "pair" && flow.look.pairing == "ready" }; tv.pressAndWait("ok"); tv.pressAndWait("allow") }

    /// Asks for the report and reads it, as the person would.
    func report(file: StaticString = #filePath, line: UInt = #line) -> String { flow.act("report"); until("the report", file: file, line: line) { flow.look.report != nil && !flow.look.busy }; return flow.look.report ?? "" }

    func testTheWholeWayAndBack() throws { try wholeWay(model: "OLED65G1PUA", webOS: "6", standing: "made-on") }
    /// The first TV outside this house: a 2020 GX, with older SSH, no sha256sum, and a restart on the way.
    func testTheWholeWayOnA2020GX() throws { try wholeWay(model: "OLED77GXPUA", webOS: "5", standing: "older", trouble: "gx") }

    func wholeWay(model: String, webOS: String, standing: String, trouble: String? = nil) throws {
        try open(ready: false); if let t = trouble { tv.pressAndWait("trouble:" + t) }
        flow.act("start"); until("the TV") { flow.look.found.count == 1 && !flow.look.busy }
        XCTAssertEqual(flow.look.found[0].model, model)
        flow.act("choose", "127.0.0.1"); screen("account")
        flow.act("go", "app"); screen("app"); tv.pressAndWait("get-devmode"); tv.pressAndWait("sign-in")
        flow.act("go", "mode"); tv.pressAndWait("mode"); flow.act("mode-on"); screen("passphrase")
        tv.pressAndWait("open-devmode"); tv.pressAndWait("key-server")
        flow.act("passphrase", tv.now.passphrase); screen("check")
        XCTAssertEqual(flow.look.standing, standing); XCTAssertEqual(flow.look.facts?.webOS, webOS); XCTAssertEqual(flow.look.facts?.freeKB, 412_000); XCTAssertEqual(flow.look.facts?.home, "none")
        XCTAssertFalse(tv.now.hasHome, "nothing changes before the person says so")
        flow.act("install"); pairUp(); screen("press")
        XCTAssertTrue(tv.now.helper && tv.now.hasHome && tv.now.hasHelper)
        XCTAssertFalse(flow.look.heard); tv.pressAndWait("live"); tv.pressAndWait("home"); until("Home") { flow.look.heard }
        XCTAssertEqual(tv.now.screen, "gallery")
        flow.act("home-yes"); screen("reminder"); flow.act("remind"); XCTAssertEqual(opened.count, 1)
        let ics = try String(contentsOf: opened[0]); XCTAssertTrue(ics.contains("RRULE:FREQ=WEEKLY;INTERVAL=4"))
        flow.act("done"); screen("done")
        // Another day: closed, opened again, and everything taken off.
        fresh(); XCTAssertTrue(flow.look.known)
        flow.act("undo"); screen("undo"); flow.act("undo-go"); screen("undo-press")
        XCTAssertFalse(tv.now.hasHome || tv.now.hasHelper || tv.now.helper)
        tv.pressAndWait("home"); XCTAssertEqual(tv.now.screen, "lg-home")
        flow.act("lg-back"); screen("undone")
        XCTAssertFalse(FileManager.default.fileExists(atPath: vault.folder.path), "nothing is left on the Mac")
    }

    func testNothingPrivateIsKept() throws {
        try open(); toCheck(); screen("check")
        let fm = FileManager.default, phrase = tv.now.passphrase
        XCTAssertEqual(try fm.attributesOfItem(atPath: vault.folder.path)[.posixPermissions] as? Int, 0o700)
        let files = try fm.contentsOfDirectory(atPath: vault.folder.path); XCTAssertEqual(Set(files), ["tv-key", "known-tv", "tv.json"])
        for f in files {
            let p = vault.folder.appendingPathComponent(f); XCTAssertEqual(try fm.attributesOfItem(atPath: p.path)[.posixPermissions] as? Int, 0o600, f)
            XCTAssertFalse(String(decoding: try Data(contentsOf: p), as: UTF8.self).contains(phrase), f)
        }
        let r = report(); XCTAssertFalse(r.contains("127.0.0.1")); XCTAssertFalse(r.contains(phrase)); XCTAssertFalse(r.contains("KEY")); XCTAssertTrue(r.contains("OLED65G1PUA"))
        XCTAssertFalse(String(decoding: try JSONEncoder().encode(flow.look), as: UTF8.self).contains(phrase))
    }

    func testWrongPassphrase() throws {
        try open(); flow.act("start"); until("the TV") { !flow.look.found.isEmpty && !flow.look.busy }; flow.act("choose", "127.0.0.1"); screen("passphrase")
        flow.act("passphrase", "abc"); XCTAssertEqual(flow.look.problem, "passphrase-length")
        flow.act("passphrase", "zzzzz1"); problem("wrong-passphrase"); XCTAssertFalse(vault.hasKey)
        flow.act("passphrase", tv.now.passphrase); screen("check")
    }
    func testKeyServerOff() throws {
        try open(); tv.pressAndWait("key-server"); toCheck(); problem("key-server-off")
        tv.pressAndWait("key-server"); flow.act("passphrase", tv.now.passphrase); screen("check")
    }
    func testAsleepWhenChosen() throws {
        try open(); flow.act("start"); until("the TV") { !flow.look.found.isEmpty && !flow.look.busy }
        tv.pressAndWait("power"); flow.act("choose", "127.0.0.1")
        problem("asleep"); tv.pressAndWait("power"); rest(0.5); flow.act("again"); screen("passphrase")
    }
    func testNoTVAnswersThenByHand() throws {
        try open(); tv.pressAndWait("trouble:silent-search"); flow.act("start"); problem("none-found")
        flow.act("go", "address"); flow.act("address", "8.8.8.8"); XCTAssertEqual(flow.look.problem, "bad-address")
        flow.act("address", "-oProxyCommand=x"); XCTAssertEqual(flow.look.problem, "bad-address")
        flow.act("address", " 127.0.0.1 "); screen("passphrase")
    }
    func testMacForbidsTheNetwork() throws {
        try open(); tv.pressAndWait("trouble:blocked"); flow.act("start"); problem("local-network-blocked")
        tv.pressAndWait("trouble:blocked"); flow.act("again"); until("the TV") { !flow.look.found.isEmpty }
    }
    func testDeveloperModeStaysOff() throws {
        try open(ready: false); flow.act("start"); until("the TV") { !flow.look.found.isEmpty && !flow.look.busy }; flow.act("choose", "127.0.0.1"); screen("account")
        flow.act("go", "mode"); flow.act("mode-on"); problem("developer-mode-off"); XCTAssertEqual(flow.look.screen, "mode")
    }
    func testNoSpaceChangesNothing() throws {
        try open(); tv.pressAndWait("trouble:no-space"); toCheck(); problem("no-space"); flow.act("install")
        XCTAssertEqual(flow.look.screen, "check"); XCTAssertFalse(tv.now.hasHome)
        tv.pressAndWait("trouble:no-space"); flow.act("again"); screen("check")
    }
    func testTooOldChangesNothing() throws {
        try open(); tv.pressAndWait("trouble:old-tv"); toCheck(); problem("too-old"); flow.act("install"); XCTAssertEqual(flow.look.screen, "check"); XCTAssertFalse(tv.now.hasHome)
    }
    func testUntestedModelIsSaidSo() throws {
        try open(); tv.pressAndWait("trouble:new-tv"); toCheck(); screen("check"); XCTAssertEqual(flow.look.standing, "untested"); XCTAssertEqual(flow.look.facts?.webOS, "25")
    }
    func testSomeoneElsesHelperIsNamed() throws {
        try open(); tv.pressAndWait("trouble:other-helper"); toCheck(); screen("check")
        XCTAssertEqual(flow.look.facts?.home, "none"); XCTAssertEqual(flow.look.facts?.helper, "other"); XCTAssertEqual(flow.look.facts?.others, ["com.gathin.tvhome"])
    }
    func testConnectionDropsHalfWay() throws {
        try open(); toCheck(); screen("check"); tv.pressAndWait("trouble:drop"); flow.act("install")
        problem("dropped"); XCTAssertEqual(flow.look.screen, "installing")
        XCTAssertTrue(tv.now.hasHome); XCTAssertFalse(tv.now.hasHelper); tv.pressAndWait("home"); XCTAssertEqual(tv.now.screen, "lg-home", "LG's Home still has the button")
        rest(1); flow.act("again"); pairUp(); screen("press")
    }
    func testDropsWhileWaitingForHome() throws {
        try open(); toPress(); tv.pressAndWait("trouble:cut"); problem("dropped"); rest(1); flow.act("again"); screen("press"); tv.pressAndWait("home"); until("Home") { flow.look.heard }
    }
    func testHomePressedDuringInstall() throws {
        try open(); tv.pressAndWait("trouble:home-pressed-once"); toCheck(); screen("check"); flow.act("install"); pairUp(); screen("press")
    }
    func testHomeKeepsBeingPressed() throws {
        try open(); tv.pressAndWait("trouble:home-pressed"); toCheck(); screen("check"); flow.act("install"); problem("home-in-use")
        tv.pressAndWait("trouble:home-pressed"); flow.act("again"); pairUp(); screen("press")
    }
    func testTVRefusesThePackage() throws {
        try open(); tv.pressAndWait("trouble:refuse-install"); toCheck(); screen("check"); flow.act("install"); problem("install-refused"); XCTAssertTrue(flow.look.detail!.contains("verified failed"), flow.look.detail!)
    }
    func testExpiredBeforeInstall() throws {
        try open(); toCheck(); screen("check"); tv.pressAndWait("trouble:expired"); flow.act("install"); problem("developer-mode-off")
        XCTAssertEqual(flow.look.screen, "mode")
    }
    func testExpiredWeeksLater() throws {
        try open(); toPress(); flow.act("home-yes"); tv.pressAndWait("trouble:expired"); fresh(); flow.act("start"); problem("developer-mode-off"); XCTAssertEqual(flow.look.screen, "mode")
    }
    func testDeclinedClosedThenAllowed() throws {
        try open(); toCheck(); screen("check"); flow.act("install"); until("the question") { flow.look.pairing == "ready" }
        tv.pressAndWait("ok"); tv.pressAndWait("deny"); until("declined") { flow.look.pairing == "declined" }
        tv.pressAndWait("home"); until("closed") { flow.look.pairing == "closed" }
        flow.act("pair"); pairUp(); screen("press")
    }
    func testWithoutTheQuestion() throws {
        try open(); tv.pressAndWait("trouble:pair-unavailable"); toCheck(); screen("check"); flow.act("install"); until("unavailable") { flow.look.pairing == "unavailable" }
        flow.act("pair-skip"); screen("press"); XCTAssertTrue(tv.now.helper); tv.pressAndWait("home"); until("Home") { flow.look.heard }
    }
    func testHelperDoesNotStart() throws {
        try open(); tv.pressAndWait("trouble:helper-wont-start"); toCheck(); screen("check"); flow.act("install"); pairUp(); problem("helper-not-started")
        tv.pressAndWait("trouble:helper-wont-start"); flow.act("again"); screen("press")
    }
    func testHomeOpensLGsInstead() throws {
        try open(); toPress(); flow.act("home-no", "nothing"); XCTAssertEqual(flow.look.problem, "home-not-heard"); XCTAssertEqual(flow.look.tries, 1)
        flow.act("again"); screen("press"); XCTAssertTrue(tv.now.helper); flow.act("home-no", "lg"); XCTAssertEqual(flow.look.problem, "home-is-lgs"); XCTAssertEqual(flow.look.tries, 2); flow.act("again"); screen("press")
        tv.pressAndWait("trouble:home-fails"); tv.pressAndWait("home"); until("Home") { flow.look.heard }; flow.act("home-no"); XCTAssertEqual(flow.look.problem, "home-not-ours")
    }
    func testUpdateAsksNothingAgain() throws {
        try open(); toPress(); flow.act("home-yes"); fresh(); flow.act("start"); screen("check"); XCTAssertEqual(flow.look.facts?.home, "ours"); XCTAssertEqual(flow.look.facts?.helper, "ours")
        flow.act("install"); screen("press")
    }
    func testRestartThenStartAgain() throws {
        // The helper dies in a restart without a last word, and does not come back by itself.
        try open(); toPress(); tv.pressAndWait("trouble:helper-lost"); tv.pressAndWait("restart"); problem("dropped"); XCTAssertFalse(tv.now.helper); rest(1.5)
        flow.act("again"); screen("press"); XCTAssertTrue(tv.now.helper); tv.pressAndWait("home"); until("Home") { flow.look.heard }
    }
    func testUndoAfterARestart() throws {
        try open(); toPress(); tv.pressAndWait("trouble:helper-lost"); tv.pressAndWait("restart"); rest(2); fresh(); flow.act("undo"); screen("undo"); flow.act("undo-go"); screen("undo-press"); XCTAssertFalse(tv.now.hasHelper || tv.now.hasHome)
    }
    func testReportTellsEnoughAndNoMore() throws {
        try open(); tv.pressAndWait("trouble:gx"); toPress(); tv.pressAndWait("live"); tv.pressAndWait("home"); until("Home") { flow.look.heard }; flow.act("home-no", "other")
        // Whatever ends up in the helper's log, only what is on the list may leave it.
        let log = tv.root.appendingPathComponent("media/developer/apps/usr/palm/applications/com.local.nativehome/state/controller.log")
        let h = try FileHandle(forWritingTo: log); h.seekToEndOfFile(); let now = Int(Date().timeIntervalSince1970 * 1000)
        let planted = [#"{"event":"foreground","id":"netflix","time":\#(now)}"#, #"{"event":"screen-watch-error","reason":"192.168.103.7 Someones-TV","time":\#(now)}"#, #"{"event":"mystery","serial":"104MASDFG1234","time":\#(now)}"#, ""]
        h.write(Data(planted.joined(separator: "\n").utf8)); try h.close()
        let r = report(); for x in ["OLED77GXPUA", "5.4.0", "built from", "problem: home-not-ours", "worker, HOME", "some other app", "more of other kinds"] { XCTAssertTrue(r.contains(x), x) }
        for x in ["netflix", "192.168", "Someones", "104MASDFG1234", "mystery", tv.now.passphrase, "127.0.0.1", NSUserName(), "PRIVATE"] { XCTAssertFalse(r.contains(x), x) }
        try r.write(to: Self.setup.appendingPathComponent(".build/report.txt"), atomically: true, encoding: .utf8)
        flow.act("report-save"); XCTAssertEqual(filed?.text, r); XCTAssertTrue(flow.look.saved)
        flow.act("report-close"); XCTAssertEqual(flow.look.problem, "home-not-ours"); flow.act("again"); screen("press")
    }
    func testReportWithTheTVAsleep() throws { try open(); toCheck(); screen("check"); tv.pressAndWait("power"); let r = report(); XCTAssertTrue(r.contains("could not be reached")); XCTAssertTrue(r.contains("OLED65G1PUA")) }
    func testKeyNoLongerFits() throws {
        try open(); toCheck(); screen("check")
        try "nobody".write(to: tv.root.appendingPathComponent("ssh/allowed"), atomically: true, encoding: .utf8); fresh(); flow.act("start"); problem("key-refused"); XCTAssertEqual(flow.look.screen, "passphrase")
    }
    func testAnotherTVAtTheAddress() throws {
        try open(); toCheck(); screen("check"); tv.pressAndWait("trouble:new-identity"); rest(0.5); fresh(); flow.act("start"); problem("different-tv")
        flow.act("passphrase", tv.now.passphrase); screen("check")
    }
    func testUndoWhenTheHelperWillNotLetGo() throws {
        try open(); toPress(); tv.pressAndWait("trouble:helper-wont-stop"); flow.act("home-yes"); fresh(); flow.act("undo"); screen("undo"); flow.act("undo-go"); screen("undo-release")
        XCTAssertTrue(tv.now.hasHelper, "nothing is removed while it holds the remote"); tv.pressAndWait("home3"); XCTAssertEqual(tv.now.screen, "lg-home"); flow.act("released"); screen("undo-press"); XCTAssertFalse(tv.now.hasHome)
    }
    func testUndoRefused() throws {
        try open(); toPress(); tv.pressAndWait("trouble:refuse-remove"); fresh(); flow.act("undo"); screen("undo"); flow.act("undo-go"); problem("remove-refused")
        tv.pressAndWait("trouble:refuse-remove"); flow.act("again"); screen("undo-press"); flow.act("lg-not-back"); XCTAssertEqual(flow.look.problem, "lg-not-back"); flow.act("again"); screen("undo-press")
    }
    func testUndoLeavesOtherPeoplesHelperAlone() throws {
        try open(); tv.pressAndWait("trouble:other-helper"); flow.act("undo"); until("the TV") { !flow.look.found.isEmpty && !flow.look.busy }; flow.act("choose", "127.0.0.1"); screen("passphrase")
        flow.act("passphrase", tv.now.passphrase); screen("undo"); flow.act("undo-go"); problem("not-ours"); XCTAssertTrue(FileManager.default.fileExists(atPath: tv.root.appendingPathComponent("media/developer/apps/usr/palm/applications/com.local.nativehome/native.js").path))
    }
    func testUndoFromAnotherMac() throws {
        try open(); toPress(); vault.forget(); fresh(); flow.act("undo"); until("the TV") { !flow.look.found.isEmpty && !flow.look.busy }; flow.act("choose", "127.0.0.1"); screen("passphrase")
        flow.act("passphrase", tv.now.passphrase); screen("undo"); flow.act("undo-go"); screen("undo-press")
    }
    func testTown() throws {
        try open(); flow.act("town"); screen("town"); flow.act("town-search", "a"); XCTAssertEqual(flow.look.problem, "town-short")
        flow.act("town-search", "Nowhere"); problem("town-not-found"); flow.act("town-search", "offline"); problem("town-no-answer")
        flow.act("town-search", "Springfield, illinois"); until("towns") { flow.look.towns.count == 3 && !flow.look.busy }; XCTAssertEqual(flow.look.towns[0].region, "Illinois, United States")
        flow.act("town-pick", "9"); XCTAssertNil(flow.look.town); flow.act("town-pick", "0"); until("the choice") { flow.look.town != nil && !flow.look.busy }
        XCTAssertFalse(flow.look.townSent, "never says the TV has it when it does not")
        XCTAssertEqual(try FileManager.default.attributesOfItem(atPath: vault.folder.appendingPathComponent("town.json").path)[.posixPermissions] as? Int, 0o600)
        let r = report(); XCTAssertFalse(r.contains("Springfield") || r.contains("39.8")); flow.act("report-close")
        fresh(); XCTAssertEqual(flow.look.town?.name, "Springfield"); flow.act("forget"); XCTAssertNil(vault.town)
    }
    func testTownReachesTheTV() throws {
        try open(); toPress(); flow.act("home-yes"); 
        XCTAssertEqual(tv.now.townLaunches, 0)
        for (n, (typed, there)) in [("l'aquila", "L'Aquila 42.35 13.4 Europe/Rome"), ("Coeur d'Alene", "Coeur d'Alene 47.68 -116.78 America/Los_Angeles"), ("São Paulo", "São Paulo -23.55 -46.64 America/Sao_Paulo")].enumerated() {
            flow.act("town"); flow.act("town-search", typed); until("towns") { flow.look.towns.count == 1 && !flow.look.busy }
            flow.act("town-pick", "0"); until("the choice") { flow.look.townSent && !flow.look.busy }; until("the TV to have \(there)") { tv.now.town == there }
            rest(0.6); XCTAssertEqual(tv.now.townLaunches, n + 1, "one launch for each town, and no more")
        }
        tv.pressAndWait("power"); flow.act("town"); flow.act("town-search", "62701"); until("towns") { flow.look.towns.count == 1 && !flow.look.busy }; flow.act("town-pick", "0"); until("the choice") { flow.look.town?.name == "Springfield" && !flow.look.busy }; XCTAssertFalse(flow.look.townSent)
    }
    func testTownIsEasyToSkip() throws { try open(); toPress(); flow.act("home-yes"); flow.act("town"); flow.act("town-search", "Nowhere"); problem("town-not-found"); flow.act("done"); screen("done"); XCTAssertNil(vault.town); rest(0.5); XCTAssertEqual(tv.now.townLaunches, 0) }
    func testDamagedPackageIsNotSent() throws {
        try open(); let copy = tv.root.appendingPathComponent("packages"); try FileManager.default.copyItem(at: Self.packages, to: copy)
        try Data("x".utf8).write(to: copy.appendingPathComponent("picturelight.ipk")); flow = Flow(net: Net(tv.ports), vault: vault, packages: copy)
        toCheck(); screen("check"); flow.act("install"); problem("packages-missing"); XCTAssertFalse(tv.now.hasHome)
    }
}

final class PartsTests: XCTestCase {
    func testOnlyHomeAddresses() {
        let n = Net(Ports())
        for a in ["192.168.1.20", "10.0.0.2", "172.16.4.4", "169.254.1.1"] { XCTAssertTrue(n.isHome(a), a) }
        for a in ["8.8.8.8", "127.0.0.1", "172.32.0.1", "192.168.1.255", "192.168.1.0", "192.168.1", "192.168.1.1.1", "192.168.01.1", "tv.local", "", "-oX=1", "192.168.1.2 ", "１92.168.1.2"] { XCTAssertFalse(n.isHome(a), a) }
    }
    func testNamesFromTheNetworkArePlain() {
        XCTAssertNil(Net.lgName("HTTP/1.1 200 OK\r\nSERVER: Samsung\r\n"))
        XCTAssertEqual(Net.lgName("DLNADeviceName.lge.com: %5bLG%5d%20webOS%20TV%20OLED65G1PUA\r\nSERVER: WebOS")?.1, "OLED65G1PUA")
        XCTAssertFalse(Net.lgName("DLNADeviceName.lge.com: <b>x</b>\u{202e}\r\n")!.0.contains("<"))
    }
    func testTownIsSafeInAShell() throws {
        let q = try Television.quoted(Town(name: "L'Aquila'; reboot; São", region: "x\n", lat: 1, lon: 2, tz: "Europe/Rome", people: 1))
        XCTAssertFalse(q.contains("'")); XCTAssertTrue(q.allSatisfy(\.isASCII)); XCTAssertEqual(try JSONDecoder().decode(Town.self, from: Data(q.utf8)).name, "L'Aquila'; reboot; São")
    }
    func testTownAnswers() {
        XCTAssertEqual(TownSearch.address("São Paulo&x=1+").absoluteString, "https://geocoding-api.open-meteo.com/v1/search?name=S%C3%A3o%20Paulo%26x%3D1%2B&count=5&language=en&format=json")
        let a = TownSearch.read(Data(#"{"results":[{"name":"Springfield","latitude":39.80172,"longitude":-89.64371,"feature_code":"PPLA","country":"United States","admin1":"Illinois","timezone":"America/Chicago","population":116250},{"name":"A Lake","latitude":1,"longitude":1,"feature_code":"LK","timezone":"UTC"},{"name":"Bad","latitude":999,"longitude":1,"feature_code":"PPL","timezone":"UTC"}]}"#.utf8))
        XCTAssertEqual(a, [Town(name: "Springfield", region: "Illinois, United States", lat: 39.8, lon: -89.64, tz: "America/Chicago", people: 116250)])
        XCTAssertEqual(TownSearch.read(Data(#"{"generationtime_ms":0.5}"#.utf8)), []); XCTAssertNil(TownSearch.read(Data("busy".utf8))); XCTAssertNil(TownSearch.read(Data(#"{"error":true}"#.utf8)))
    }
    func testReportIsSearchedOnceMore() {
        let r = Report.clean("at 10.0.0.7, aa:bb:cc:dd:ee:ff, me@example.com, /Users/\("pat")/x, 104MASDFG1234, deadbeef00112233, Pat's TV in Springfield, pattern", hide: ["Pat", "Springfield", "LG"])
        for x in ["10.0.0.7", "aa:bb", "example.com", "/Users/\("pat")", "MASDFG", "deadbeef", "Pat's", "Springfield"] { XCTAssertFalse(r.contains(x), x) }; XCTAssertTrue(r.contains("pattern"))
    }
    func testInstallerReplies() {
        XCTAssertEqual(Television.installFailure(#"{"reason":"FAILED: -102 app is locked"}"#), "home-in-use"); XCTAssertEqual(Television.installFailure("not enough space"), "no-space"); XCTAssertEqual(Television.installFailure("TIMEOUT"), "install-refused")
        XCTAssertFalse(Television.brief(#""errorText":"no route to 192.168.100.2""#).contains("192"))
    }
    func testReadyMeansStillRunning() {
        func e(_ n: String, _ t: Double) -> Television.Event { .init(name: n, time: t, fields: [:]) }
        XCTAssertTrue(Television.ready([e("worker-ready", 5)], since: 4)); XCTAssertFalse(Television.ready([e("worker-ready", 3)], since: 4)); XCTAssertFalse(Television.ready([e("worker-ready", 5), e("controller-exit", 6)], since: 4))
    }
}
