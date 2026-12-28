import CryptoKit
import Foundation

/// The two packages this app carries, as packages/build.py describes them.
public struct Packages: Codable, Equatable {
    public struct Pack: Codable, Equatable {
        public var id: String, file: String, version: String, sha256: String, md5: String
        public var proof: String        // a file inside the installed app…
        public var proofSHA256: String  // …and what it must be, so "installed" means ours and complete
        public var proofMD5: String     // for a TV that has only the older sum, which LG's own tools use
        public var kilobytes: Int       // once unpacked
        /// Whether the TV's sum of the proof file is the right one, in either kind.
        func proven(_ said: String) -> Bool { said.contains(proofSHA256) || said.contains(proofMD5) }
    }
    public var home: Pack
    public var helper: Pack
    public var builtFrom: String

    public static func load(_ folder: URL) throws -> Packages {
        guard let d = try? Data(contentsOf: folder.appendingPathComponent("manifest.json")), let p = try? JSONDecoder().decode(Packages.self, from: d) else { throw Trouble("packages-missing") }
        return p
    }
}

public struct Facts: Codable, Equatable {
    public var model: String?
    public var release: String? {       // what the TV calls its version, such as 6.4.0
        didSet { webOS = major.map { $0 >= 7 ? "\($0 + 15)" : "\($0)" } }
    }
    public private(set) var webOS: String? // LG's name for it: 6, then by year from 22
    public var firmware: String?
    public var freeKB: Int?
    public var home = "none"            // none, ours, older
    public var helper = "none"          // none, ours, other
    public var others: [String] = []    // other replacements for LG's Home
    public var major: Int? { release.flatMap { Int($0.split(separator: ".").first ?? "") } }
}

/// One television, over LG's own Developer Mode door. These are the commands of tools/tv, tools/install.sh and
/// tools/deploy-helper.sh, with an answer for each way they can fail.
public final class Television {
    public let address: String
    let net: Net, vault: Vault
    static let apps = "/media/developer/apps/usr/palm/applications"
    static let homeID = "com.local.galleryhome", helperID = "com.local.nativehome"
    /// Not every TV has sha256sum. LG's own tools count on md5sum, so that is there.
    static let sum = "sum() { sha256sum \"$1\" 2>/dev/null || md5sum \"$1\" 2>/dev/null; }"
    static let state = "\(apps)/\(helperID)/state"

    public init(_ address: String, net: Net, vault: Vault) { self.address = address; self.net = net; self.vault = vault }

    /// Runs a command on the TV and returns what it printed.
    @discardableResult
    public func run(_ script: String, input: Data? = nil, timeout: Double = 30, turn: Turn, sent: ((Int) -> Void)? = nil) throws -> String {
        guard net.isHome(address) else { throw Trouble("bad-address") }
        try turn.check()
        let p = Process(), out = Pipe(), err = Pipe(), inp = Pipe()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/ssh")
        p.arguments = ["-F", "/dev/null", "-T", "-i", vault.keyFile.path, "-p", String(net.ports.ssh)] + [
            "IdentitiesOnly=yes", "IdentityAgent=none", "BatchMode=yes", "ConnectTimeout=8", "ServerAliveInterval=4", "ServerAliveCountMax=3", "StrictHostKeyChecking=accept-new",
            "UserKnownHostsFile=\"\(vault.hostsFile.path)\"", "GlobalKnownHostsFile=/dev/null", "LogLevel=ERROR", "HostKeyAlgorithms=+ssh-rsa", "PubkeyAcceptedKeyTypes=+ssh-rsa",
            "KexAlgorithms=+diffie-hellman-group14-sha1", // sets from 2020 and before may know nothing newer
        ].flatMap { ["-o", $0] } + ["\(net.ports.user)@\(address)", script]
        p.environment = ["PATH": "/usr/bin:/bin", "HOME": NSHomeDirectory(), "LC_ALL": "C"]
        p.standardOutput = out; p.standardError = err; p.standardInput = input == nil ? FileHandle.nullDevice : inp
        // ssh would make this file readable by everyone on the Mac.
        if !FileManager.default.fileExists(atPath: vault.hostsFile.path) { try vault.write(Data(), to: vault.hostsFile) }
        turn.own(p); defer { turn.own(nil) }
        do { try p.run() } catch { throw Trouble("no-ssh") }
        var said = Data(), wrong = Data(); let group = DispatchGroup()
        DispatchQueue.global().async(group: group) { said = out.fileHandleForReading.readDataToEndOfFile() }
        DispatchQueue.global().async(group: group) { wrong = err.fileHandleForReading.readDataToEndOfFile() }
        if let d = input {
            DispatchQueue.global().async(group: group) {
                var at = 0; let h = inp.fileHandleForWriting
                while at < d.count { let n = min(16384, d.count - at); do { try h.write(contentsOf: d[at..<at + n]) } catch { break }; at += n; sent?(at) }
                try? h.close()
            }
        }
        let end = Date().addingTimeInterval(timeout); var late = false
        while p.isRunning { if Date() > end { late = true; p.terminate(); break }; if turn.cancelled { p.terminate(); break }; usleep(20_000) }
        // Asked gently first; a connection stuck on a dead line needs more.
        let grace = Date().addingTimeInterval(2); while p.isRunning { if Date() > grace { kill(p.processIdentifier, SIGKILL) }; usleep(10_000) }
        _ = group.wait(timeout: .now() + 3)
        try turn.check()
        if late { throw Trouble("dropped") }
        if p.terminationStatus == 255 {
            let e = String(decoding: wrong, as: UTF8.self)
            if e.contains("HOST IDENTIFICATION HAS CHANGED") || e.contains("Host key verification failed") { throw Trouble("different-tv") }
            if e.contains("Unable to negotiate") || e.contains("no matching") { throw Trouble("cannot-talk", "the TV offers a kind of connection this Mac no longer speaks") }
            if e.contains("Permission denied") { throw Trouble("key-refused") }
            throw Trouble(net.reason(address))
        }
        return String(decoding: said, as: UTF8.self)
    }

