// Safari's own engine takes HEIC photos through the phone page.   Used by safari.js.   webkit <address with code> <photo>...
import AppKit
import WebKit
class Watcher: NSObject, WKUIDelegate, WKNavigationDelegate {
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping ([URL]?) -> Void) { done(CommandLine.arguments.dropFirst(2).map { URL(fileURLWithPath: $0) }) }
}
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let watcher = Watcher(), view = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844)); view.uiDelegate = watcher
view.load(URLRequest(url: URL(string: CommandLine.arguments[1])!)); let from = Date(); var clicked = false
Timer.scheduledTimer(withTimeInterval: 0.3, repeats: true) { _ in
  if Date().timeIntervalSince(from) > 60 { print("too long"); exit(1) }
  if !clicked { view.evaluateJavaScript("!document.getElementById('in').hidden") { r, _ in if r as? Bool == true && !clicked { clicked = true; view.evaluateJavaScript("document.getElementById('files').click()") } } }
  else { view.evaluateJavaScript("document.getElementById('going').hidden?document.getElementById('said').textContent:''") { r, _ in if let s = r as? String, !s.isEmpty { print(s); exit(0) } } }
}
app.run()
