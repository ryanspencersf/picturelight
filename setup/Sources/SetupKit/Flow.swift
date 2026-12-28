import Foundation

/// Everything the screens show. The page draws this and nothing else.
public struct Look: Codable, Equatable {
    public var screen = "welcome"
    public var goal = "install"          // install or undo
    public var busy = false
    public var doing: String?            // which line to show while busy
    public var progress = 0.0
    public var problem: String?          // a code; its words are in words.js
    public var detail: String?           // the TV's own short words, for someone helping
    public var found: [Found] = []
    public var searched = false
    public var tv: Vault.Saved?
    public var known = false             // this Mac already has a key for a TV
    public var facts: Facts?
    public var needMB = 0
    public var standing: String?         // made-on, same-version, untested, unknown
    public var version = ""
    public var pairing = "opening"       // opening, ready, declined, unavailable, closed
    public var heard = false             // the TV heard the Home button
    public var reminded = false
    public var towns: [Town] = []        // what the search found
    public var tries = 0                 // how often the Home button has failed the last check
    public var report: String?           // for the person to read before anyone else does
    public var saved = false
    public var town: Town?               // the one chosen
    public var townSent = false          // the TV accepted it; Home itself says nothing back
    public var pretend = false
}

public final class Flow {
    public private(set) var look = Look() { didSet { if look != oldValue { note(oldValue);  let l = look; DispatchQueue.main.async { self.changed?(l) } } } }
    public var changed: ((Look) -> Void)?
    public var open: ((URL) -> Void)?
    /// Asks where to put a file, and calls back when it is there.
    public var save: ((_ name: String, _ text: String, _ done: @escaping () -> Void) -> Void)?
    public var quit: (() -> Void)?

    let net: Net, vault: Vault, packages: URL, search: TownSearch
    private var packs: Packages?
    private var tv: Television?
    private var turn = Turn()
    private var again: (() -> Void)?
    private let line = DispatchQueue(label: "setup")
    private let slow: Double

    /// Models Gallery Home was made on, and the oldest webOS it is written for. See COMPATIBILITY.md.
    static let madeOn = ["OLED65G1PUA"], oldest = 5

    public init(net: Net, vault: Vault, packages: URL, search: TownSearch? = nil) {
        // The pretend TV never brings a real question with it.
        self.search = search ?? (net.ports.pretend ? .pretend : .openMeteo)
        self.net = net; self.vault = vault; self.packages = packages
        slow = net.ports.pretend ? 0.2 : 1.5
        packs = try? Packages.load(packages)
        look.pretend = net.ports.pretend; look.version = packs?.home.version ?? ""
        look.tv = vault.saved; look.known = vault.hasKey && vault.saved != nil; look.town = vault.town
        if packs == nil { look.problem = "packages-missing" }
    }

    public var installing: Bool { look.busy && ["installing", "undoing"].contains(look.screen) }

    static let links = [
        "account": "https://webostv.developer.lge.com/",
        "clean-your-tv": "https://github.com/Razdva122/clean-your-tv-lg-webos",
        "couch-tv": "https://github.com/Seagey/couch-tv",
        "local-network": "x-apple.systempreferences:com.apple.preference.security?Privacy_LocalNetwork",
    ]

