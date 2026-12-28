import Foundation

/// What a person can read, then send to someone helping: which TV, which step, which problem, and what the helper wrote.
/// Everything goes in by name from a short list. Whatever is not on the list stays out, and the whole is searched once more.
struct Report {
    struct Step { var at: Date, screen: String, problem: String?, detail: String? }

    /// Words the helper uses about itself. Any other line of its log is only counted.
    private static let events: Set<String> = ["worker", "worker-ready", "controller-start", "controller-exit", "screen-watch-connected", "screen-watch-unavailable", "screen-watch-error", "screen-watch-disconnected",
        "manual-pair-screen", "startup-launch-retry", "startup-wait-power", "worker-startup-timeout", "worker-watchdog", "boot-start-disabled", "boot-start-disable-timeout", "home-launch-failed",
        "presentation-close-failed", "home-warm-requested", "home-warm-result", "ir-home-unconfirmed", "ir-home-retry", "foreground"]

    static func helper(_ all: [Television.Event]) -> [String] {
        guard !all.isEmpty else { return ["The helper has written nothing."] }
        let last = all.map(\.time).max() ?? 0; var other = 0
        let lines: [String] = all.suffix(80).compactMap { e in
            guard events.contains(e.name) else { other += 1; return nil }
            var s = e.time > 0 ? "\(Int((e.time - last) / 1000)) s" : "    "
            s += "  \(e.name)"
            if e.name == "foreground" {
                // What someone watches is nobody's business.
                let id = e.fields["id"] as? String ?? ""
                return s + (id == Television.homeID ? ": Gallery Home" : id.hasPrefix("com.webos.app.home") ? ": LG's Home" : ": some other app")
            }
            for k in ["message", "state", "reason"] { if let v = e.fields[k] as? String, v.range(of: #"^[A-Za-z][A-Za-z_-]{0,30}( [0-9]{1,3})?$"#, options: .regularExpression) != nil { s += ", \(v)" } }
            if let c = e.fields["code"] as? Int, (-999...999).contains(c) { s += ", code \(c)" }
            if let ok = e.fields["ok"] as? Bool { s += ok ? ", ok" : ", not ok" }
            return s
        }
        return lines + (other > 0 ? ["and \(other) more of other kinds, left out"] : [])
    }

    static func write(look: Look, steps: [Step], built: String, extra: [String], helper: [String], hide: [String]) -> String {
        let v = ProcessInfo.processInfo.operatingSystemVersion, start = steps.first?.at ?? Date()
        var s = ["What happened with Gallery Home", "",
                 "This was written by Gallery Home Setup for someone who is helping you. Nothing has been sent: read it first, then send it yourself if you like.",
                 "It leaves out your name, your town, addresses, the key, the passphrase, the TV's serial number, and the names of the apps you use.", "",
                 "THIS APP", "Gallery Home \(look.version), built from \(built)", "macOS \(v.majorVersion).\(v.minorVersion)\(look.pretend ? ", with the pretend TV" : "")", "", "THE TV"]
        if let f = look.facts {
            s += ["Model: \(f.model ?? "it did not say")", "webOS: \(f.release ?? "it did not say")", "Firmware: \(f.firmware ?? "it did not say")", "Free space: \(f.freeKB.map { "\($0 / 1024) MB" } ?? "it did not say")",
                  "Before setup: Home \(f.home), helper \(f.helper), others \(f.others.isEmpty ? "none" : f.others.joined(separator: ", "))"]
        } else { s.append("The app had not got as far as asking it.") }
        s += extra + ["", "WHAT THE APP DID (minutes:seconds)"]
        s += steps.suffix(60).map { x in
            let t = Int(x.at.timeIntervalSince(start)); return String(format: "%d:%02d  ", t / 60, t % 60) + x.screen + (x.problem.map { ", problem: \($0)" } ?? "") + (x.detail.map { " (\($0))" } ?? "")
        }
        s += ["", "WHAT THE HELPER ON THE TV WROTE (seconds before its last line)"] + helper + [""]
        return clean(s.joined(separator: "\n"), hide: hide)
    }

    /// The last look: anything shaped like an address, a key, a serial number or a name we know, whoever wrote it.
    static func clean(_ text: String, hide: [String]) -> String {
        var t = text
        for (rx, with) in [(#"\b\d{1,3}(\.\d{1,3}){3}\b"#, "(address)"), (#"\b([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b"#, "(address)"), (#"[\w.+-]+@[\w-]+\.[\w.-]+"#, "(mail address)"), (#"/Users/[^/\s]+"#, "(a folder)"),
                           (#"\b(?=[0-9A-Fa-f]*\d)[0-9A-Fa-f]{16,}\b"#, "(left out)"), (#"\b\d{3}[A-Z]{4}[A-Z0-9]{4,9}\b"#, "(serial number)"), (#"-----BEGIN[\s\S]*?(-----END[^\n]*|$)"#, "(left out)")] {
            t = t.replacingOccurrences(of: rx, with: with, options: .regularExpression)
        }
        for h in Set(hide) where h.count > 2 { t = t.replacingOccurrences(of: #"(?<!\w)"# + NSRegularExpression.escapedPattern(for: h) + #"(?!\w)"#, with: "(left out)", options: [.regularExpression, .caseInsensitive]) }
        return t
    }
}

extension Television {
    /// Whether the remote the helper needs is there, under the name it looks for, and which Node will run it.
    /// Only LG's own device names are read: a keyboard may be called after its owner.
    func surroundings(turn: Turn) throws -> [String] {
        let r = try run("echo node $(node -v 2>/dev/null || /usr/bin/node -v 2>/dev/null); grep '^N: Name=\"LGE' /proc/bus/input/devices 2>/dev/null; [ -d \(Self.apps)/\(Self.helperID) ] && echo helper-there; [ -d \(Self.apps)/\(Self.homeID) ] && echo home-there; [ -f \(Self.state)/blocked ] && echo blocked; [ -f \(Self.state)/watchdog ] && echo watchdog; echo", turn: turn)
        let lines = r.split(separator: "\n").map(String.init), node = lines.first { $0.hasPrefix("node v") }.map { String($0.dropFirst(5).filter { "v.0123456789".contains($0) }.prefix(16)) }
        let remotes = lines.filter { $0.hasPrefix("N: Name=") }.map { String($0.dropFirst(8).filter { $0.isASCII && ($0.isLetter || $0.isNumber || " -[]".contains($0)) }.prefix(50)) }
        return ["Now: Home \(lines.contains("home-there") ? "there" : "not there"), helper \(lines.contains("helper-there") ? "there" : "not there")" + (lines.contains("blocked") ? ", told to stay off" : "") + (lines.contains("watchdog") ? ", stopped by its own guard" : ""),
                "Node: \(node ?? "it did not say")", "LG remotes it can see: \(remotes.isEmpty ? "it did not say" : remotes.joined(separator: "; "))"]
    }
}
