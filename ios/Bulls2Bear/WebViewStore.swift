import Foundation
import UIKit
import WebKit

/// A window opened by the page (for example a Razorpay bank-verification popup), shown as a sheet.
struct PopupItem: Identifiable {
    let id = UUID()
    let webView: WKWebView
}

/// Owns one tab's web view: loading, progress, offline state, link routing and popups.
@MainActor
final class WebViewStore: NSObject, ObservableObject {
    let tab: AppTab
    let webView: WKWebView

    @Published var progress: Double = 0
    @Published var isLoading = false
    @Published var canGoBack = false
    @Published var isOffline = false
    @Published var popup: PopupItem?

    private var observations: [NSKeyValueObservation] = []
    private var didInitialLoad = false
    private var sessionKnown = false
    private var loadedSession: String?
    private let popupDelegate = PopupNavigationDelegate()

    /// All tabs share one process pool and the default data store, so a login in one tab applies to all.
    private static let processPool = WKProcessPool()

    private static func makeConfiguration() -> WKWebViewConfiguration {
        let config = WKWebViewConfiguration()
        config.processPool = processPool
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = [] // let Shorts autoplay
        // The website hides its own header/footer when it sees "bulls2bearApp".
        config.applicationNameForUserAgent = "Mobile/15E148 bulls2bearApp/\(AppConfig.version)"
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        return config
    }

    init(tab: AppTab) {
        self.tab = tab
        self.webView = WKWebView(frame: .zero, configuration: Self.makeConfiguration())
        super.init()

        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true // swipe from the left edge to go back
        webView.isOpaque = false
        webView.backgroundColor = .systemBackground
        webView.scrollView.backgroundColor = .systemBackground

        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(pullToRefresh), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        observations = [
            webView.observe(\.estimatedProgress, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.progress = self?.webView.estimatedProgress ?? 0 }
            },
            webView.observe(\.isLoading, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.isLoading = self?.webView.isLoading ?? false }
            },
            webView.observe(\.canGoBack, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.canGoBack = self?.webView.canGoBack ?? false }
            },
        ]
    }

    // MARK: Loading

    func loadIfNeeded() {
        guard !didInitialLoad else { return }
        didInitialLoad = true
        load(tab.path)
    }

    func load(_ path: String) {
        didInitialLoad = true
        isOffline = false
        webView.load(URLRequest(url: AppConfig.url(path)))
    }

    /// Back to this tab's first page (tapping the logo or the selected tab again).
    func goHome() { load(tab.path) }

    func reload() {
        isOffline = false
        if webView.url == nil { load(tab.path) } else { webView.reload() }
    }

    func reloadIfLoaded() {
        if webView.url != nil { webView.reload() }
    }

    @objc private func pullToRefresh() {
        reload()
    }

    /// If the user logged in or out in another tab, refresh this one so it shows the right state.
    func refreshIfSessionChanged() {
        guard sessionKnown else { return }
        webView.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] cookies in
            let current = cookies.first(where: { $0.name == "b2b_session" })?.value
            Task { @MainActor in
                guard let self else { return }
                if current != self.loadedSession { self.webView.reload() }
            }
        }
    }

    private func rememberSession() {
        webView.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] cookies in
            let current = cookies.first(where: { $0.name == "b2b_session" })?.value
            Task { @MainActor in
                self?.loadedSession = current
                self?.sessionKnown = true
            }
        }
    }

    private func endRefreshing() {
        webView.scrollView.refreshControl?.endRefreshing()
    }

    // MARK: Opening things outside the app

    static func openExternally(_ url: URL) {
        UIApplication.shared.open(url, options: [:]) { opened in
            guard !opened, url.scheme?.lowercased() == "upi" else { return }
            Task { @MainActor in
                presentAlert(title: "No UPI app found", message: "Please choose another payment method.")
            }
        }
    }

    static func presentAlert(title: String?, message: String, actions: [UIAlertAction]? = nil) {
        guard let presenter = UIApplication.shared.topViewController else { return }
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        (actions ?? [UIAlertAction(title: "OK", style: .default)]).forEach(alert.addAction)
        presenter.present(alert, animated: true)
    }
}