    /// Everything the person can do, by name. Called on the main thread.
    public func act(_ name: String, _ value: String = "") {
        if name == "link" { if let u = Flow.links[value].flatMap(URL.init) { open?(u) }; return }
        if name == "quit" { turn.cancel(); quit?(); return }
        if look.busy { if name == "stop-looking" { cancel(); look.busy = false; look.searched = true }; return }
        switch name {
        case "start": look.goal = "install"; look.known ? reconnect() : find()
        case "undo": look.goal = "undo"; look.known ? reconnect() : find()
        case "home": cancel(); look.problem = nil; look.screen = "welcome"; look.tv = vault.saved; look.known = vault.hasKey && vault.saved != nil
        case "find", "other-tv": find()
        case "choose": if let f = look.found.first(where: { $0.address == value }) { choose(f) }
        case "address": typed(value)
        case "go": if ["address", "account", "app", "mode", "passphrase", "check", "undo"].contains(value) { cancel(); look.problem = nil; look.screen = value }
        case "mode-on": lookForMode()
        case "passphrase": unlock(value)
        case "install": install()
        case "again": let a = again; look.problem = nil; look.detail = nil; a?()
        case "pair": pair()
        case "pair-skip": cancel(); begin()
        case "home-yes": cancel(); look.problem = nil; look.tries = 0; look.screen = "reminder"
        case "home-no": cancel(); look.tries += 1; look.problem = look.heard ? "home-not-ours" : value == "lg" ? "home-is-lgs" : "home-not-heard"; again = { [weak self] in self?.begin(fresh: true) }
        case "remind": remind()
        case "town": cancel(); look.problem = nil; look.towns = []; look.town = nil; look.townSent = false; look.screen = "town"
        case "town-search": findTown(value)
        case "town-pick": if let i = Int(value), look.towns.indices.contains(i) { settle(look.towns[i]) }
        case "done": look.problem = nil; look.screen = "done"
        case "report": writeReport()
        case "report-save": if let r = look.report { save?("What happened with Gallery Home.txt", r) { [weak self] in self?.look.saved = true } }
        case "report-close": closeReport()
        case "undo-go": undo(released: false)
        case "released": undo(released: true)
        case "lg-back": vault.forget(); look.known = false; look.tv = nil; look.town = nil; look.problem = nil; look.screen = "undone"
        case "lg-not-back": look.problem = "lg-not-back"; again = { [weak self] in self?.look.screen = "undo-press" }
        case "forget": vault.forget(); look.known = false; look.tv = nil; look.town = nil
        default: break
        }
    }

    // MARK: Telling someone who can help

    private var steps: [Report.Step] = [], left: (look: Look, again: (() -> Void)?)?

    /// Remembers which pages and problems came by, in memory only, for the report.
    private func note(_ old: Look) {
        guard look.screen != "report", look.screen != old.screen || look.problem != nil && look.problem != old.problem else { return }
        steps.append(.init(at: Date(), screen: look.screen, problem: look.problem, detail: look.detail)); if steps.count > 200 { steps.removeFirst(50) }
    }

    private func writeReport() {
        let was = look, retry = again, way = vault.saved.map { Television($0.address, net: net, vault: vault) } ?? tv, built = packs?.builtFrom ?? "unknown"
        left = (was, retry)
        // The name on this Mac, the names it knows for the TV, and the town, in case the TV's own words hold one of them.
        let hide = [NSUserName(), NSFullUserName(), Host.current().localizedName ?? "", was.tv?.name == "LG TV" ? "" : was.tv?.name ?? "", vault.town?.name ?? "", was.tv?.address ?? ""] + NSFullUserName().split(separator: " ").map(String.init)
        look.saved = false; look.report = nil
        work("report", doing: "writing") { t in
            var extra = [String](), helper = ["The TV could not be reached while this was written."], l = was
            if let tv = way, self.vault.hasKey {
                if l.facts == nil, let p = self.packs { l.facts = try? tv.facts(p, turn: t) }
                extra = (try? tv.surroundings(turn: t)) ?? []; if let e = try? tv.events(turn: t) { helper = Report.helper(e) }
            }
            try t.check()
            self.main(t) { $0.look.report = Report.write(look: l, steps: $0.steps, built: built, extra: extra, helper: helper, hide: hide) }
        }
    }

    /// Back to the page it was asked for on, with the same way to try again.
    private func closeReport() {
        cancel(); guard let l = left else { look.screen = "welcome"; return }
        look = l.look; look.busy = false; again = l.again; left = nil
    }

    private func cancel() { turn.cancel() }

    /// Does one piece of work off the main thread. A Trouble becomes the problem on screen, with this same work to repeat.
    private func work(_ screen: String, doing: String?, quiet: Bool = false, _ body: @escaping (Turn) throws -> Void) {
        cancel(); let t = Turn(); turn = t
        look.screen = screen; look.busy = !quiet; look.doing = doing; look.problem = nil; look.detail = nil; look.progress = 0
        again = { [weak self] in self?.work(screen, doing: doing, quiet: quiet, body) }
        line.async { [weak self] in
            do { try body(t); self?.main(t) { $0.look.busy = false } }
            catch {
                let e = error as? Trouble ?? Trouble("unknown", String(describing: type(of: error)))
                self?.main(t) { $0.look.busy = false; $0.failed(e) }
            }
        }
    }

    /// Back on the main thread, unless this work was called off meanwhile.
    private func main(_ t: Turn, _ f: @escaping (Flow) -> Void) {
        DispatchQueue.main.async { [weak self] in if let s = self, !t.cancelled { f(s) } }
    }

