import Foundation
import SetupKit

/// A television made of real parts on this Mac: an SSH server, a key server, an answer to the network search, and the
/// remote-control ports. It keeps its apps in a folder of its own and listens only on this Mac (127.0.0.1).
public final class PretendTV {
    public struct View: Codable, Equatable {
        public var screen = "lg-home"     // lg-home, live, gallery, devmode, pairing, asking, restarting, off
        public var signedIn = false, devApp = false, mode = false, keyServer = false
        public var passphrase = "", model = "OLED65G1PUA", release = "6.4.0"
        public var helper = false, paired = false, message = ""
        public var town = "", townLaunches = 0
        public var hasHome = false, hasHelper = false
        public var troubles: [String] = []
    }
    public private(set) var view = View() { didSet { if view != oldValue { let v = view; DispatchQueue.main.async { self.changed?(v) } } } }
    public var changed: ((View) -> Void)?
    public let ports: Ports
    public let root: URL
    let line = DispatchQueue(label: "pretend-tv")
    private var sshd: Process?, listeners: [UInt16: Listener] = [:], answer: Answer?, clock: DispatchSourceTimer?
    private let shell: URL, fm = FileManager.default, quick: Bool
    private var cut = false, old = false, booted = Date(), presses: [Date] = [], restartAt: Date?, comesBack = false
    private var uptime = ""
    private final class Box { var blocked = false }
    private let box = Box()

    static let apps = "media/developer/apps/usr/palm/applications", helperID = "com.local.nativehome", homeID = "com.local.galleryhome"
    private var state: URL { root.appendingPathComponent("\(Self.apps)/\(Self.helperID)/state") }

