import Foundation
import UIKit

/// App-wide settings. The website address comes from the `B2B_BASE_URL` build setting (see project.yml).
enum AppConfig {
    static let baseURL: URL = {
        if let raw = Bundle.main.object(forInfoDictionaryKey: "B2BBaseURL") as? String,
           let url = URL(string: raw), url.scheme != nil, url.host != nil {
            return url
        }
        return URL(string: "https://bulls2-bear.vercel.app")!
    }()

    static let version: String =
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"

    /// Hosts that open inside the app. Everything else opens in Safari.
    static let ownHosts: Set<String> = [baseURL.host ?? "", "bulls2bear.com", "www.bulls2bear.com"]

    static func url(_ path: String) -> URL {
        URL(string: path, relativeTo: baseURL)?.absoluteURL ?? baseURL
    }

    static func opensInApp(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased() else { return false }
        if ownHosts.contains(host) { return true }
        // Razorpay checkout pages stay in the app so payments can finish.
        return host == "razorpay.com" || host.hasSuffix(".razorpay.com") || host.hasSuffix(".razorpay.in")
    }
}

/// The five bottom tabs.
enum AppTab: String, CaseIterable, Identifiable {
    case home, courses, shorts, research, account

    var id: String { rawValue }

    var title: String {
        switch self {
        case .home: return "Home"
        case .courses: return "Courses"
        case .shorts: return "Shorts"
        case .research: return "Research"
        case .account: return "My learning"
        }
    }

    var icon: String {
        switch self {
        case .home: return "house.fill"
        case .courses: return "graduationcap.fill"
        case .shorts: return "bolt.fill"
        case .research: return "chart.line.uptrend.xyaxis"
        case .account: return "person.crop.circle.fill"
        }
    }

    var path: String {
        switch self {
        case .home: return "/"
        case .courses: return "/courses"
        case .shorts: return "/shorts"
        case .research: return "/research"
        case .account: return "/dashboard"
        }
    }
}

/// Light / dark choice from the ⋯ menu.
enum ThemeChoice: String, CaseIterable, Identifiable {
    case system, light, dark

    var id: String { rawValue }

    var label: String {
        switch self {
        case .system: return "Match device"
        case .light: return "Light"
        case .dark: return "Dark"
        }
    }

    var interfaceStyle: UIUserInterfaceStyle {
        switch self {
        case .system: return .unspecified
        case .light: return .light
        case .dark: return .dark
        }
    }
}
