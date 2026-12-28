import AppKit
import SetupKit
import SetupUI

let resources = Bundle.main.resourceURL!, host = AppHost.shared
var window: SetupWindow?
host.start = {
    let flow = Flow(net: Net(Ports()), vault: Vault(), packages: resources.appendingPathComponent("packages"))
    window = SetupWindow(flow: flow, screens: resources.appendingPathComponent("screens")); host.flow = flow
    window!.page.window.center(); window!.page.window.makeKeyAndOrderFront(nil)
}
host.run()
