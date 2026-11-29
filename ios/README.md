# bulls2bear iOS app (iPhone & iPad)

A native SwiftUI app with the same features as the Android app:

- **Five bottom tabs:** Home, Courses, Shorts, Research and My learning.
- **Top bar:** the logo, a back button, 🔍 search and a ⋯ menu (Academy, All courses, Join 2 Grow, About, Support, Appearance, Share, Terms).
- **Other app features:** splash screen, pull-to-refresh, offline screen, swipe-back and full-screen video.
- **Links and payments:**
  - Razorpay payment pop-ups open in a sheet.
  - UPI, phone, email and WhatsApp links open the right app.
  - Other websites open in Safari.
- **Video protection:**
  - The app is covered while the screen is being **recorded or mirrored**.
  - A branded cover replaces the page in the **app switcher**.
  - iOS doesn't allow any app to block screenshots.

Each tab shows the live bulls2bear website (`B2B_BASE_URL` in `project.yml`). Courses, purchases, progress and logins are therefore always the same as on the web. The website hides its own header and footer inside the app.

---

## What you need

Apple only lets iPhone apps be built on a **Mac**. Your options:

| You have | You can |
|---|---|
| A Mac (any Mac from roughly 2019 onwards, macOS 14 or newer) | Everything below |
| No Mac | Rent a cloud Mac (e.g. MacinCloud, about $1–2/hour) and follow the same steps, **or** use the GitHub build check (Option D) to confirm the code compiles |

Free tools to install on the Mac:
1. **Xcode 16 or newer**: free from the Mac App Store (about 10 GB).
2. **Homebrew**: paste the command from https://brew.sh into Terminal.
3. **XcodeGen**, which creates the Xcode project from `project.yml`: `brew install xcodegen`

## Step 1: Open the project (once)

```bash
git clone https://github.com/mohittaparia96/Bulls2Bear.git
cd Bulls2Bear/ios
xcodegen generate
open Bulls2Bear.xcodeproj
```

Run `xcodegen generate` again whenever `project.yml` changes or files are added.

---

## Option A: Test on your own iPhone, free, no App Store (recommended first)

Uses a free Apple ID. No developer account needed.

1. In Xcode go to **Settings → Accounts**, click **+**, and sign in with your Apple ID.
2. In the left sidebar click **Bulls2Bear** (blue icon), choose the **Bulls2Bear** target, then open **Signing & Capabilities**:
   - Tick **Automatically manage signing**.
   - **Team:** choose *Your Name (Personal Team)*.
   - If Xcode says the bundle identifier is taken, change it to something unique, e.g. `com.yourname.bulls2bear`.