    /// `ready` starts with Developer Mode already on, as on a TV that has been through it.
    public init(shell: URL, ready: Bool = false, quick: Bool = false) throws {
        self.shell = shell; self.quick = quick
        root = fm.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent("pretend-tv-\(UUID().uuidString.prefix(8))")
        var p = Ports(); p.ssh = freePort(); p.key = freePort(); p.remote = [freePort(), freePort()]
        p.searchHost = "127.0.0.1"; p.searchPort = freePort(udp: true); p.user = NSUserName(); p.pretend = true
        let b = box; p.pretendBlocked = { b.blocked }; ports = p
        for d in [Self.apps, "media/developer/apps/usr/palm/services", "media/developer/temp", "var/run/nyx", "proc", "dev", "bin", "inbox", "trouble", "ssh"] {
            try fm.createDirectory(at: root.appendingPathComponent(d), withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        }
        try fm.createSymbolicLink(at: root.appendingPathComponent("bin/luna-send-pub"), withDestinationURL: shell)
        let letters = Array("ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789")
        view.passphrase = String((0..<6).map { _ in letters.randomElement()! })
        if ready { view.devApp = true; view.signedIn = true; view.mode = true; view.keyServer = true; view.screen = "devmode" }
        if quick { put("quick", true) }
        setModel("OLED65G1PUA", "6.4.0"); setFree(412_000)
        try keygen("host", nil); try keygen("tv", view.passphrase)
        try fm.copyItem(at: root.appendingPathComponent("ssh/tv.pub"), to: root.appendingPathComponent("ssh/allowed"))
        connect()
        let t = DispatchSource.makeTimerSource(queue: line); t.schedule(deadline: .now(), repeating: 0.1); t.setEventHandler { [weak self] in self?.tick() }; t.resume(); clock = t
    }

    public func stop() {
        line.sync { clock?.cancel(); hangUp(); listeners.values.forEach { $0.stop() }; listeners = [:]; answer?.stop(); answer = nil }
        try? fm.removeItem(at: root)
    }

    // MARK: What is switched on

    private func keygen(_ name: String, _ phrase: String?) throws {
        let f = root.appendingPathComponent("ssh/" + name); try? fm.removeItem(at: f); try? fm.removeItem(atPath: f.path + ".pub")
        let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/ssh-keygen")
        p.arguments = ["-q", "-t", "rsa", "-b", "2048", "-m", "PEM", "-N", phrase ?? "", "-f", f.path]; try p.run(); ended(p)
    }

    /// Opens and closes the TV's doors to match what is switched on.
    private func connect() {
        let on = view.screen != "off" && view.screen != "restarting" && !cut
        func door(_ port: UInt16, _ open: Bool, _ reply: @escaping () -> String?) {
            if open, listeners[port] == nil { listeners[port] = Listener(port, reply) } else if !open { listeners.removeValue(forKey: port)?.stop() }
        }
        for p in ports.remote { door(p, on) { nil } }
        let key = root.appendingPathComponent("ssh/tv")
        door(ports.key, on && view.mode && view.keyServer) { (try? String(contentsOf: key)).map { "HTTP/1.1 200 OK\r\nConnection: close\r\n\r\n" + $0 } }
        let heard = on && !has("silent-search")
        if heard, answer == nil { answer = Answer(ports.searchPort) { [weak self] in self?.view.model ?? "" } } else if !heard { answer?.stop(); answer = nil }
        on && view.mode ? pickUp() : hangUp()
    }

    private func pickUp() {
        if let s = sshd, s.isRunning { return }
        let d = root.appendingPathComponent("ssh").path
        let conf = (["Port \(ports.ssh)", "ListenAddress 127.0.0.1", "HostKey \"\(d)/host\"", "AuthorizedKeysFile \"\(d)/allowed\"", "PasswordAuthentication no", "KbdInteractiveAuthentication no",
                    "UsePAM no", "StrictModes no", "PidFile none", "AllowTcpForwarding no", "X11Forwarding no", "AllowAgentForwarding no", "AllowUsers \(ports.user)", "MaxStartups 40",
                    ] + (old ? ["KexAlgorithms diffie-hellman-group14-sha1", "HostKeyAlgorithms ssh-rsa", "PubkeyAcceptedAlgorithms ssh-rsa", "MACs hmac-sha1", "Ciphers aes128-ctr"] : []) + [
                    "ForceCommand '\(shell.path)' '\(root.path)'", ""]).joined(separator: "\n")
        try? conf.write(toFile: d + "/conf", atomically: true, encoding: .utf8)
        let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/sbin/sshd"); p.arguments = ["-D", "-q", "-f", d + "/conf"]
        p.standardInput = FileHandle.nullDevice; p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
        try? p.run(); sshd = p
    }

    /// Ends the SSH server and every conversation in progress, as pulling the plug would.
    private func hangUp() {
        guard let s = sshd else { return }
        func under(_ pid: Int32) -> [Int32] {
            let p = Process(), o = Pipe(); p.executableURL = URL(fileURLWithPath: "/usr/bin/pgrep"); p.arguments = ["-P", String(pid)]; p.standardOutput = o; try? p.run()
            let kids = String(decoding: o.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self).split(separator: "\n").compactMap { Int32($0) }; ended(p)
            return kids.flatMap { [$0] + under($0) }
        }
        let kids = under(s.processIdentifier); s.terminate(); kids.forEach { kill($0, SIGKILL) }; ended(s); sshd = nil
    }

    private func file(_ name: String) -> URL { root.appendingPathComponent(name) }
    private func has(_ t: String) -> Bool { fm.fileExists(atPath: file("trouble/" + t).path) }
    private func put(_ t: String, _ on: Bool) { on ? _ = fm.createFile(atPath: file("trouble/" + t).path, contents: nil) : try? fm.removeItem(at: file("trouble/" + t)) }
    private func installed(_ id: String) -> Bool { fm.fileExists(atPath: file(Self.apps + "/" + id).path) }
    private func setModel(_ m: String, _ r: String) {
        view.model = m; view.release = r
        try? #"{"modelName":"\#(m)","firmwareVersion":"03.40.76","sdkVersion":"\#(r)","returnValue":true}"#.write(to: file("info.json"), atomically: true, encoding: .utf8)
        try? #"{"webos_name":"webOS TV","webos_release":"\#(r)"}"#.write(to: file("var/run/nyx/os_info.json"), atomically: true, encoding: .utf8)
    }
    private func setFree(_ kb: Int) {
        let f = file("bin/df").path
        try? "#!/bin/sh\necho 'Filesystem 1K-blocks Used Available Use% Mounted on'\necho '/dev/mapper/dev 512000 1000 \(kb) 20% /media/developer'\n".write(toFile: f, atomically: true, encoding: .utf8)
        try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: f)
    }