    private func failed(_ e: Trouble) {
        // Half way through, a silent TV is a lost connection until a second try says otherwise.
        let midway = (["installing", "undoing"].contains(look.screen) && look.progress > 0) || ["pair", "starting", "press"].contains(look.screen)
        look.problem = midway && ["asleep", "not-a-tv", "developer-mode-off"].contains(e.code) ? "dropped" : e.code; look.detail = e.detail
        // These are put right on another screen, so go there with the reason.
        switch look.problem {
        case "developer-mode-off" where !["mode"].contains(look.screen): look.screen = "mode"
        case "key-refused", "different-tv": vault.forgetHost(); look.screen = "passphrase"
        case "wrong-passphrase", "key-server-off", "key-damaged": look.screen = "passphrase"
        default: break
        }
    }

    // MARK: Finding it

    private func find() {
        look.found = []; look.searched = false; look.facts = nil
        work("find", doing: "looking") { t in
            let f = try self.net.search(t)
            self.main(t) { $0.look.found = f; $0.look.searched = true; if f.isEmpty { $0.look.problem = "none-found" } }
        }
    }

    private func typed(_ s: String) {
        let a = s.trimmingCharacters(in: .whitespaces)
        guard net.isHome(a) else { look.problem = "bad-address"; return }
        choose(Found(address: a, name: "LG TV", model: nil))
    }

    private func choose(_ f: Found) {
        let old = vault.saved
        look.tv = Vault.Saved(address: f.address, name: f.name, model: f.model)
        work(look.screen, doing: "knocking") { t in
            // A TV this Mac has a key for needs no passphrase, even at a new address.
            if self.vault.hasKey, old != nil, self.net.knock(f.address, self.net.ports.ssh) == .open {
                let tv = Television(f.address, net: self.net, vault: self.vault)
                do { try tv.run("true", turn: t); return self.main(t) { $0.connected(tv) } } catch let e as Trouble where ["key-refused", "different-tv"].contains(e.code) { self.vault.forgetHost() }
            }
            try t.check()
            if self.net.knock(f.address, self.net.ports.ssh) == .open { return self.main(t) { $0.look.screen = "passphrase" } }
            let why = self.net.reason(f.address)
            if why == "developer-mode-off" { return self.main(t) { $0.look.screen = "account" } }
            throw Trouble(why)
        }
    }

    private func reconnect() {
        guard let s = vault.saved else { return find() }
        look.tv = s
        let tv = Television(s.address, net: net, vault: vault)
        work("welcome", doing: "knocking") { t in try tv.run("true", turn: t); self.main(t) { $0.connected(tv) } }
    }

    // MARK: Developer Mode

    /// Waits for the TV to come back from its restart with Developer Mode on.
    private func lookForMode() {
        guard let a = look.tv?.address else { return find() }
        work("mode", doing: "waiting-mode") { t in
            let end = Date().addingTimeInterval(self.net.ports.pretend ? 3 : 45)
            repeat {
                if self.net.knock(a, self.net.ports.ssh, timeout: 2) == .open { return self.main(t) { $0.look.screen = "passphrase" } }
                try t.pause(self.slow)
            } while Date() < end
            throw Trouble(self.net.reason(a))
        }
    }

    private func unlock(_ typed: String) {
        let phrase = typed.trimmingCharacters(in: .whitespaces)
        guard let s = look.tv else { return find() }
        guard phrase.count == 6 else { look.problem = "passphrase-length"; return }
        let tv = Television(s.address, net: net, vault: vault)
        work("passphrase", doing: "unlocking") { t in
            try tv.pair(passphrase: phrase, turn: t)
            try self.vault.remember(s)
            self.main(t) { $0.look.known = true; $0.connected(tv) }
        }
        // The passphrase is not kept, so repeating means typing it again.
        again = { [weak self] in self?.look.screen = "passphrase" }
    }

    // MARK: Before anything is changed

    private func connected(_ tv: Television) {
        self.tv = tv
        if let s = look.tv { try? vault.remember(s) }
        look.goal == "undo" ? look.screen = "undo" : check()
    }

