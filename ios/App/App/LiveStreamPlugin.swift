import Capacitor
import UIKit

/// The app's web view. Same as Capacitor's own, plus the plugins that live in
/// the app itself (npx cap sync only finds the ones in node_modules).
/// Main.storyboard uses this class.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(LiveStreamPlugin())
    }
}

/// "Go live from this phone" in the share sheet: opens the camera screen.
@objc(LiveStreamPlugin)
public class LiveStreamPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveStreamPlugin"
    public let jsName = "LiveStream"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)
    ]

    @objc func open(_ call: CAPPluginCall) {
        guard let url = liveStreamOverlayURL(call.getString("overlayUrl")) else {
            call.reject("Not a stream overlay link")
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let host = self?.bridge?.viewController else {
                call.reject("The app isn't ready")
                return
            }
            if host.presentedViewController is LiveStreamViewController {
                call.resolve()
                return
            }
            guard host.presentedViewController == nil else {
                call.reject("Another screen is open")
                return
            }
            LiveStreamViewController.open(overlayURL: url, from: host)
            call.resolve()
        }
    }
}