    // MARK: The person at the TV

    /// Everything that can be done at the pretend TV, and everything that can be made to go wrong.
    public func press(_ name: String) { line.async { self.pressed(name) } }
    public func pressAndWait(_ name: String) { line.sync { self.pressed(name) } }
    public var now: View { line.sync { view } }

    private func pressed(_ name: String) {
        if name.hasPrefix("trouble:") { return trouble(String(name.dropFirst(8))) }
        if name == "power" { view.screen == "off" ? wake() : sleepNow(); return }
        guard view.screen != "off", view.screen != "restarting" else { return }
        view.message = ""
        switch name {
        case "home": homeKey()
        case "home3": for _ in 0..<3 { homeKey() }
        case "back": if ["pairing", "asking", "devmode", "gallery"].contains(view.screen) { view.screen = "lg-home" }
        case "live": view.screen = "live"
        case "get-devmode": view.devApp = true; view.screen = "devmode"
        case "open-devmode": if view.devApp { view.screen = "devmode" }
        case "sign-in": view.signedIn = true
        case "mode": view.mode.toggle(); restart()
        case "key-server": view.keyServer.toggle(); connect()
        case "extend": view.message = "Extended"
        case "ok": if view.screen == "pairing" { view.screen = "asking" }
        case "allow": if view.screen == "asking" { paired() }
        case "deny": if view.screen == "asking" { view.screen = "pairing"; log(["event": "manual-pair-screen", "state": "declined"], timed: false) }
        case "restart": restart()
        default: break
        }
    }

    private func trouble(_ t: String) {
        let on = !view.troubles.contains(t)
        on ? view.troubles.append(t) : view.troubles.removeAll { $0 == t }
        switch t {
        case "blocked": box.blocked = on
        case "no-space": setFree(on ? 9_000 : 412_000)
        case "old-tv": on ? setModel("OLED55B8PUA", "4.10.2") : setModel("OLED65G1PUA", "6.4.0")
        case "new-tv": on ? setModel("OLED65C5PUA", "10.3.2") : setModel("OLED65G1PUA", "6.4.0")
        // A 2020 set: an older SSH that knows only old algorithms, and no sha256sum.
        case "gx": old = on; on ? setModel("OLED77GXPUA", "5.4.0") : setModel("OLED65G1PUA", "6.4.0"); noSum(on); hangUp(); connect()
        case "other-helper":
            let d = file(Self.apps + "/" + Self.helperID), h = file(Self.apps + "/com.gathin.tvhome")
            if on { for x in [d, h] { try? fm.createDirectory(at: x, withIntermediateDirectories: true) }; try? "theirs".write(to: d.appendingPathComponent("native.js"), atomically: true, encoding: .utf8) }
            else { for x in [d, h] { try? fm.removeItem(at: x) } }
        case "expired": expire(on)
        case "new-identity": try? keygen("host", nil); hangUp(); connect(); view.troubles.removeAll { $0 == t }
        case "cut": cut = true; connect(); restartAt = Date().addingTimeInterval(quick ? 0.5 : 6); view.troubles.removeAll { $0 == t }
        default: put(t, on); connect()
        }
    }

    /// LG's rule: when the time is up and the TV restarts, Developer Mode is off and its apps are gone.
    private func expire(_ on: Bool) {
        guard on else { return }
        view.mode = false; view.signedIn = false; view.keyServer = false; view.helper = false
        for id in [Self.helperID, Self.homeID] { try? fm.removeItem(at: file(Self.apps + "/" + id)) }
        view.screen = "lg-home"; view.troubles.removeAll { $0 == "expired" }; connect()
    }