    private func check() {
        guard let tv = tv, let packs = packs else { look.problem = "packages-missing"; return }
        let need = (packs.home.kilobytes + packs.helper.kilobytes) * 3
        look.needMB = max(1, need / 1024)
        work("check", doing: "checking") { t in
            let f = try tv.facts(packs, turn: t)
            self.main(t) {
                $0.look.facts = f
                if let m = f.model { $0.look.tv?.model = m; if let s = $0.look.tv { try? $0.vault.remember(s) } }
                $0.look.standing = f.major == nil ? "unknown" : f.model.map(Flow.madeOn.contains) == true && f.major == 6 ? "made-on" : f.major == 6 ? "same-version" : f.major == 5 ? "older" : "untested"
                if let v = f.major, v < Flow.oldest { $0.look.problem = "too-old" }
                else if let k = f.freeKB, k < need { $0.look.problem = "no-space" }
            }
        }
    }

    // MARK: Installing

    private func install() {
        guard let tv = tv, let packs = packs, look.problem == nil || look.screen == "installing" else { return }
        work("installing", doing: "stopping") { t in
            func say(_ d: String, _ p: Double) { self.main(t) { $0.look.doing = d; $0.look.progress = p } }
            // LG's Home answers the button while a running helper is away, so a press now does no harm.
            if try tv.stopHelper(turn: t) == .unsure { throw Trouble("helper-not-stopped") }
            for (n, pack) in [packs.home, packs.helper].enumerated() {
                let d = n == 0 ? "sending-home" : "sending-helper", base = 0.04 + 0.48 * Double(n)
                say(d, base)
                if try tv.has(pack, turn: t) { continue }
                func once() throws { try tv.install(pack, from: self.packages, turn: t) { say(d, base + 0.48 * $0) } }
                do { try once() } catch let e as Trouble where e.code == "home-in-use" { say("home-pressed", base); try t.pause(self.slow * 4); try once() }
            }
            try tv.tidy(turn: t)
            say("starting", 1)
            // A helper that was here before is connected already, unless it says otherwise when it starts.
            let before = try tv.events(turn: t).contains { $0.name == "screen-watch-connected" || ($0.name == "manual-pair-screen" && $0.fields["state"] as? String == "paired") }
            self.main(t) { before ? $0.begin(fresh: true) : $0.pair() }
        }
    }

    // MARK: The question on the TV

    /// Opens the helper's own screen on the TV, then follows what the person does there.
    private func pair() {
        guard let tv = tv else { return }
        look.pairing = "opening"
        work("pair", doing: nil, quiet: true) { t in
            func lines() throws -> [String] { try tv.events(turn: t).filter { $0.name == "manual-pair-screen" }.compactMap { $0.fields["state"] as? String } }
            let from = try tv.clock(turn: t)
            var seen = try lines().count, last = Date()
            try tv.openPairing(turn: t)
            while true {
                try t.pause(self.slow)
                let all = try lines(); if all.count < seen { seen = 0 }
                for s in all[seen...] {
                    last = Date()
                    switch s {
                    case "paired": return self.main(t) { $0.begin(since: from) }
                    case "ready", "declined", "unavailable": self.main(t) { $0.look.pairing = s }
                    case "window-error": self.main(t) { $0.look.pairing = "closed" }
                    default: break
                    }
                }
                seen = all.count
                // Home, or another app, covers the screen without a word. Offer to show it again.
                if Date().timeIntervalSince(last) > (self.net.ports.pretend ? 4 : 40) { self.main(t) { if $0.look.pairing != "unavailable" { $0.look.pairing = "closed" } } }
            }
        }
    }

    /// Starts the helper if it has not started itself, then listens for the Home button.
    private func begin(since: Double? = nil, fresh: Bool = false) {
        guard let tv = tv else { return }
        look.heard = false
        work("starting", doing: "starting") { t in
            var up = false
            if let s = since { for _ in 0..<8 where !up { up = Television.ready(try tv.events(turn: t), since: s); if !up { try t.pause(self.slow) } } }
            if !up { if try tv.stopHelper(turn: t) == .unsure { throw Trouble("helper-not-stopped") }; try tv.startHelper(turn: t) }
            // Connected before, but no longer: the TV has forgotten the helper, so ask again.
            if fresh { try t.pause(self.slow); if try tv.events(turn: t).suffix(12).contains(where: { $0.name == "screen-watch-unavailable" }) { return self.main(t) { $0.pair() } } }
            let from = try tv.clock(turn: t)
            self.main(t) { $0.listen(from) }
        }
    }

