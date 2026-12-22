import SwiftUI

// MailMind AI for iPhone and iPad.
// The app shows the MailMind site inside the app and adds a bottom bar, downloads, and sign-in links that open here.
@main
struct MailMindApp: App {
    @StateObject private var model = WebModel()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(model)
                // A sign-in link or print proof link from an email opens in the app.
                .onOpenURL { url in
                    model.open(link: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL {
                        model.open(link: url)
                    }
                }
        }
    }
}