    private func sleepNow() { view.screen = "off"; connect() }
    private func wake() { view.screen = view.helper ? "gallery" : "lg-home"; connect() }
    private func noSum(_ on: Bool) {
        let f = file("bin/sha256sum").path; guard on else { try? fm.removeItem(atPath: f); return }
        try? "#!/bin/sh\necho 'sha256sum: not found' >&2; exit 127\n".write(toFile: f, atomically: true, encoding: .utf8); try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: f)
    }
    /// A restart ends the helper without a last word, and its own power-on start brings it back.
    private func restart() { comesBack = view.helper && !has("helper-lost"); view.helper = false; booted = Date(); view.screen = "restarting"; view.keyServer = false; connect(); restartAt = Date().addingTimeInterval(quick ? 0.4 : 3) }

    private func homeKey() {
        let n = Date(); presses = presses.filter { n.timeIntervalSince($0) < 2 } + [n]
        guard view.helper else { if installed(Self.homeID), view.screen == "gallery" || !quick { put("home-pressed-once", true) }; view.screen = "lg-home"; return }
        log(["event": "worker", "message": "HOME"])
        if presses.count >= 3 { presses = []; log(["event": "worker", "message": "EXIT 27"]); helperEnded(0); view.screen = "lg-home"; return }
        view.screen = has("home-fails") ? "lg-home" : "gallery"
    }

    // MARK: The helper

    private func log(_ o: [String: Any], timed: Bool = true) {
        var x = o; if timed { x["time"] = (Date().timeIntervalSince1970 * 1000).rounded() }
        guard fm.fileExists(atPath: state.path), var d = try? JSONSerialization.data(withJSONObject: x, options: [.sortedKeys]) else { return }
        d.append(10); let f = state.appendingPathComponent("controller.log")
        if let h = try? FileHandle(forWritingTo: f) { h.seekToEndOfFile(); h.write(d); try? h.close() } else { try? d.write(to: f) }
    }
    private func begun(panel: Bool) {
        if has("helper-wont-start") { log(["event": "worker", "message": "EXIT 12"]); log(["event": "controller-exit", "code": 3]); return }
        view.helper = true; log(["event": "worker", "message": "READY"]); log(["event": "worker-ready", "homeEnabled": true])
        log(view.paired ? ["event": "screen-watch-connected"] : ["event": "screen-watch-unavailable", "reason": "missing-pairing-key"])
        if !panel { view.screen = "gallery" }
    }
    private func helperEnded(_ code: Int) { view.helper = false; log(["event": "controller-exit", "code": code]) }
    private func paired() { view.paired = true; log(["event": "manual-pair-screen", "state": "paired"], timed: false); view.helper ? (view.screen = "gallery") : begun(panel: false) }

    private func tick() {
        let up = "\(Int(Date().timeIntervalSince(booted)) - 1).00 0.00\n"; if up != uptime { uptime = up; try? up.write(to: file("proc/uptime"), atomically: true, encoding: .utf8) }
        if let r = restartAt, Date() >= r { restartAt = nil; cut = false; if view.screen == "restarting" { view.screen = "lg-home"; if comesBack { comesBack = false; begun(panel: false) } }; connect() }
        for f in ((try? fm.contentsOfDirectory(atPath: file("inbox").path)) ?? []).filter({ !$0.hasSuffix(".part") }).sorted() {
            let u = file("inbox/" + f); let j = (try? Data(contentsOf: u)).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any] ?? [:]; try? fm.removeItem(at: u)
            if j["drop"] != nil { cut = true; connect(); view.troubles.removeAll { $0 == "drop" }; restartAt = Date().addingTimeInterval(quick ? 0.5 : 6) }
            if j["removed"] as? String == Self.homeID, view.screen == "gallery" { view.screen = "lg-home" }
            if j["launch"] as? String == Self.homeID {
                view.screen = "gallery"
                if let t = (j["params"] as? [String: Any])?["town"] as? [String: Any], let n = t["name"] as? String, let la = t["lat"] as? Double, let lo = t["lon"] as? Double, let z = t["tz"] as? String { view.townLaunches += 1; view.town = "\(n) \(la) \(lo) \(z)" }
            }
            if j["launch"] as? String == Self.helperID {
                let p = j["params"] as? [String: Any] ?? [:]
                if p["nativeHomePairingScreen"] != nil {
                    view.screen = "pairing"; log(["event": "manual-pair-screen", "state": "visible"], timed: false)
                    log(["event": "manual-pair-screen", "state": has("pair-unavailable") ? "unavailable" : "ready"], timed: false)
                } else if p["nativeHomeStart"] != nil, !view.helper { begun(panel: p["nativeHomePanel"] != nil) }
            }
        }
        let c = state.appendingPathComponent("control.json")
        if view.helper, !has("helper-wont-stop"), let t = try? String(contentsOf: c), t.contains("\"stop\"") { helperEnded(0) }
        let h = installed(Self.homeID), k = installed(Self.helperID)
        if h != view.hasHome { view.hasHome = h }; if k != view.hasHelper { view.hasHelper = k }
    }
}