    private func listen(_ from: Double) {
        guard let tv = tv else { return }
        work("press", doing: nil, quiet: true) { t in
            while true {
                try t.pause(self.slow)
                let e = try tv.events(turn: t).filter { $0.time >= from }
                if e.contains(where: { $0.name == "controller-exit" }) { throw Trouble("helper-stopped") }
                if e.contains(where: { $0.name == "worker" && ["HOME", "IRHOME"].contains($0.fields["message"] as? String ?? "") }) { return self.main(t) { $0.look.heard = true } }
            }
        }
        again = { [weak self] in self?.begin(fresh: true) }
    }

    private func remind() {
        do { try vault.write(Data(Reminder.calendar(from: Date()).utf8), to: vault.reminderFile); open?(vault.reminderFile); look.reminded = true }
        catch { look.problem = "cannot-save" }
    }

    // MARK: The town

    private func findTown(_ typed: String) {
        // The search knows names and postal codes, but not "Portland, Oregon": ask for the first part, and use the rest to sort.
        let parts = typed.split(separator: ",", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }, name = String((parts.first ?? "").prefix(60))
        guard name.count >= 2 else { look.problem = "town-short"; return }
        work("town", doing: "searching") { t in
            var found = try self.search.find(name)
            if parts.count > 1, !parts[1].isEmpty { let near = found.filter { $0.region.localizedCaseInsensitiveContains(parts[1]) }; found = near + found.filter { !near.contains($0) } }
            self.main(t) { $0.look.towns = found; if found.isEmpty { $0.look.problem = "town-not-found" } }
        }
        // What was typed is not kept, so trying again means typing it again.
        again = { [weak self] in self?.look.screen = "town" }
    }

    private func settle(_ town: Town) {
        let tv = self.tv, packs = self.packs
        work("town", doing: "handing") { t in
            try self.vault.remember(town)
            // The town is safe on this Mac either way; a TV that has gone to sleep is no reason to stop here.
            var sent = false; if let tv = tv, let p = packs { sent = (try? tv.hand(town, to: p.home, turn: t)) ?? false }
            self.main(t) { $0.look.town = town; $0.look.townSent = sent; $0.look.towns = [] }
        }
    }

    // MARK: Undo

    private func undo(released: Bool) {
        guard let tv = tv, let packs = packs else { look.problem = "packages-missing"; return }
        work("undoing", doing: "stopping") { t in
            // Clean Your TV's helper has the same id. Without our Home or our note beside it, it is not ours to touch.
            let f = try tv.facts(packs, turn: t)
            if f.home == "none", f.helper == "other" { throw Trouble("not-ours") }
            if !released, try tv.stopHelper(turn: t) == .unsure { return self.main(t) { $0.look.screen = "undo-release" } }
            // The helper first: from here on, whatever happens, LG's Home has the button.
            self.main(t) { $0.look.doing = "removing-helper"; $0.look.progress = 0.3 }
            try tv.remove(Television.helperID, turn: t)
            self.main(t) { $0.look.doing = "removing-home"; $0.look.progress = 0.65 }
            try tv.remove(Television.homeID, turn: t)
            self.main(t) { $0.look.doing = "checking"; $0.look.progress = 0.9 }
            guard try tv.clean(turn: t) else { throw Trouble("still-there") }
            self.main(t) { $0.look.progress = 1; $0.look.screen = "undo-press" }
        }
    }
}

/// A calendar file: every four weeks, well inside the time LG gives.
enum Reminder {
    static func calendar(from now: Date) -> String {
        let cal = Calendar(identifier: .gregorian), f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyyMMdd'T'HHmmss"
        let day = cal.date(bySettingHour: 19, minute: 0, second: 0, of: cal.date(byAdding: .day, value: 28, to: now)!)!
        let stamp = f.string(from: now)
        return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Gallery Home Setup//EN", "BEGIN:VEVENT", "UID:\(UUID().uuidString)", "DTSTAMP:\(stamp)",
                "DTSTART:\(f.string(from: day))", "DURATION:PT10M", "RRULE:FREQ=WEEKLY;INTERVAL=4", "SUMMARY:Press Extend on the TV",
                "DESCRIPTION:Open LG’s Developer Mode app on the TV and press Extend.\\nWithout this\\, LG removes Gallery Home when the time runs out.",
                "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Press Extend on the TV", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].joined(separator: "\r\n")
    }
}
