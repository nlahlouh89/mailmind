import Foundation

// Where the MailMind site lives, and which addresses stay inside the app.
enum Site {
    static let host = "nlahlouh89.github.io"
    static let folder = "/mailmind"
    static let serviceHost = "mailmind.natasha-975.workers.dev"
    static let base = URL(string: "https://nlahlouh89.github.io/mailmind/")!

    static func page(_ name: String) -> URL {
        return base.appendingPathComponent(name)
    }

    // Pages of the MailMind site (and its own service) open in the app. Everything else opens in Safari.
    static func isInside(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased(), scheme == "https" else { return false }
        guard let urlHost = url.host?.lowercased() else { return false }
        if urlHost == serviceHost { return true }
        return urlHost == host && (url.path == folder || url.path.hasPrefix(folder + "/"))
    }
}

// The buttons in the bottom bar.
enum AppSection: String, CaseIterable, Identifiable {
    case home
    case build
    case account

    var id: String { rawValue }

    var title: String {
        switch self {
        case .home: return "Home"
        case .build: return "New campaign"
        case .account: return "My account"
        }
    }

    var symbol: String {
        switch self {
        case .home: return "house.fill"
        case .build: return "plus.circle.fill"
        case .account: return "person.crop.circle.fill"
        }
    }

    var url: URL {
        switch self {
        case .home: return Site.page("index.html")
        case .build: return Site.page("start.html")
        case .account: return Site.page("account.html")
        }
    }

    // Which button lights up for the page that is showing.
    static func showing(_ url: URL?) -> AppSection {
        guard let url = url, Site.isInside(url) else { return .home }
        switch url.lastPathComponent.lowercased() {
        case "start.html": return .build
        case "account.html", "results.html": return .account
        default: return .home
        }
    }
}