    /// Fetches the TV's key and opens it. The passphrase goes no further than this Mac.
    public func pair(passphrase: String, turn: Turn) throws {
        guard let locked = net.get(address, net.ports.key, "/webos_rsa") else {
            let why = net.reason(address)
            throw Trouble(why == "dropped" ? "key-server-off" : why)
        }
        try vault.unlock(locked, passphrase: passphrase)
        try run("true", turn: turn)
    }

    public func facts(_ packs: Packages, turn: Turn) throws -> Facts {
        // These other apps also take the Home button, or are what someone had before.
        let rivals = ["com.gathin.tvhome", "app.couchtv.helper", "com.cleanyourtv.root", "org.webosbrew.inputhook"]
        let said = try run("""
        \(Self.sum)
        echo @info; luna-send-pub -n 1 luna://com.webos.service.tv.systemproperty/getSystemInfo '{"keys":["modelName","firmwareVersion","sdkVersion"]}' </dev/null 2>/dev/null | tr -d '\\n'; echo
        echo @os; cat /var/run/nyx/os_info.json 2>/dev/null | tr -d '\\n'; echo
        echo @free; df -k /media/developer 2>/dev/null | tail -n 1
        echo @home; [ -d \(Self.apps)/\(packs.home.id) ] && echo here; sum \(Self.apps)/\(packs.home.id)/\(packs.home.proof)
        echo @helper; [ -d \(Self.apps)/\(packs.helper.id) ] && echo here; sum \(Self.apps)/\(packs.helper.id)/\(packs.helper.proof); [ -f \(Self.apps)/\(packs.helper.id)/GALLERY-HOME.txt ] && echo gallery
        echo @others; for a in \(rivals.joined(separator: " ")); do [ -d \(Self.apps)/$a ] && echo $a; done; echo @end
        """, turn: turn)
        guard said.contains("@end") else { throw Trouble("dropped") }
        // Each part runs from its own mark to the next one, and may be empty.
        let lines = said.components(separatedBy: "\n")
        func part(_ n: String) -> String { lines.drop { $0 != "@\(n)" }.dropFirst().prefix { !$0.hasPrefix("@") }.joined(separator: "\n") }
        func json(_ n: String) -> [String: Any] { (try? JSONSerialization.jsonObject(with: Data(part(n).utf8))) as? [String: Any] ?? [:] }
        func plain(_ s: String?) -> String? { s.map { String($0.filter { $0.isASCII && ($0.isLetter || $0.isNumber || ".-_ ".contains($0)) }.prefix(40)) }.flatMap { $0.isEmpty ? nil : $0 } }
        var f = Facts(); let info = json("info"), os = json("os")
        f.model = plain(info["modelName"] as? String)
        f.firmware = plain(info["firmwareVersion"] as? String)
        f.release = plain((os["webos_release"] as? String) ?? (info["sdkVersion"] as? String)).flatMap { $0.split(separator: "-").first.map(String.init) }
        let cells = part("free").split(whereSeparator: { $0 == " " || $0 == "\t" })
        // df puts free space in the fourth column, or the third when a long name took a line of its own.
        if let pct = cells.firstIndex(where: { $0.hasSuffix("%") }), pct > 0 { f.freeKB = Int(cells[pct - 1]) }
        let h = part("home"), k = part("helper")
        f.home = !h.contains("here") ? "none" : packs.home.proven(h) ? "ours" : "older"
        f.helper = !k.contains("here") ? "none" : packs.helper.proven(k) ? "ours" : k.contains("gallery") ? "older" : "other"
        f.others = part("others").split(separator: "\n").map(String.init).filter { rivals.contains($0) }
        return f
    }

