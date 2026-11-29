import SwiftUI
import WebKit

/// Holds one web view per tab so each tab keeps its place when you switch.
@MainActor
final class AppModel: ObservableObject {
    @Published var selected: AppTab = .home
    let stores: [AppTab: WebViewStore]

    init() {
        var stores: [AppTab: WebViewStore] = [:]
        for tab in AppTab.allCases { stores[tab] = WebViewStore(tab: tab) }
        self.stores = stores
    }

    func store(for tab: AppTab) -> WebViewStore { stores[tab]! }

    var current: WebViewStore { store(for: selected) }

    func reloadAll() { stores.values.forEach { $0.reloadIfLoaded() } }
}

struct RootView: View {
    @StateObject private var model = AppModel()
    @AppStorage("theme") private var theme: ThemeChoice = .system

    var body: some View {
        TabView(selection: tabSelection) {
            ForEach(AppTab.allCases) { tab in
                BrowserScreen(store: model.store(for: tab))
                    .tabItem { Label(tab.title, systemImage: tab.icon) }
                    .tag(tab)
            }
        }
        .environmentObject(model)
        .onAppear { applyTheme() }
        .onChange(of: theme) { _ in
            applyTheme()
            model.reloadAll() // pages pick up the new light/dark look
        }
    }

    /// Tapping the selected tab again takes it back to its first page.
    private var tabSelection: Binding<AppTab> {
        Binding(
            get: { model.selected },
            set: { newTab in
                if newTab == model.selected { model.store(for: newTab).goHome() }
                model.selected = newTab
            }
        )
    }

    private func applyTheme() {
        for scene in UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }) {
            for window in scene.windows { window.overrideUserInterfaceStyle = theme.interfaceStyle }
        }
    }
}

/// One tab: top bar with logo, search and menu, the page, a progress line and the offline screen.
struct BrowserScreen: View {
    @ObservedObject var store: WebViewStore
    @EnvironmentObject private var model: AppModel
    @AppStorage("theme") private var theme: ThemeChoice = .system

    var body: some View {
        NavigationStack {
            ZStack(alignment: .top) {
                WebViewContainer(webView: store.webView)

                if store.isLoading && store.progress < 1 {
                    ProgressView(value: store.progress)
                        .progressViewStyle(.linear)
                        .tint(Color("Saffron"))
                }

                if store.isOffline {
                    OfflineView { store.reload() }
                }
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    HStack(spacing: 6) {
                        if store.canGoBack {
                            Button { store.webView.goBack() } label: {
                                Image(systemName: "chevron.left").font(.body.weight(.semibold))
                            }
                            .accessibilityLabel("Back")
                        }
                        Button { store.goHome() } label: { BrandMark() }
                            .buttonStyle(.plain)
                            .accessibilityLabel("bulls2bear home")
                    }
                }
                ToolbarItemGroup(placement: .navigationBarTrailing) {
                    Button { store.load("/search") } label: { Image(systemName: "magnifyingglass") }
                        .accessibilityLabel("Search")
                    menu
                }
            }
            .sheet(item: $store.popup) { item in
                PopupSheet(item: item) { store.popup = nil }
            }
            .onAppear {
                store.loadIfNeeded()
                store.refreshIfSessionChanged()
            }
        }
    }

    private var menu: some View {
        Menu {
            Button { store.load("/academy") } label: { Label("Academy paths", systemImage: "graduationcap") }
            Button { model.selected = .courses } label: { Label("All courses", systemImage: "square.grid.2x2") }
            Button { store.load("/join") } label: { Label("Join 2 Grow", systemImage: "person.3") }
            Button { store.load("/about") } label: { Label("About us", systemImage: "info.circle") }
            Button { store.load("/support") } label: { Label("Support & FAQs", systemImage: "questionmark.circle") }
            Picker(selection: $theme) {
                ForEach(ThemeChoice.allCases) { Text($0.label).tag($0) }
            } label: {
                Label("Appearance", systemImage: "circle.lefthalf.filled")
            }
            .pickerStyle(.menu)
            ShareLink(item: AppConfig.baseURL, message: Text("Learn the stock market with bulls2bear")) {
                Label("Share the app", systemImage: "square.and.arrow.up")
            }
            Button { store.load("/terms") } label: { Label("Terms & policies", systemImage: "doc.text") }
        } label: {
            Image(systemName: "ellipsis.circle")
        }
        .accessibilityLabel("More")
    }
}

/// Logo + wordmark + tagline in the top bar.
struct BrandMark: View {
    var body: some View {
        HStack(spacing: 8) {
            Image("NavLogo")
                .resizable()
                .frame(width: 32, height: 32)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            VStack(alignment: .leading, spacing: 0) {
                Text("bulls2bear")
                    .font(.system(size: 17, weight: .heavy))
                    .italic()
                    .foregroundStyle(.primary)
                Text("TRADE SMART. LEARN. GROW.")
                    .font(.system(size: 7.5, weight: .bold))
                    .tracking(1.1)
                    .foregroundStyle(Color.accentColor)
            }
        }
    }
}

struct OfflineView: View {
    let retry: () -> Void

    var body: some View {
        VStack(spacing: 10) {
            Text("📡").font(.system(size: 56))
            Text("You're offline").font(.title2.bold())
            Text("Check your internet connection and try again.")
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
            Button("Try again", action: retry)
                .buttonStyle(.borderedProminent)
                .padding(.top, 8)
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
    }
}

/// A page-opened window (e.g. bank verification during payment).
struct PopupSheet: View {
    let item: PopupItem
    let close: () -> Void

    var body: some View {
        NavigationStack {
            WebViewContainer(webView: item.webView)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Close", action: close) }
                }
        }
        .onDisappear { item.webView.stopLoading() }
    }
}

/// Puts an existing WKWebView into SwiftUI (the view itself lives in WebViewStore).
struct WebViewContainer: UIViewRepresentable {
    let webView: WKWebView

    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