// MARK: Sockets

/// Process.waitUntilExit can wait for ever away from the main thread when the program is already gone.
private func ended(_ p: Process) { let end = Date().addingTimeInterval(5); while p.isRunning, Date() < end { usleep(5_000) } }

private func local(_ port: UInt16) -> sockaddr_in {
    var a = sockaddr_in(); a.sin_len = 16; a.sin_family = sa_family_t(AF_INET); a.sin_port = port.bigEndian; a.sin_addr.s_addr = inet_addr("127.0.0.1"); return a
}
private func bound(_ port: UInt16, udp: Bool) -> Int32 {
    let fd = socket(AF_INET, udp ? SOCK_DGRAM : SOCK_STREAM, 0); var one: Int32 = 1, a = local(port)
    setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, 4); setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &one, 4); _ = fcntl(fd, F_SETFD, FD_CLOEXEC)
    let r = withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(fd, $0, 16) } }
    if r != 0 { close(fd); return -1 }
    return fd
}
private func freePort(udp: Bool = false) -> UInt16 {
    let fd = bound(0, udp: udp); defer { close(fd) }
    var a = sockaddr_in(), n = socklen_t(16)
    withUnsafeMutablePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { _ = getsockname(fd, $0, &n) } }
    return UInt16(bigEndian: a.sin_port)
}

final class Listener {
    private let fd: Int32; private var on = true
    init(_ port: UInt16, _ reply: @escaping () -> String?) {
        fd = bound(port, udp: false); listen(fd, 32); let fd = self.fd
        Thread.detachNewThread { [weak self] in
            while true {
                let c = accept(fd, nil, nil); if c < 0 { return }
                if self?.on != true { close(c); return }
                if let r = reply() { var b = [UInt8](repeating: 0, count: 2048); _ = read(c, &b, 2048); let o = Array(r.utf8); _ = write(c, o, o.count) }
                close(c)
            }
        }
    }
    func stop() { on = false; shutdown(fd, SHUT_RDWR); close(fd) }
}

final class Answer {
    private let fd: Int32
    init(_ port: UInt16, _ model: @escaping () -> String) {
        fd = bound(port, udp: true); let fd = self.fd
        Thread.detachNewThread {
            var b = [UInt8](repeating: 0, count: 2048)
            while true {
                var from = sockaddr_in(), n = socklen_t(16)
                let r = withUnsafeMutablePointer(to: &from) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { recvfrom(fd, &b, 2048, 0, $0, &n) } }
                if r <= 0 { return }
                let o = Array("HTTP/1.1 200 OK\r\nST: urn:lge-com:service:webos-second-screen:1\r\nSERVER: WebOS/4.1.0 UPnP/1.0\r\nDLNADeviceName.lge.com: %5bLG%5d%20webOS%20TV%20\(model())\r\n\r\n".utf8)
                withUnsafePointer(to: &from) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { _ = sendto(fd, o, o.count, 0, $0, n) } }
            }
        }
    }
    func stop() { shutdown(fd, SHUT_RDWR); close(fd) }
}
