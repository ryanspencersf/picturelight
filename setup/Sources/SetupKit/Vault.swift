import Foundation

/// The one private folder: the television's address, its name, the key that opens it, and the town if one was given.
/// Nothing else is kept, and
/// nothing is ever written to a log. The passphrase is used once, in memory, and is never saved.
public final class Vault {
    public struct Saved: Codable, Equatable {
        public var address: String
        public var name: String
        public var model: String?
    }

    public let folder: URL
    public var keyFile: URL { folder.appendingPathComponent("tv-key") }
    public var hostsFile: URL { folder.appendingPathComponent("known-tv") }
    private var savedFile: URL { folder.appendingPathComponent("tv.json") }
    private var townFile: URL { folder.appendingPathComponent("town.json") }
    public var reminderFile: URL { folder.appendingPathComponent("Keep Picturelight.ics") }

    public init(folder: URL? = nil) {
        self.folder = folder ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Picturelight Setup")
    }

    /// Only this Mac account can open the folder or anything in it.
    public func write(_ data: Data, to file: URL) throws {
        let fm = FileManager.default
        do {
            try fm.createDirectory(at: folder, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            try fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
            try? fm.removeItem(at: file)
            guard fm.createFile(atPath: file.path, contents: data, attributes: [.posixPermissions: 0o600]) else { throw Trouble("cannot-save") }
        } catch { throw Trouble("cannot-save") }
    }

    public var saved: Saved? { (try? Data(contentsOf: savedFile)).flatMap { try? JSONDecoder().decode(Saved.self, from: $0) } }
    public var hasKey: Bool { FileManager.default.fileExists(atPath: keyFile.path) }
    public func remember(_ s: Saved) throws { try write(JSONEncoder().encode(s), to: savedFile) }
    public var town: Town? { (try? Data(contentsOf: townFile)).flatMap { try? JSONDecoder().decode(Town.self, from: $0) } }
    public func remember(_ t: Town) throws { try write(JSONEncoder().encode(t), to: townFile) }
    public func forgetHost() { try? FileManager.default.removeItem(at: hostsFile) }
    public func forget() { try? FileManager.default.removeItem(at: folder) }

    /// Opens the television's locked key with the passphrase and keeps the open copy. ssh-keygen does the work: it reads
    /// every kind of key an LG might use, and a wrong passphrase is told apart from a damaged key.
    public func unlock(_ locked: String, passphrase: String) throws {
        guard locked.contains("PRIVATE KEY-----") else { throw Trouble("key-server-off") }
        let trial = folder.appendingPathComponent("tv-key.new"), ask = folder.appendingPathComponent("ask")
        let fm = FileManager.default
        defer { try? fm.removeItem(at: trial); try? fm.removeItem(at: ask) }
        try write(Data((locked.trimmingCharacters(in: .whitespacesAndNewlines) + "\n").utf8), to: trial)
        try write(Data("#!/bin/sh\nprintf '%s\\n' \"$GALLERY_ASK\"\n".utf8), to: ask) // holds no secret itself
        try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: ask.path)
        let p = Process(), err = Pipe()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/ssh-keygen")
        p.arguments = ["-q", "-p", "-N", "", "-f", trial.path]
        // Handed over in the environment: a passphrase in the arguments would show in the Mac's list of running programs.
        p.environment = ["PATH": "/usr/bin:/bin", "SSH_ASKPASS": ask.path, "SSH_ASKPASS_REQUIRE": "force", "DISPLAY": "none", "GALLERY_ASK": passphrase, "LC_ALL": "C"]
        p.standardInput = FileHandle.nullDevice; p.standardOutput = FileHandle.nullDevice; p.standardError = err
        do { try p.run() } catch { throw Trouble("cannot-save") }
        let said = String(decoding: err.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
        while p.isRunning { usleep(5_000) }
        guard p.terminationStatus == 0, let open = try? Data(contentsOf: trial) else { throw Trouble(said.contains("incorrect passphrase") ? "wrong-passphrase" : "key-damaged") }
        try write(open, to: keyFile)
    }
}
