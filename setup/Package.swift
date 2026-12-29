// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "PicturelightSetup",
    platforms: [.macOS(.v12)],
    targets: [
        .target(name: "SetupKit"),
        .target(name: "SetupUI", dependencies: ["SetupKit"]),
        .target(name: "PretendTV", dependencies: ["SetupKit"]),
        .executableTarget(name: "SetupApp", dependencies: ["SetupKit", "SetupUI"]),
        // Never part of the app people get: the television made of parts, its shell, and the app that shows both.
        .executableTarget(name: "PretendShell"),
        .executableTarget(name: "PracticeApp", dependencies: ["SetupKit", "SetupUI", "PretendTV"]),
        .testTarget(name: "SetupTests", dependencies: ["SetupKit", "SetupUI", "PretendTV", "PretendShell"]),
    ]
)
