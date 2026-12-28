import AppKit
import SetupKit
import WebKit

/// A window that shows one local page, tells it what is true, and passes on what is pressed.
public final class PageWindow: NSObject, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
    public let window: NSWindow
    public let web: WKWebView
    public var pressed: ((String, String) -> Void)?
    public var closed: (() -> Void)?
    private var ready = false, waiting: String?

    /// Keeps the controller from holding this window for ever.
    private final class Relay: NSObject, WKScriptMessageHandler {
        weak var to: PageWindow?
        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.userContentController(c, didReceive: m) }
    }

    public init(title: String, page: URL, size: NSSize, least: NSSize) {
        let conf = WKWebViewConfiguration(), relay = Relay()
        conf.websiteDataStore = .nonPersistent()
        conf.userContentController.add(relay, name: "setup")
        web = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: conf)
        window = NSWindow(contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        super.init()
        relay.to = self
        web.navigationDelegate = self; web.setValue(false, forKey: "drawsBackground")
        window.title = title; window.titlebarAppearsTransparent = true; window.titleVisibility = .hidden; window.isMovableByWindowBackground = true
        window.contentMinSize = least; window.contentView = web; window.isReleasedWhenClosed = false; window.delegate = self
        window.backgroundColor = NSColor(name: nil) { $0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? NSColor(srgbRed: 0.125, green: 0.114, blue: 0.102, alpha: 1) : NSColor(srgbRed: 0.91, green: 0.886, blue: 0.847, alpha: 1) }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    public func show<T: Encodable>(_ what: T) {
        guard let d = try? JSONEncoder().encode(what) else { return }
        // U+2028 and U+2029 may stand in JSON but not in every script.
        let s = String(decoding: d, as: UTF8.self).replacingOccurrences(of: "\u{2028}", with: " ").replacingOccurrences(of: "\u{2029}", with: " ")
        if ready { web.evaluateJavaScript("render(\(s))") } else { waiting = s }
    }

    public func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, let b = m.body as? [String: Any], let act = b["act"] as? String else { return }
        if act == "ready" { ready = true; if let w = waiting { waiting = nil; web.evaluateJavaScript("render(\(w))") }; return }
        pressed?(act, b["value"] as? String ?? "")
    }

    /// The page never goes anywhere. Links open in the person's browser, and only the ones this app knows.
    public func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(a.request.url?.isFileURL == true && a.navigationType == .other ? .allow : .cancel)
    }
    public func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { NSLog("Gallery Home Setup: a page did not load") }
    public func windowWillClose(_ n: Notification) { closed?() }
}

/// The setup window, joined to the flow behind it.
public final class SetupWindow {
    public let page: PageWindow, flow: Flow
    public init(flow: Flow, screens: URL) {
        self.flow = flow
        page = PageWindow(title: "Gallery Home Setup", page: screens.appendingPathComponent("index.html"), size: NSSize(width: 1160, height: 740), least: NSSize(width: 940, height: 640))
        flow.changed = { [weak page] in page?.show($0) }
        flow.open = { NSWorkspace.shared.open($0) }
        flow.save = { [weak page] name, text, done in
            guard let w = page?.window else { return }
            let p = NSSavePanel(); p.nameFieldStringValue = name; p.canCreateDirectories = true
            p.beginSheetModal(for: w) { r in
                guard r == .OK, let u = p.url else { return }
                do { try Data(text.utf8).write(to: u, options: .atomic); done(); NSWorkspace.shared.activateFileViewerSelecting([u]) } catch { NSAlert(error: error).beginSheetModal(for: w) }
            }
        }
        flow.quit = { NSApp.terminate(nil) }
        page.pressed = { [weak flow] in flow?.act($0, $1) }
        page.show(flow.look)
    }
}

/// What both apps do at the start and the end.
public final class AppHost: NSObject, NSApplicationDelegate {
    public static let shared = AppHost()
    public var flow: Flow?, start: (() -> Void)?, stop: (() -> Void)?

    public func run() {
        signal(SIGPIPE, SIG_IGN)
        let app = NSApplication.shared; app.delegate = self; app.setActivationPolicy(.regular)
        let bar = NSMenu(), first = NSMenuItem(), edit = NSMenuItem(), menu = NSMenu(), em = NSMenu(title: "Edit"); bar.addItem(first); bar.addItem(edit)
        let name = Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "Gallery Home Setup"
        menu.addItem(withTitle: "Hide \(name)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h"); menu.addItem(.separator())
        menu.addItem(withTitle: "Quit \(name)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"); first.submenu = menu
        for (t, a, k) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] { em.addItem(withTitle: t, action: Selector((a)), keyEquivalent: k) }
        edit.submenu = em; app.mainMenu = bar
        app.run()
    }
    public func applicationDidFinishLaunching(_ n: Notification) { start?(); NSApp.activate(ignoringOtherApps: true) }
    public func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }
    public func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply {
        guard flow?.installing == true else { return .terminateNow }
        let q = NSAlert(); q.messageText = "Stop half way?"; q.informativeText = "Nothing on the TV breaks. Open this app again to carry on."
        q.addButton(withTitle: "Keep Going"); q.addButton(withTitle: "Stop")
        return q.runModal() == .alertFirstButtonReturn ? .terminateCancel : .terminateNow
    }
    public func applicationWillTerminate(_ n: Notification) { stop?() }
}