3. Connect the iPhone to the Mac with a cable. Unlock it and tap **Trust This Computer**.
4. On the iPhone (iOS 16+), turn on Developer Mode: **Settings → Privacy & Security → Developer Mode → On**. The iPhone restarts; confirm after the restart. (If the option isn't there, do step 5 once and it will appear.)
5. In Xcode's top bar, pick your iPhone as the run destination and press **▶ Run** (⌘R).
6. The first time, the iPhone will say the developer is untrusted. Go to **Settings → General → VPN & Device Management → [your Apple ID] → Trust**, then open the app.

Limits of the free method:
- The app stops opening after **7 days**; plug in and press Run again to renew it.
- You can have at most 3 such apps on a device.
- Only phones you plug into the Mac can get it.

## Option B: iPhone Simulator, no iPhone needed

In Xcode pick any simulator (e.g. *iPhone 16*) as the run destination and press **▶ Run**.

To test against the website running on the Mac (`npm run dev`), set `B2B_BASE_URL: http://localhost:3000` in `project.yml`. Then run `xcodegen generate` and Run again. Change it back before sharing the app.

## Option C: Send it to founders and testers without publishing on the App Store

This needs the **Apple Developer Program** ($99/year): https://developer.apple.com/programs/enroll/. Enrolling as an organisation needs a D-U-N-S number; enrolling as an individual is quicker.

**C1. TestFlight (easiest for a group)**

TestFlight is Apple's beta-testing app. Builds go to *App Store Connect*, but nothing is published on the App Store.

1. In [App Store Connect](https://appstoreconnect.apple.com), create the app record with bundle ID `com.bulls2bear.app`.
2. In Xcode, set **Team** to the paid team, choose **Any iOS Device** as the destination, then **Product → Archive**.
3. In the Organizer window, click **Distribute App → TestFlight & App Store** (or *TestFlight Internal Only*) **→ Distribute**.
4. In App Store Connect, open **TestFlight** and add testers:
   - **Internal testers:** up to 100 people on your App Store Connect team. They can install right away, with no review.
   - **External testers:** up to 10,000 people, via email or a public link. Needs a short Beta App Review, usually under a day.
5. Testers install the **TestFlight** app from the App Store, accept the invite and tap **Install**. Builds last 90 days.

**C2. Ad Hoc (.ipa file, no App Store Connect at all)**

1. Collect each tester's iPhone UDID (connect it to a Mac and look in Finder, or use a UDID website). Register up to 100 iPhones per year at developer.apple.com → **Devices**.
2. In Xcode go to **Product → Archive → Distribute App → Release Testing (Ad Hoc)** to export an `.ipa`.
3. To install it, use any of these:
   - Drag the `.ipa` onto the device in **Finder** (Mac) or in **Apple Configurator**.
   - Use Xcode's **Window → Devices and Simulators** window.
   - Share a download link from an ad-hoc distribution service such as Diawi.

## Option E: No Mac, no fees: Codemagic cloud build + Sideloadly on Windows

**1. Build in the cloud (free).**

[Codemagic](https://codemagic.io)'s free personal plan includes about 500 Mac build minutes a month, and one build takes about 10. `codemagic.yaml` in the repository root is already set up.

1. Sign up at codemagic.io (*Sign up with GitHub* works).
2. Click **Add application**. Pick GitHub, or **Other → paste** `https://github.com/mohittaparia96/Bulls2Bear.git`, and choose *codemagic.yaml* as the configuration.
3. Click **Start new build** → workflow **iOS app (free, unsigned)** → branch `main`.
4. When it finishes, download the two **Artifacts**:
   - `bulls2bear-simulator.zip`: for the Xcode Simulator.
   - `bulls2bear-unsigned.ipa`: for a real iPhone, after signing it in step 2.

**2. Install on your iPhone from Windows (free Apple ID).**

[Sideloadly](https://sideloadly.io) is a free Windows tool that signs an `.ipa` with your Apple ID and installs it over USB.

1. Install **iTunes for Windows** from apple.com (the website version, not the Microsoft Store one, works best with Sideloadly), then install Sideloadly.
2. Connect the iPhone by cable, unlock it and tap **Trust**.
3. In Sideloadly:
   - Drag in `bulls2bear-unsigned.ipa`.
   - Enter an Apple ID. A separate, secondary Apple ID is wise, because a third-party tool asks for its password.
   - Click **Start**.
4. On the iPhone, set the trust and developer settings, then open bulls2bear:
   - **Settings → General → VPN & Device Management → [your Apple ID] → Trust**.
   - On iOS 16+, also turn on **Settings → Privacy & Security → Developer Mode**.

Free-Apple-ID installs expire after **7 days**: run Sideloadly again to refresh. A free Apple ID can have up to 3 such apps per device. Sideloadly is a third-party tool, not made by Apple.

## Option D: Check it builds without a Mac (GitHub)

`.github/workflows/ios-build.yml` builds the app on a GitHub-hosted Mac every time something in `ios/` is pushed, or on demand from **GitHub → Actions → iOS build → Run workflow**.

- A green tick means the code compiles.
- The run's **Artifacts** section has `bulls2bear-ios-simulator.zip`. Unzip it and drag `bulls2bear.app` onto a running iPhone Simulator.
- This build can't be installed on a real iPhone; that always needs Option A or C.
- macOS build minutes are free on public repositories. On private repositories they count against your monthly GitHub Actions allowance.

**Quick look on an iPhone with no app at all:** open the website in Safari, tap **Share → Add to Home Screen**. You get a website icon, not the native app, and it has none of the app features (no recording protection).

---

## Before submitting to the App Store

- **Payments (important):** Apple requires *In-App Purchase* for selling digital content such as video courses inside an iOS app, and normally rejects apps that sell them through Razorpay.
  - The usual fix is to keep checkout on the website only. In the iOS app, users log in to watch courses they already bought, and buy/price buttons are hidden (the "reader app" approach).
  - The website can do this by hiding checkout when the visitor is the iOS app.
  - Google Play has a similar rule for Android. India allows an *alternative billing* option.
  - Decide this before submitting.
- **Website address:** set `B2B_BASE_URL` to `https://bulls2bear.com` once the domain is live.
- **Version numbers:** bump `MARKETING_VERSION` (e.g. 1.0.1) and `CURRENT_PROJECT_VERSION` (1, 2, 3…) in `project.yml` for every upload.
- **App Store listing needs:**
  - Screenshots for 6.9" iPhone and 13" iPad.
  - A privacy policy URL (`/privacy`).
  - A support URL (`/support`).
  - A demo login for Apple's reviewer.
- **Avoiding the "website wrapper" rejection:** Apple's guideline 4.2 can reject apps that are just a website. The native tabs, menu, offline screen and recording shield help. Adding a native feature later (push notifications for new lessons, offline downloads of free Shorts) makes approval more likely.