    func has(_ pack: Packages.Pack, turn: Turn) throws -> Bool {
        pack.proven(try run("\(Self.sum); sum \(Self.apps)/\(pack.id)/\(pack.proof); true", turn: turn))
    }

    /// Sends one package, checks that it arrived whole, and has the TV install it.
    public func install(_ pack: Packages.Pack, from folder: URL, turn: Turn, progress: @escaping (Double) -> Void) throws {
        guard let data = try? Data(contentsOf: folder.appendingPathComponent(pack.file)), SHA256.hash(data: data).map({ String(format: "%02x", $0) }).joined() == pack.sha256 else { throw Trouble("packages-missing") }
        // A name of its own, so that a try cut off half way cannot sweep this one's file away.
        let stage = "/media/developer/temp/gallery-setup-\(UUID().uuidString.prefix(8))"
        let got = try run("\(Self.sum); mkdir -p \(stage) && chmod 755 \(stage) && cat > \(stage)/a.ipk && chmod 644 \(stage)/a.ipk; sum \(stage)/a.ipk", input: data, timeout: 180, turn: turn) { progress(0.6 * Double($0) / Double(data.count)) }
        guard got.contains(pack.sha256) || got.contains(pack.md5) else {
            let left = try run("df -k /media/developer | tail -n 1; rm -rf \(stage)", turn: turn).split(whereSeparator: { $0 == " " })
            if let pct = left.firstIndex(where: { $0.hasSuffix("%") }), pct > 0, let kb = Int(left[pct - 1]), kb < pack.kilobytes * 2 { throw Trouble("no-space") }
            throw Trouble("upload-damaged")
        }
        progress(0.65)
        let reply = try run("""
        R=\(stage)/reply; : > $R; sleep 170 </dev/null 2>/dev/null | luna-send-pub -i luna://com.webos.appInstallService/dev/install '{"id":"\(pack.id)","ipkUrl":"\(stage)/a.ipk","subscribe":true}' > $R 2>&1 &
        i=0; r=TIMEOUT; while [ $i -lt 160 ]; do grep -qiE '"state" *: *"(installed|success)"' $R && { r=INSTALLED; break; }; grep -qiE '"returnValue" *: *false|"errorCode"|fail' $R && { r=FAILED; tail -c 500 $R; break; }; sleep 1; i=$((i+1)); done
        kill %1 2>/dev/null; rm -rf \(stage); echo; echo $r
        """, timeout: 175, turn: turn)
        progress(0.95)
        // The file on the TV is the proof, whatever the installer said.
        if try has(pack, turn: turn) { progress(1); return }
        throw Trouble(Self.installFailure(reply), Self.brief(reply))
    }

    static func installFailure(_ reply: String) -> String {
        let r = reply.lowercased()
        if r.contains("locked") || r.contains("-102") { return "home-in-use" }
        if r.contains("space") || r.contains("storage full") { return "no-space" }
        return "install-refused"
    }

