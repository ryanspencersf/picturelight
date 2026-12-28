import Foundation

/// The person's town, in the terms Home's own search uses (design/town.js): no closer than two decimals, about a kilometer.
public struct Town: Codable, Equatable {
    public var name: String
    public var region: String
    public var lat: Double
    public var lon: Double
    public var tz: String
    public var people: Int
}

/// Finds towns by name or postal code. One question for each press of Search, never one for each letter typed.
public struct TownSearch {
    public var find: (String) throws -> [Town]
    public init(_ find: @escaping (String) throws -> [Town]) { self.find = find }

    /// Open-Meteo's place search: free, no key, one allowance a day for the whole home.
    public static let openMeteo = TownSearch { text in
        let conf = URLSessionConfiguration.ephemeral; conf.timeoutIntervalForRequest = 10; conf.timeoutIntervalForResource = 15
        let session = URLSession(configuration: conf), done = DispatchSemaphore(value: 0); var got: Data?
        defer { session.finishTasksAndInvalidate() }
        session.dataTask(with: address(text)) { d, r, _ in if (r as? HTTPURLResponse)?.statusCode == 200 { got = d }; done.signal() }.resume()
        done.wait()
        guard let d = got, let towns = read(d) else { throw Trouble("town-no-answer") }
        return towns
    }

    /// What the practice app and the tests ask instead. It never leaves this Mac.
    public static let pretend = TownSearch { text in
        if text.lowercased() == "offline" { throw Trouble("town-no-answer") }
        let known = [Town(name: "Springfield", region: "Missouri, United States", lat: 37.22, lon: -93.3, tz: "America/Chicago", people: 169_176),
                     Town(name: "Springfield", region: "Massachusetts, United States", lat: 42.1, lon: -72.59, tz: "America/New_York", people: 153_606),
                     Town(name: "Springfield", region: "Illinois, United States", lat: 39.8, lon: -89.64, tz: "America/Chicago", people: 116_250)]
        // Names that break careless quoting.
        let hard = [Town(name: "L'Aquila", region: "Abruzzo, Italy", lat: 42.35, lon: 13.4, tz: "Europe/Rome", people: 68_503), Town(name: "Coeur d'Alene", region: "Idaho, United States", lat: 47.68, lon: -116.78, tz: "America/Los_Angeles", people: 49_122),
                    Town(name: "São Paulo", region: "Brazil", lat: -23.55, lon: -46.64, tz: "America/Sao_Paulo", people: 12_400_232)].filter { $0.name.lowercased().hasPrefix(text.lowercased()) }
        if !hard.isEmpty { return hard }
        return text == "62701" ? [known[2]] : known.filter { $0.name.lowercased().hasPrefix(text.lowercased()) }
    }

    static func address(_ text: String) -> URL {
        var c = URLComponents(string: "https://geocoding-api.open-meteo.com/v1/search")!
        c.queryItems = [("name", text), ("count", "5"), ("language", "en"), ("format", "json")].map { URLQueryItem(name: $0.0, value: $0.1) }
        c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        return c.url!
    }

    /// nil when it is not an answer at all; empty when there is no such town.
    static func read(_ d: Data) -> [Town]? {
        guard let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], j["error"] == nil else { return nil }
        return (j["results"] as? [[String: Any]] ?? []).compactMap { r in
            guard let n = r["name"] as? String, !n.isEmpty, let la = r["latitude"] as? Double, let lo = r["longitude"] as? Double, abs(la) <= 90, abs(lo) <= 180,
                  let z = r["timezone"] as? String, TimeZone(identifier: z) != nil, (r["feature_code"] as? String ?? "").hasPrefix("PPL") else { return nil }
            let region = [r["admin1"] as? String, r["country"] as? String].compactMap { $0 }.filter { !$0.isEmpty && $0 != n }.joined(separator: ", ")
            return Town(name: String(n.prefix(80)), region: String(region.prefix(120)), lat: (la * 100).rounded() / 100, lon: (lo * 100).rounded() / 100, tz: z, people: r["population"] as? Int ?? 0)
        }
    }
}

extension Television {
    /// Hands the town to Home, by opening it with the town in hand (tv-src/tv-shell.js, `given`; design/town.js, `take`).
    /// Home takes each town once, so a later choice on the TV is never undone. True when the TV accepted the launch.
    /// Home sends nothing back, so nobody may say more than "sent". Only this app's own Home is trusted to know what a town is.
    func hand(_ town: Town, to pack: Packages.Pack, turn: Turn) throws -> Bool {
        guard try has(pack, turn: turn) else { return false }
        try launch(Self.homeID, "{\"over\":false,\"town\":\(try Self.quoted(town))}", turn: turn)
        return true
    }

    /// The town as JSON that is safe between single quotes in a shell: L'Aquila has one of those, São Paulo other letters.
    static func quoted(_ town: Town) throws -> String {
        let e = JSONEncoder(); e.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        return String(decoding: try e.encode(town), as: UTF8.self).utf16.map { $0 == 39 || $0 < 32 || $0 > 126 ? String(format: "\\u%04x", $0) : String(UnicodeScalar($0)!) }.joined()
    }
}
