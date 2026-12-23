import SwiftUI
import WebKit
import Combine

// Runs the web page inside the app: loading, links, downloads, pop-up messages and errors.
@MainActor
final class WebModel: NSObject, ObservableObject {
    @Published var isLoading = false
    @Published var progress: Double = 0
    @Published var canGoBack = false
    @Published var section: AppSection = .home
    @Published var problem: String?
    @Published var notice = ""
    @Published var showNotice = false

    let webView: WKWebView

    private var watchers = Set<AnyCancellable>()
    private var lastAsked: URL = AppSection.home.url
    private var downloadFiles: [ObjectIdentifier: URL] = [:]
    private let lastSectionKey = "lastSection"

    override init() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        // The page can tell it is running inside the app.
        config.applicationNameForUserAgent = "Version/17.0 Mobile/15E148 Safari/604.1 MailMindApp/1.0"
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = .white
        webView.scrollView.backgroundColor = .white
        webView.scrollView.keyboardDismissMode = .interactive

        // Pull down to refresh.
        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(pulledToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        webView.publisher(for: \.isLoading)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] value in self?.isLoading = value }
            .store(in: &watchers)
        webView.publisher(for: \.estimatedProgress)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] value in self?.progress = value }
            .store(in: &watchers)
        webView.publisher(for: \.canGoBack)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] value in self?.canGoBack = value }
            .store(in: &watchers)
        webView.publisher(for: \.url)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] value in self?.pageChanged(to: value) }
            .store(in: &watchers)

        // Open where the person was last time. The first time, open the home page.
        let saved = UserDefaults.standard.string(forKey: lastSectionKey) ?? ""
        let start = AppSection(rawValue: saved) ?? .home
        section = start
        load(start.url)
    }

    // MARK: Moving around

    func show(_ target: AppSection) {
        problem = nil
        load(target.url)
    }

    func goBack() {
        problem = nil
        if webView.canGoBack {
            webView.goBack()
        }
    }

    func retry() {
        problem = nil
        if webView.url != nil {
            webView.reload()
        } else {
            load(lastAsked)
        }
    }

    // A link tapped outside the app, such as the sign-in link in an email.
    func open(link: URL) {
        guard Site.isInside(link) else { return }
        problem = nil
        // A small extra marker makes the page load fresh, so it reads the sign-in code in the link.
        var parts = URLComponents(url: link, resolvingAgainstBaseURL: false)
        var items = parts?.queryItems ?? []
        items.append(URLQueryItem(name: "opened", value: String(Int(Date().timeIntervalSince1970))))
        parts?.queryItems = items
        load(parts?.url ?? link)
    }

    private func load(_ url: URL) {
        lastAsked = url
        webView.load(URLRequest(url: url))
    }

    private func pageChanged(to url: URL?) {
        guard let url = url, Site.isInside(url) else { return }
        let now = AppSection.showing(url)
        if now != section {
            section = now
        }
        UserDefaults.standard.set(now.rawValue, forKey: lastSectionKey)
    }

    @objc private func pulledToRefresh(_ sender: UIRefreshControl) {
        problem = nil
        if webView.url != nil {
            webView.reload()
        } else {
            load(lastAsked)
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 800_000_000)
            sender.endRefreshing()
        }
    }

    // MARK: Helpers

    private func openOutside(_ url: URL) {
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
    }

    private func say(_ text: String) {
        notice = text
        showNotice = true
    }

    private func topController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first
        let window = scene?.windows.first(where: { $0.isKeyWindow }) ?? scene?.windows.first
        var top = window?.rootViewController
        while let next = top?.presentedViewController {
            top = next
        }
        return top
    }

    private func place(_ sheet: UIViewController, on host: UIViewController) {
        // iPad shows these as a pop-up that needs a spot to point at.
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = host.view
            pop.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        host.present(sheet, animated: true, completion: nil)
    }

    private func share(file: URL) {
        guard let host = topController() else {
            say("The file was downloaded, but the share window could not open. Please try again.")
            return
        }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        place(sheet, on: host)
    }

    private func handleFailure(_ error: Error) {
        let info = error as NSError
        // Not real problems: a page load that was replaced by another one, or one that turned into a download.
        if info.domain == NSURLErrorDomain && info.code == NSURLErrorCancelled { return }
        if info.domain == "WebKitErrorDomain" && (info.code == 102 || info.code == 204) { return }
        problem = info.localizedDescription
    }
}

// MARK: - Page loads and links

extension WebModel: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url else {
            return .allow
        }
        if navigationAction.shouldPerformDownload {
            return .download
        }
        let scheme = (url.scheme ?? "").lowercased()
        // Pieces of the page itself.
        if scheme == "about" || scheme == "blob" || scheme == "data" {
            return .allow
        }
        // Phone, email, text message and other apps.
        if scheme != "http" && scheme != "https" {
            openOutside(url)
            return .cancel
        }
        // Something loading inside a frame on the page.
        if let frame = navigationAction.targetFrame, !frame.isMainFrame {
            return .allow
        }
        if Site.isInside(url) {
            return .allow
        }
        // Any other website opens in Safari.
        openOutside(url)
        return .cancel
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        if let http = navigationResponse.response as? HTTPURLResponse,
           let kind = http.value(forHTTPHeaderField: "Content-Disposition"),
           kind.lowercased().hasPrefix("attachment") {
            return .download
        }
        return navigationResponse.canShowMIMEType ? .allow : .download
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        problem = nil
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        handleFailure(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        handleFailure(error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}

// MARK: - Downloads

extension WebModel: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true, attributes: nil)
        } catch {
            return nil
        }
        let name = suggestedFilename.isEmpty ? "MailMind file" : suggestedFilename
        let file = folder.appendingPathComponent(name)
        downloadFiles[ObjectIdentifier(download)] = file
        return file
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloadFiles.removeValue(forKey: ObjectIdentifier(download)) else { return }
        share(file: file)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloadFiles.removeValue(forKey: ObjectIdentifier(download))
        say("The download did not finish. Please try again.")
    }
}

// MARK: - New windows and pop-up messages from the page

extension WebModel: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // A link that wants a new tab: MailMind pages open here, other sites open in Safari.
        if let url = navigationAction.request.url {
            let scheme = (url.scheme ?? "").lowercased()
            // A file the page made itself, such as a print proof, also opens here. Back returns to the page.
            if Site.isInside(url) || scheme == "blob" || scheme == "data" {
                webView.load(navigationAction.request)
            } else if scheme != "about" {
                openOutside(url)
            }
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        guard let host = topController() else { return }
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            let box = UIAlertController(title: "MailMind", message: message, preferredStyle: .alert)
            box.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume() })
            host.present(box, animated: true, completion: nil)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        guard let host = topController() else { return false }
        return await withCheckedContinuation { (done: CheckedContinuation<Bool, Never>) in
            let box = UIAlertController(title: "MailMind", message: message, preferredStyle: .alert)
            box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done.resume(returning: false) })
            box.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume(returning: true) })
            host.present(box, animated: true, completion: nil)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        guard let host = topController() else { return nil }
        return await withCheckedContinuation { (done: CheckedContinuation<String?, Never>) in
            let box = UIAlertController(title: "MailMind", message: prompt, preferredStyle: .alert)
            box.addTextField { field in
                field.text = defaultText
            }
            box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done.resume(returning: nil) })
            box.addAction(UIAlertAction(title: "OK", style: .default) { [weak box] _ in
                done.resume(returning: box?.textFields?.first?.text ?? "")
            })
            host.present(box, animated: true, completion: nil)
        }
    }
}