// MARK: - Navigation

extension WebViewStore: WKNavigationDelegate {
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.allow); return }
        let scheme = url.scheme?.lowercased() ?? ""

        switch scheme {
        case "http", "https":
            let isMainFrame = navigationAction.targetFrame?.isMainFrame ?? true
            if !isMainFrame || AppConfig.opensInApp(url) {
                decisionHandler(.allow)
            } else {
                Self.openExternally(url) // other websites open in Safari
                decisionHandler(.cancel)
            }
        case "about", "blob", "data", "javascript":
            decisionHandler(.allow)
        default:
            Self.openExternally(url) // upi:, tel:, mailto:, whatsapp: …
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        isOffline = false
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        endRefreshing()
        rememberSession()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        handle(error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        handle(error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    private func handle(_ error: Error) {
        endRefreshing()
        let nsError = error as NSError
        if nsError.domain == NSURLErrorDomain && nsError.code == NSURLErrorCancelled { return }
        if nsError.domain == "WebKitErrorDomain" && nsError.code == 102 { return } // load interrupted by our own redirect
        let offlineCodes: Set<Int> = [
            NSURLErrorNotConnectedToInternet, NSURLErrorNetworkConnectionLost, NSURLErrorTimedOut,
            NSURLErrorCannotFindHost, NSURLErrorCannotConnectToHost, NSURLErrorDNSLookupFailed,
            NSURLErrorInternationalRoamingOff, NSURLErrorDataNotAllowed,
        ]
        if nsError.domain == NSURLErrorDomain && offlineCodes.contains(nsError.code) {
            isOffline = true
        }
    }
}

// MARK: - Popups and JavaScript dialogs

extension WebViewStore: WKUIDelegate {
    func webView(_ webView: WKWebView,
                 createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url,
           ["http", "https"].contains(url.scheme?.lowercased() ?? ""),
           !AppConfig.opensInApp(url) {
            Self.openExternally(url) // e.g. "Follow us" links
            return nil
        }
        // Payment popups (bank verification etc.) open in a sheet on top of the page.
        let popupView = WKWebView(frame: .zero, configuration: configuration)
        popupView.navigationDelegate = popupDelegate
        popupView.uiDelegate = self
        popup = PopupItem(webView: popupView)
        return popupView
    }

    func webViewDidClose(_ webView: WKWebView) {
        if popup?.webView === webView { popup = nil }
    }

    func webView(_ webView: WKWebView,
                 runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping () -> Void) {
        guard UIApplication.shared.topViewController != nil else { completionHandler(); return }
        Self.presentAlert(title: nil, message: message, actions: [
            UIAlertAction(title: "OK", style: .default) { _ in completionHandler() },
        ])
    }

    func webView(_ webView: WKWebView,
                 runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (Bool) -> Void) {
        guard UIApplication.shared.topViewController != nil else { completionHandler(false); return }
        Self.presentAlert(title: nil, message: message, actions: [
            UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) },
            UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) },
        ])
    }
}

/// Popups (payment/bank pages) may visit any https site; other schemes go to the right app.
final class PopupNavigationDelegate: NSObject, WKNavigationDelegate {
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.allow); return }
        switch url.scheme?.lowercased() ?? "" {
        case "http", "https", "about", "blob", "data", "javascript":
            decisionHandler(.allow)
        default:
            Task { @MainActor in WebViewStore.openExternally(url) }
            decisionHandler(.cancel)
        }
    }
}

extension UIApplication {
    /// The view controller currently on screen, for presenting alerts.
    var topViewController: UIViewController? {
        let scenes = connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first
        let window = scene?.windows.first(where: { $0.isKeyWindow }) ?? scene?.windows.first
        var top = window?.rootViewController
        while let presented = top?.presentedViewController { top = presented }
        return top
    }
}
