import Foundation

/// Where things are on an LG television. The pretend TV has the same things at other numbers.
public struct Ports {
    public var ssh: UInt16 = 9922            // Developer Mode's door (LG's CLI guide)
    public var key: UInt16 = 9991            // Key Server, serving /webos_rsa (LG's open-source webOS CLI)
    public var remote: [UInt16] = [3001, 3000] // LG's remote control, open whenever the TV is on
    public var searchHost = "239.255.255.250"
    public var searchPort: UInt16 = 1900
    public var user = "prisoner"
    public var pretend = false
    public var pretendBlocked: () -> Bool = { false }
    public init() {}
}

/// Something went wrong that the person can do something about. The words for each code are in screens/words.js.
public struct Trouble: Error, Equatable {
    public var code: String
    public var detail: String?
    public init(_ code: String, _ detail: String? = nil) { self.code = code; self.detail = detail }
}

/// One piece of work that can be called off. Calling it off also ends any program it started.
public final class Turn {
    private let lock = NSLock()
    private var off = false
    private var process: Process?
    public init() {}
    public var cancelled: Bool { lock.lock(); defer { lock.unlock() }; return off }
    public func cancel() {
        lock.lock(); off = true; let p = process; lock.unlock()
        if let p = p, p.isRunning { p.terminate() }
    }
    func own(_ p: Process?) { lock.lock(); process = p; lock.unlock() }
    public func check() throws { if cancelled { throw Trouble("cancelled") } }
    /// Waits, but not after being called off.
    public func pause(_ seconds: Double) throws {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end { try check(); usleep(50_000) }
    }
}

public struct Found: Codable, Equatable {
    public var address: String
    public var name: String
    public var model: String?
}

public final class Net {
    public enum Reach { case open, refused, silent }
    public let ports: Ports
    public init(_ ports: Ports) { self.ports = ports }

    /// Only an address inside a home. This app has no business anywhere else.
    public func isHome(_ s: String) -> Bool {
        let p = s.split(separator: ".", omittingEmptySubsequences: false)
        guard p.count == 4 else { return false }
        var n: [Int] = []
        for x in p {
            guard !x.isEmpty, x.count <= 3, x.allSatisfy({ $0.isASCII && $0.isNumber }), let v = Int(x), v < 256, String(v) == x else { return false }
            n.append(v)
        }
        if n[0] == 127 { return ports.pretend }
        if n[3] == 0 || n[3] == 255 { return false }
        return n[0] == 10 || (n[0] == 172 && (16...31).contains(n[1])) || (n[0] == 192 && n[1] == 168) || (n[0] == 169 && n[1] == 254)
    }

    private func sockaddr(_ host: String, _ port: UInt16) -> sockaddr_in {
        var a = sockaddr_in()
        a.sin_len = UInt8(MemoryLayout<sockaddr_in>.size); a.sin_family = sa_family_t(AF_INET)
        a.sin_port = port.bigEndian; inet_pton(AF_INET, host, &a.sin_addr)
        return a
    }