    /// The TV's own words, for someone helping: short, one line, and never with an address in it.
    static func brief(_ s: String) -> String {
        let reason = s.range(of: #""(reason|errorText)" *: *"[^"]*""#, options: .regularExpression).map { String(s[$0]) } ?? (s.contains("TIMEOUT") ? "no answer in 160 seconds" : "no reason given")
        return String(reason.replacingOccurrences(of: #"\d+\.\d+\.\d+\.\d+"#, with: "(address)", options: .regularExpression).prefix(200))
    }

    public enum Stop { case absent, stopped, unsure }

    /// Asks the helper to let go of the remote. It must do so before it is replaced or removed, and it says when it has.
    public func stopHelper(turn: Turn) throws -> Stop {
        let s = Self.state
        let r = try run("""
        S=\(s); L=$S/controller.log; [ -d \(Self.apps)/\(Self.helperID) ] || { echo ABSENT; exit 0; }; [ -f $L ] || { echo STOPPED; exit 0; }
        out() { grep -v manual-pair-screen $L | tail -n 1 | grep -q controller-exit; }
        # A restart ends the helper without a word. If it has not written since the TV started, it is not running.
        up=$(cut -d. -f1 /proc/uptime 2>/dev/null); t=$(grep -v manual-pair-screen $L | grep -o '"time":[0-9]*' | tail -n 1 | cut -d: -f2)
        [ -n "$up" ] && [ -n "$t" ] && [ "${t%???}" -lt $(($(date +%s)-up)) ] && { echo STOPPED; exit 0; }
        grep -v manual-pair-screen $L | grep -q . || { echo STOPPED; exit 0; }; out && { echo STOPPED; exit 0; }
        echo '{"cmd":"stop"}' > $S/control.json; i=0; while [ $i -lt 15 ]; do out && break; sleep 1; i=$((i+1)); done; echo '{}' > $S/control.json; out && echo STOPPED || echo UNSURE
        """, timeout: 40, turn: turn)
        return r.contains("ABSENT") ? .absent : r.contains("STOPPED") ? .stopped : .unsure
    }

    func launch(_ id: String, _ params: String, turn: Turn) throws {
        let r = try run("luna-send-pub -n 1 luna://com.webos.applicationManager/launch '{\"id\":\"\(id)\",\"params\":\(params)}' </dev/null 2>&1", turn: turn)
        if !r.replacingOccurrences(of: " ", with: "").contains("\"returnValue\":true") { throw Trouble(id == Self.helperID ? "helper-not-started" : "dropped", Self.brief(r)) }
    }

    public struct Event { public var name: String, time: Double, fields: [String: Any] }

    /// What the helper has written about itself lately.
    public func events(turn: Turn) throws -> [Event] {
        try run("tail -n 200 \(Self.state)/controller.log 2>/dev/null; true", turn: turn).split(separator: "\n").compactMap {
            guard let j = (try? JSONSerialization.jsonObject(with: Data($0.utf8))) as? [String: Any], let n = j["event"] as? String else { return nil }
            return Event(name: n, time: (j["time"] as? Double) ?? 0, fields: j)
        }
    }

    public func clock(turn: Turn) throws -> Double {
        (Double(try run("date +%s", turn: turn).trimmingCharacters(in: .whitespacesAndNewlines)) ?? 0) * 1000
    }

    public static func ready(_ e: [Event], since: Double) -> Bool {
        let own = e.filter { $0.time >= since }
        guard let up = own.lastIndex(where: { $0.name == "worker-ready" }) else { return false }
        return !own[up...].contains { $0.name == "controller-exit" }
    }

    public func startHelper(turn: Turn) throws {
        let from = try clock(turn: turn)
        try launch(Self.helperID, "{\"nativeHomeStart\":true,\"nativeHomePanel\":true}", turn: turn)
        for _ in 0..<20 { if Self.ready(try events(turn: turn), since: from) { return }; try turn.pause(net.ports.pretend ? 0.2 : 1) }
        let last = try events(turn: turn).last { $0.time >= from && $0.name != "foreground" }
        throw Trouble("helper-not-started", last.map { "last word from the helper: \($0.name)" } ?? "the helper wrote nothing")
    }

    public func openPairing(turn: Turn) throws { try launch(Self.helperID, "{\"nativeHomePairingScreen\":true,\"nativeHomeLanguage\":\"en\"}", turn: turn) }

    public func remove(_ id: String, turn: Turn) throws {
        let r = try run("""
        [ -d \(Self.apps)/\(id) ] || { echo GONE; exit 0; }
        R=/media/developer/temp/gallery-setup-remove; : > $R; sleep 70 </dev/null 2>/dev/null | luna-send-pub -i luna://com.webos.appInstallService/dev/remove '{"id":"\(id)","subscribe":true}' > $R 2>&1 &
        i=0; while [ $i -lt 60 ]; do [ -d \(Self.apps)/\(id) ] || break; grep -qiE '"returnValue" *: *false|failed' $R 2>/dev/null && break; sleep 1; i=$((i+1)); done
        kill %1 2>/dev/null; tail -c 500 $R; rm -f $R; [ -d \(Self.apps)/\(id) ] || { echo; echo GONE; }
        """, timeout: 80, turn: turn)
        guard r.contains("GONE") else { throw Trouble("remove-refused", Self.brief(r)) }
    }

    /// True when neither app is on the TV, by its folders and by its own list of apps.
    public func clean(turn: Turn) throws -> Bool {
        let r = try run("ls \(Self.apps) 2>/dev/null; luna-send-pub -n 1 luna://com.webos.applicationManager/dev/listApps '{}' </dev/null 2>/dev/null; rm -rf /media/developer/temp/gallery-setup-* 2>/dev/null; echo @end", turn: turn)
        guard r.contains("@end") else { throw Trouble("dropped") }
        return !r.contains(Self.homeID) && !r.contains(Self.helperID)
    }

    public func tidy(turn: Turn) throws { try run("rm -rf /media/developer/temp/gallery-setup-*", turn: turn) }
}
