// What answers inside the pretend TV. sshd runs this for every command; it points the TV's paths at a folder and runs
// the command in dash, the plainest shell on a Mac, as the nearest thing to the TV's own. Called as luna-send-pub it is
// the TV's service bus.
import Foundation

setvbuf(stdout, nil, _IOLBF, 0)
let args = CommandLine.arguments, fm = FileManager.default

func shell() -> Never {
    let root = args.count > 1 ? args[1] : ""
    guard root.contains("pretend-tv"), let asked = ProcessInfo.processInfo.environment["SSH_ORIGINAL_COMMAND"] else { exit(1) }
    var c = asked
    for p in ["/media/developer", "/var/run/nyx", "/proc/"] { c = c.replacingOccurrences(of: p, with: root + p) }
    setenv("PATH", root + "/bin:/bin:/usr/bin:/sbin", 1); setenv("PRETEND_TV", root, 1); unsetenv("SSH_ORIGINAL_COMMAND")
    var argv: [UnsafeMutablePointer<CChar>?] = ["dash", "-c", c].map { strdup($0) } + [nil]
    execv("/bin/dash", &argv); exit(127)
}

guard (args[0] as NSString).lastPathComponent == "luna-send-pub" else { shell() }

let root = ProcessInfo.processInfo.environment["PRETEND_TV"] ?? "", base = root + "/media/developer/apps/usr/palm"
guard !root.isEmpty, let at = args.firstIndex(where: { $0.hasPrefix("luna://") }) else { exit(1) }
let method = args[at].components(separatedBy: "/").suffix(2).joined(separator: "/"), stays = args.contains("-i")
let ask = (args.count > at + 1 ? try? JSONSerialization.jsonObject(with: Data(args[at + 1].utf8)) : nil) as? [String: Any] ?? [:]
let id = ask["id"] as? String ?? "", home = base + "/applications/" + id

func say(_ o: [String: Any]) { print(String(decoding: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), as: UTF8.self)) }
func trouble(_ n: String, once: Bool = false) -> Bool {
    let f = root + "/trouble/" + n
    guard fm.fileExists(atPath: f) else { return false }
    if once { try? fm.removeItem(atPath: f) }
    return true
}
func tell(_ o: [String: Any]) {
    let name = String(format: "%.6f", Date().timeIntervalSince1970) + "-" + UUID().uuidString, f = root + "/inbox/" + name
    try? JSONSerialization.data(withJSONObject: o).write(to: URL(fileURLWithPath: f + ".part")); try? fm.moveItem(atPath: f + ".part", toPath: f)
}
func finish() -> Never { if stays { while readLine() != nil {} }; exit(0) }
func state(_ s: String, _ reason: String? = nil) {
    var d: [String: Any] = ["packageId": id, "state": s]; if let r = reason { d["reason"] = r }
    say(["id": id, "returnValue": true, "statusValue": s == "installed" || s == "removed" ? 30 : 10, "details": d])
}

/// Opens a package the way opkg does: an ar file holding two tar files.
func unpack(_ path: String) -> String? {
    guard let b = fm.contents(atPath: path), b.prefix(8) == Data("!<arch>\n".utf8) else { return "ipk verified failed" }
    var p = 8, data: Data?
    while p + 60 <= b.count {
        let n = String(decoding: b[p..<p + 16], as: UTF8.self).trimmingCharacters(in: .whitespaces)
        guard let size = Int(String(decoding: b[p + 48..<p + 58], as: UTF8.self).trimmingCharacters(in: .whitespaces)), p + 60 + size <= b.count else { return "ipk verified failed" }
        if n == "data.tar.gz" { data = b[(p + 60)..<(p + 60 + size)] }
        p += 60 + size + (size & 1)
    }
    guard let d = data else { return "ipk verified failed" }
    let into = root + "/unpack-" + UUID().uuidString, tar = into + ".tgz"; defer { try? fm.removeItem(atPath: into); try? fm.removeItem(atPath: tar) }
    try? fm.createDirectory(atPath: into, withIntermediateDirectories: true); try? d.write(to: URL(fileURLWithPath: tar))
    let t = Process(); t.executableURL = URL(fileURLWithPath: "/usr/bin/tar"); t.arguments = ["-xzf", tar, "-C", into]; try? t.run(); t.waitUntilExit()
    let new = into + "/usr/palm/applications/" + id
    guard t.terminationStatus == 0, let info = fm.contents(atPath: new + "/appinfo.json"), ((try? JSONSerialization.jsonObject(with: info)) as? [String: Any])?["id"] as? String == id else { return "ipk verified failed" }
    let kept = fm.fileExists(atPath: home + "/state") ? root + "/kept-" + UUID().uuidString : nil
    if let k = kept { try? fm.moveItem(atPath: home + "/state", toPath: k) }
    try? fm.removeItem(atPath: home); try? fm.moveItem(atPath: new, toPath: home)
    if let k = kept { try? fm.removeItem(atPath: home + "/state"); try? fm.moveItem(atPath: k, toPath: home + "/state") }
    let service = "/services/" + id + ".service", newService = into + "/usr/palm" + service
    if fm.fileExists(atPath: newService) { try? fm.removeItem(atPath: base + service); try? fm.moveItem(atPath: newService, toPath: base + service) }
    return nil
}

switch method {
case "systemproperty/getSystemInfo", "com.webos.service.tv.systemproperty/getSystemInfo":
    print(String(decoding: fm.contents(atPath: root + "/info.json") ?? Data("{\"returnValue\":false}".utf8), as: UTF8.self))
case "dev/listApps":
    say(["returnValue": true, "apps": ((try? fm.contentsOfDirectory(atPath: base + "/applications")) ?? []).map { ["id": $0] }])
case "dev/install":
    say(["returnValue": true, "subscribed": true]); state("installing"); usleep(trouble("quick") ? 150_000 : 2_200_000)
    let file = ask["ipkUrl"] as? String ?? ""
    if id == "com.local.nativehome", trouble("drop", once: true) { tell(["drop": true]); sleep(5); exit(1) }
    if id == "com.local.galleryhome", trouble("home-pressed") || trouble("home-pressed-once", once: true) { state("install failed", "FAILED: -102 app is locked"); finish() }
    if trouble("refuse-install") { state("install failed", "FAILED: ipk verified failed"); finish() }
    if let bad = unpack(file) { state("install failed", "FAILED: " + bad); finish() }
    state("installed"); finish()
case "dev/remove":
    say(["returnValue": true, "subscribed": true]); usleep(trouble("quick") ? 100_000 : 1_200_000)
    if trouble("refuse-remove") { state("remove failed", "FAILED: app is running"); finish() }
    tell(["removed": id]); try? fm.removeItem(atPath: home); try? fm.removeItem(atPath: base + "/services/" + id + ".service"); state("removed"); finish()
case "com.webos.applicationManager/launch":
    if !fm.fileExists(atPath: home) { say(["returnValue": false, "errorCode": -101, "errorText": "not exist"]) }
    else { tell(["launch": id, "params": ask["params"] ?? [:]]); say(["returnValue": true]) }
default: say(["returnValue": false, "errorText": "Unknown method"])
}
