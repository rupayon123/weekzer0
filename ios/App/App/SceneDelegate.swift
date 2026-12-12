import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var snapshotShield: UIView?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        excludeWebStorageFromBackup()
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        guard let window = window, snapshotShield == nil else { return }

        let shield = UIView(frame: window.bounds)
        shield.backgroundColor = .systemBackground
        shield.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        window.addSubview(shield)
        snapshotShield = shield
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        excludeWebStorageFromBackup()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        snapshotShield?.removeFromSuperview()
        snapshotShield = nil
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    private func excludeWebStorageFromBackup() {
        let files = FileManager.default
        guard let library = files.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }

        var options = URLResourceValues()
        options.isExcludedFromBackup = true
        for name in ["WebKit", "Cookies", "HTTPStorages"] {
            var folder = library.appendingPathComponent(name, isDirectory: true)
            do {
                try files.createDirectory(at: folder, withIntermediateDirectories: true)
                try folder.setResourceValues(options)
            } catch {
                NSLog("RallyRibbon could not exclude a WebView storage directory from backup.")
            }
        }
    }
}
