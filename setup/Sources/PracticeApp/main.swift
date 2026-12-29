// The setup app beside a pretend television. It can reach nothing but this Mac.
import AppKit
import PretendTV
import SetupKit
import SetupUI

let resources = Bundle.main.resourceURL!, host = AppHost.shared
var window: SetupWindow?, set: PageWindow?, tv: PretendTV?
let vault = Vault(folder: FileManager.default.temporaryDirectory.appendingPathComponent("Picturelight Setup practice \(getpid())"))
host.start = {
    let shell = Bundle.main.executableURL!.deletingLastPathComponent().appendingPathComponent("PretendShell"), screens = resources.appendingPathComponent("screens")
    guard let t = try? PretendTV(shell: shell) else { let a = NSAlert(); a.messageText = "The pretend TV did not start"; a.runModal(); return NSApp.terminate(nil) }
    let flow = Flow(net: Net(t.ports), vault: vault, packages: resources.appendingPathComponent("packages"))
    window = SetupWindow(flow: flow, screens: screens); host.flow = flow; tv = t
    let s = PageWindow(title: "The pretend TV", page: screens.appendingPathComponent("tv.html"), size: NSSize(width: 520, height: 740), least: NSSize(width: 420, height: 560)); set = s
    t.changed = { [weak s] in s?.show($0) }; s.pressed = { a, _ in t.press(a) }; s.show(t.now)
    let w = window!.page.window, room = NSScreen.main?.visibleFrame ?? .zero, wide = min(1100, room.width - 540)
    w.setContentSize(NSSize(width: max(940, wide), height: 740)); w.setFrameTopLeftPoint(NSPoint(x: room.minX + 8, y: room.maxY - 20))
    s.window.setFrameTopLeftPoint(NSPoint(x: min(w.frame.maxX + 12, room.maxX - 520), y: room.maxY - 20)); s.window.orderFront(nil); w.makeKeyAndOrderFront(nil)
}
host.stop = { tv?.stop(); vault.forget() }
host.run()