    private func connect(_ host: String, _ port: UInt16, _ timeout: Double) -> (fd: Int32, reach: Reach) {
        let fd = socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else { return (-1, .silent) }
        _ = fcntl(fd, F_SETFL, O_NONBLOCK)
        var one: Int32 = 1; setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &one, 4)
        var a = sockaddr(host, port)
        let r = withUnsafePointer(to: &a) { $0.withMemoryRebound(to: Darwin.sockaddr.self, capacity: 1) { Darwin.connect(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) } }
        var err: Int32 = r == 0 ? 0 : errno
        if err == EINPROGRESS {
            var p = pollfd(fd: fd, events: Int16(POLLOUT), revents: 0)
            if poll(&p, 1, Int32(timeout * 1000)) <= 0 { close(fd); return (-1, .silent) }
            var size = socklen_t(4); getsockopt(fd, SOL_SOCKET, SO_ERROR, &err, &size)
        }
        if err == 0 { return (fd, .open) }
        close(fd)
        return (-1, err == ECONNREFUSED || err == ECONNRESET ? .refused : .silent)
    }

    public func knock(_ host: String, _ port: UInt16, timeout: Double = 2.5) -> Reach {
        guard isHome(host) else { return .silent }
        let c = connect(host, port, timeout)
        if c.fd >= 0 { close(c.fd) }
        return c.reach
    }

    /// A plain HTTP read, small and direct. nil when nothing answers.
    public func get(_ host: String, _ port: UInt16, _ path: String, timeout: Double = 4) -> String? {
        guard isHome(host) else { return nil }
        let c = connect(host, port, timeout)
        guard c.fd >= 0 else { return nil }
        defer { close(c.fd) }
        let ask = Array("GET \(path) HTTP/1.0\r\nHost: \(host):\(port)\r\nConnection: close\r\n\r\n".utf8)
        guard write(c.fd, ask, ask.count) == ask.count else { return nil }
        var got = Data(), buf = [UInt8](repeating: 0, count: 8192)
        let end = Date().addingTimeInterval(timeout)
        while got.count < 65536, Date() < end {
            var p = pollfd(fd: c.fd, events: Int16(POLLIN), revents: 0)
            if poll(&p, 1, 500) == 0 { continue }
            let n = read(c.fd, &buf, buf.count)
            if n <= 0 { break }
            got.append(contentsOf: buf[0..<n])
        }
        guard let all = String(data: got, encoding: .utf8), let gap = all.range(of: "\r\n\r\n"),
              all.hasPrefix("HTTP/1."), all.prefix(16).contains(" 200") else { return nil }
        return String(all[gap.upperBound...])
    }

    /// This Mac's own addresses on home networks.
    func ownAddresses() -> [String] {
        var out: [String] = [], list: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&list) == 0 else { return [] }
        defer { freeifaddrs(list) }
        var at = list
        while let i = at {
            at = i.pointee.ifa_next
            guard let a = i.pointee.ifa_addr, a.pointee.sa_family == sa_family_t(AF_INET), Int32(i.pointee.ifa_flags) & IFF_UP != 0 else { continue }
            var name = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            getnameinfo(a, socklen_t(a.pointee.sa_len), &name, socklen_t(name.count), nil, 0, NI_NUMERICHOST)
            let s = String(cString: name)
            if isHome(s), !s.hasPrefix("127."), !s.hasPrefix("169.254.") { out.append(s) }
        }
        return out
    }

    /// Asks the network which televisions there are. macOS does not say when it has forbidden this; the sends just fail.
    public func search(_ turn: Turn, seconds: Double = 4) throws -> [Found] {
        if ports.pretendBlocked() { throw Trouble("local-network-blocked") }
        let mine = ports.pretend ? ["127.0.0.1"] : ownAddresses()
        guard !mine.isEmpty else { throw Trouble("no-network") }
        var socks: [Int32] = [], sent = false, refused = false
        defer { socks.forEach { close($0) } }
        var to = sockaddr(ports.searchHost, ports.searchPort)
        let kinds = ["urn:lge-com:service:webos-second-screen:1", "urn:schemas-upnp-org:device:MediaRenderer:1"]
        for own in mine {
            let fd = socket(AF_INET, SOCK_DGRAM, 0)
            guard fd >= 0 else { continue }
            _ = fcntl(fd, F_SETFL, O_NONBLOCK); socks.append(fd)
            if !ports.pretend { var a = in_addr(); inet_pton(AF_INET, own, &a); setsockopt(fd, IPPROTO_IP, IP_MULTICAST_IF, &a, socklen_t(MemoryLayout<in_addr>.size)) }
        }
        func ask() {
            for fd in socks { for k in kinds {
                let m = Array("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: \(k)\r\n\r\n".utf8)
                let r = withUnsafePointer(to: &to) { $0.withMemoryRebound(to: Darwin.sockaddr.self, capacity: 1) { sendto(fd, m, m.count, 0, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) } }
                if r > 0 { sent = true } else if errno == EHOSTUNREACH || errno == EPERM { refused = true }
            } }
        }
        var found: [String: Found] = [:], buf = [UInt8](repeating: 0, count: 4096)
        let start = Date(), seconds = ports.pretend ? min(seconds, 1.2) : seconds; var asked = 0
        while Date().timeIntervalSince(start) < seconds {
            try turn.check()
            if Date().timeIntervalSince(start) >= Double(asked) { asked += 1; if asked <= 3 { ask() } }
            for fd in socks {
                var from = sockaddr_in(), size = socklen_t(MemoryLayout<sockaddr_in>.size)
                let n = withUnsafeMutablePointer(to: &from) { $0.withMemoryRebound(to: Darwin.sockaddr.self, capacity: 1) { recvfrom(fd, &buf, buf.count, 0, $0, &size) } }
                guard n > 0 else { continue }
                var host = [CChar](repeating: 0, count: 16); inet_ntop(AF_INET, &from.sin_addr, &host, 16)
                let ip = String(cString: host), text = String(decoding: buf[0..<n], as: UTF8.self)
                if isHome(ip), let name = Net.lgName(text) { if found[ip] == nil || found[ip]!.model == nil { found[ip] = Found(address: ip, name: name.0, model: name.1) } }
            }
            usleep(40_000)
        }
        if !sent && refused { throw Trouble("local-network-blocked") }
        if found.isEmpty && !ports.pretend { try sweep(mine, turn).forEach { found[$0] = Found(address: $0, name: "LG TV", model: nil) } }
        return found.values.sorted { $0.address.compare($1.address, options: .numeric) == .orderedAscending }
    }

    /// Many home routers swallow the question above, so look at each neighbor for LG's remote control as well.
    private func sweep(_ mine: [String], _ turn: Turn) throws -> [String] {
        var out: [String] = []; let lock = NSLock()
        for net in Set(mine.map { $0.split(separator: ".").prefix(3).joined(separator: ".") }) {
            DispatchQueue.concurrentPerform(iterations: 254) { i in
                let ip = "\(net).\(i + 1)"
                if turn.cancelled || mine.contains(ip) { return }
                if knock(ip, 3001, timeout: 0.7) == .open, knock(ip, 3000, timeout: 0.7) != .silent { lock.lock(); out.append(ip); lock.unlock() }
            }
        }
        try turn.check()
        return out
    }

    /// The name and model in a television's answer, or nil when it is not an LG television.
    static func lgName(_ reply: String) -> (String, String?)? {
        var name = ""
        for line in reply.components(separatedBy: "\r\n") {
            guard let c = line.firstIndex(of: ":") else { continue }
            if line[..<c].lowercased() == "dlnadevicename.lge.com" { name = line[line.index(after: c)...].trimmingCharacters(in: .whitespaces).removingPercentEncoding ?? "" }
        }
        let low = reply.lowercased()
        guard low.contains("webos") || !name.isEmpty else { return nil }
        // Never trust a neighbor's text with more than a short, plain name.
        let plain = String(name.unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) || " []-_.'’()".unicodeScalars.contains($0) }.map(Character.init).prefix(60))
        let model = plain.split(separator: " ").last.map(String.init).flatMap { $0.count > 5 && $0.contains(where: \.isNumber) && $0.contains(where: \.isLetter) ? $0 : nil }
        let short = plain.replacingOccurrences(of: "[LG]", with: "").trimmingCharacters(in: .whitespaces)
        return (short.isEmpty ? "LG TV" : short.lowercased().hasPrefix("webos") ? "LG TV" : short, model)
    }

    /// Why the television's door does not answer, as well as can be told from outside.
    public func reason(_ host: String) -> String {
        if knock(host, ports.ssh) == .open { return "dropped" }
        let r = ports.remote.map { knock(host, $0) }
        if r.contains(.open) { return "developer-mode-off" }
        if ports.pretendBlocked() || blocked() { return "local-network-blocked" }
        return r.contains(.refused) && !ports.pretend ? "not-a-tv" : "asleep" // a closed port on this Mac always says no
    }

    private func blocked() -> Bool {
        if ports.pretend { return false }
        let fd = socket(AF_INET, SOCK_DGRAM, 0); defer { close(fd) }
        var to = sockaddr(ports.searchHost, ports.searchPort); let m: [UInt8] = [13, 10]
        let r = withUnsafePointer(to: &to) { $0.withMemoryRebound(to: Darwin.sockaddr.self, capacity: 1) { sendto(fd, m, m.count, 0, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) } }
        return r < 0 && (errno == EHOSTUNREACH || errno == EPERM) && !ownAddresses().isEmpty
    }
}
