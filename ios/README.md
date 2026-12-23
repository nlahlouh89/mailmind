# MailMind AI for iPhone and iPad

The app opens the MailMind site inside the app and adds a bottom bar, downloads, pop-up messages and a "could not load" screen.

- `MailMind/` is the Xcode project. Open `MailMind/MailMind.xcodeproj` in Xcode on a Mac.
- `ExportOptions.plist` tells the cloud build how to send the app to TestFlight.
- `sign-in-link-file/` holds the one file that lets emailed sign-in links open in the app. It is not in use yet.

GitHub builds the app on a cloud Mac (see `.github/workflows/ios-app.yml`):
- Every change under `ios/` gets a test build, with no Apple account needed.
- A build is sent to TestFlight only when someone asks for it, and only if the three Apple key secrets are set in this repository: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`.

Builds sent to TestFlight are numbered by GitHub run number.

The icon and launch screen use the logo files in `images/` on the main branch (new logo since build 13).
