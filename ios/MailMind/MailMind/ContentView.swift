import SwiftUI
import WebKit

struct ContentView: View {
    @EnvironmentObject private var model: WebModel

    var body: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .top) {
                WebContainer(webView: model.webView)
                if model.isLoading {
                    ProgressView(value: model.progress)
                        .progressViewStyle(.linear)
                        .tint(Color("BrandYellow"))
                        .accessibilityLabel("Loading")
                }
                if let problem = model.problem {
                    ProblemView(message: problem) {
                        model.retry()
                    }
                }
            }
            BottomBar()
        }
        .background(Color.white.ignoresSafeArea())
        // The page moves its own fields above the keyboard, so the layout stays still.
        .ignoresSafeArea(.keyboard, edges: .bottom)
        // The MailMind pages are light, so the clock and battery at the top stay dark and readable.
        .preferredColorScheme(.light)
        .alert("MailMind", isPresented: $model.showNotice) {
            Button("OK", role: .cancel) { }
        } message: {
            Text(model.notice)
        }
    }
}

// Holds the web page.
struct WebContainer: UIViewRepresentable {
    let webView: WKWebView

    func makeUIView(context: Context) -> WKWebView {
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
    }
}

// The bar at the bottom: Back, Home, New campaign, My account.
struct BottomBar: View {
    @EnvironmentObject private var model: WebModel

    var body: some View {
        HStack(spacing: 0) {
            Button {
                model.goBack()
            } label: {
                BarLabel(symbol: "chevron.backward", title: "Back", selected: false)
            }
            .disabled(!model.canGoBack)
            .opacity(model.canGoBack ? 1 : 0.35)

            ForEach(AppSection.allCases) { section in
                Button {
                    model.show(section)
                } label: {
                    BarLabel(symbol: section.symbol, title: section.title, selected: model.section == section)
                }
                .accessibilityAddTraits(model.section == section ? .isSelected : [])
            }
        }
        .padding(.top, 6)
        .padding(.bottom, 2)
        .background(Color("BrandNavy").ignoresSafeArea(edges: .bottom))
    }
}

struct BarLabel: View {
    let symbol: String
    let title: String
    let selected: Bool

    var body: some View {
        VStack(spacing: 3) {
            Image(systemName: symbol)
                .font(.system(size: 20, weight: .semibold))
            Text(title)
                .font(.system(size: 11, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .foregroundColor(selected ? Color("BrandYellow") : Color.white)
        .frame(maxWidth: .infinity, minHeight: 46)
        .contentShape(Rectangle())
    }
}

// Shown when the page cannot load, for example with no internet.
struct ProblemView: View {
    let message: String
    let retry: () -> Void

    var body: some View {
        VStack(spacing: 14) {
            Image(systemName: "wifi.exclamationmark")
                .font(.system(size: 44, weight: .semibold))
                .foregroundColor(Color("BrandNavy"))
            Text("MailMind could not load")
                .font(.title3.weight(.bold))
                .foregroundColor(Color("BrandNavy"))
            Text(message)
                .font(.callout)
                .foregroundColor(.secondary)
                .multilineTextAlignment(.center)
            Button(action: retry) {
                Text("Try again")
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding(.horizontal, 28)
                    .padding(.vertical, 12)
                    .background(Color("BrandNavy"))
                    .clipShape(Capsule())
            }
        }
        .padding(28)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.white)
    }
}
