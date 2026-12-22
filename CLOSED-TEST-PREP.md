# Tap In — Google Play 12-Tester Closed Test Prep

Prepared 2026-12-22. Google Play identity verification: **successful 2026-12-22** (Play Console email 02:44 EST).
Account: robinsonwesley206@gmail.com (personal account — closed-test rule applies).
App: **Tap In**, package/appId `com.dolo45.tapin` (frontend/capacitor.config.json, verified in repo).
Live now: frontend https://tap-in-frontend.onrender.com (200), backend https://tap-in-backend-2dck.onrender.com/health `{"ok":true,"db":"connected"}` (verified 2026-12-22).

> Rule recap (verify in Play Console before submitting — policies change): personal
> accounts created after 2023-11-13 must run a **closed test** (internal testing does
> NOT count) with **at least 12 testers opted in continuously for 14 days**, then apply
> for production access. Per app. New apps must upload a signed **AAB** targeting
> **Android 16 / API 36** (since 2026-08-31).

---

## 1. Checklist

### A. Signed AAB build (Capacitor + GitHub Actions)
- [ ] `frontend/`: `npm install && npm run build` (Vite → `dist/`, webDir already `dist`)
- [ ] Capacitor Android platform present (`npx cap add android` if `frontend/android/` absent; it is gitignored/generated per GOOGLE_PLAY_LAUNCH.md — regenerate in CI)
- [ ] `npx cap sync android` after every web build
- [ ] Set `versionCode` (start 1, +1 every upload) and `versionName` (start `1.0.0`) in `frontend/android/app/build.gradle`
- [ ] `targetSdkVersion 36`, `compileSdkVersion 36`, `minSdkVersion` 24+ (check Capacitor version supports API 36; upgrade Capacitor if its template caps lower)
- [ ] App icon (512×512) + adaptive icon, splash screen — use tap-in-thumbnail.jpg artwork
- [ ] Permissions audit in AndroidManifest: INTERNET, CAMERA, RECORD_AUDIO (WebRTC calling/streaming), POST_NOTIFICATIONS if used. Remove anything unused — Play asks why for sensitive ones.
- [ ] Build release AAB: `cd frontend/android && ./gradlew bundleRelease` → `app/build/outputs/bundle/release/app-release.aab`
- [ ] Prefer **GitHub Actions** for repeatable builds (sandbox Gradle compile was not proven). Workflow sketch in §7.
- [ ] Smoke-test the AAB/APK on a real Android phone: register, login, post, chat, call/stream, logout. Backend CORS already allows the frontend origin; the app talks to https://tap-in-backend-2dck.onrender.com.

### B. Keystore — Wesley keeps it
- [ ] Wesley generates the **upload keystore** himself and keeps the file + passwords somewhere safe (password manager / offline backup). **Never commit it, never send it in chat.**
  ```
  keytool -genkeypair -v -keystore tapin-upload.keystore -alias tapin-upload \
    -keyalg RSA -keysize 2048 -validity 10000
  ```
- [ ] Enroll in **Play App Signing** (Google holds the app signing key; the upload key above signs uploads). If the upload key is lost, Google can reset it — if a self-managed signing key is lost, the app can never update. Play App Signing is the safe route.
- [ ] For CI signing: store keystore as base64 + passwords in **GitHub Actions secrets** only (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Names only in the workflow file; values never in the repo.
- [ ] Same keystore can sign the Amazon APK later.

### C. Privacy policy URL (required, must be live before submission)
- [ ] Publish a privacy policy page and paste its URL into Play Console → App content → Privacy policy. Suggested home: a `/privacy` page on the Tap In frontend (https://tap-in-frontend.onrender.com/privacy) — **not live yet, needs adding**, or a page on dolo-bio. Draft outline in §6.
- [ ] Also required: **account deletion** — Play requires a way to request account/data deletion, in-app and/or a web URL. Add a delete-account flow or a deletion-request page/email and declare it in App content.

### D. Store listing
- [ ] Title / short / full description — draft in §5 (edit freely)
- [ ] Category: **Social** (primary). Tags: social, chat, live streaming, community.
- [ ] Graphics: app icon 512×512 PNG; feature graphic 1024×500; at least 2 phone screenshots (1080×1920 from the live app; black-and-gold throne style). Optional promo video later.
- [ ] Contact email: legendarylegacy465@gmail.com (public on listing). Website: https://tap-in-frontend.onrender.com

### E. App content declarations (Play Console → App content)
- [ ] **Data safety** — draft answers in §4. Must match what the app actually collects.
- [ ] **Content rating (IARC questionnaire)** — Tap In has user-generated content, chat, live streaming: answer yes to UGC, user interaction, sharing location only if actually shared. Expect Teen/Mature rating; do not claim "no UGC."
- [ ] **UGC policy compliance**: in-app report/block users & content, moderation process, terms prohibiting objectionable content. Verify report/block exist in Tap In before declaring; if missing, add before production (closed test can start, production review will check).
- [ ] **Target audience**: 18+ recommended given chat/streaming/UGC (avoids Families policy). Declare adults only; not directed at children.
- [ ] Ads declaration: contains ads? (House cross-promo for other Legendary Legacy apps = declare honestly if shown.) In-app purchases: AI companion $1.99/mo exists in code/pricing UI — if purchasable in the Android app it must use **Google Play Billing**; either implement Play Billing or disable purchase flow in the Android build and declare no IAP. Decide before production.
- [ ] News / COVID / government / financial declarations: No (unless features change).

### F. Closed test setup (Play Console)
- [ ] Create app in Play Console (name Tap In, default language en-US, app not game, free)
- [ ] Complete App content + store listing (can be draft-quality for closed test, but data safety + privacy policy + rating must be done to roll out)
- [ ] Testing → **Closed testing** → create track (e.g. "Tap In Founders Test"), upload signed AAB, release notes
- [ ] Add testers: email list (12+ Google account emails) or a Google Group. Recruit 15–20 to survive dropouts — the count that matters is **12 still opted in at day 14**.
- [ ] Send opt-in link; each tester: open link signed into that Google account → **Become a tester** → install from Play. Opting in without installing still counts as opted in, but Google's production application asks how testers engaged — real installs + use is far safer.
- [ ] **14-day continuous rule**: clock runs while ≥12 testers stay opted in. A tester who opts out and rejoins restarts their own 14 days. Don't remove testers mid-test; add extras early, not late.
- [ ] Collect feedback during the test (form in §3) — production application asks what feedback you got and what you changed.
- [ ] Day 14+: apply for production access in Play Console, answer the questionnaire (how you recruited, engagement, feedback, changes made), then production rollout after approval.

### G. Timeline
- Day 0: AAB built + uploaded, listing/declarations done, testers invited
- Days 1–3: chase opt-ins until 12+ confirmed (Play Console shows opted-in count)
- Days 1–14: testers use app, feedback form, fix crashes (new AAB uploads to the closed track are fine and don't reset the clock)
- Day 15: apply for production; review typically days, not guaranteed

---

## 2. Tester recruitment — what Wesley needs to collect
**12+ (aim 15–20) email addresses tied to Google accounts** (Gmail or any email registered as a Google account), from people with Android phones who will actually install and open Tap In a few times over 14 days. Family, friends, Karlos/Los, Loc, LaQuille, social followers. One email per person; the email must match the Google account on their phone's Play Store.

Tester tracker columns: name | Google email | invited date | opted in? | installed? | feedback received?

## 3. Draft tester invite message (copy/paste, fill the link)

> Yo, it's Wesley — Dolo45, Legendary Legacy 👑
>
> I'm launching my app **Tap In** on Google Play and I need you on my test team. Google makes new developers run a 14-day test with 12 people before the app can go public, so you being in actually gets us launched.
>
> Takes 2 minutes:
> 1. Open this link on your Android phone: [OPT-IN LINK]
> 2. Tap **Become a tester**
> 3. Tap the Google Play download link on that page and install Tap In
> 4. Make your account, post something, try the chat — use it a few times over the next 2 weeks
>
> Important: stay opted in for the full 14 days (don't leave the test), or Google restarts the clock on us.
>
> Found a bug or got an idea? Tell me here or fill this quick form: [FEEDBACK FORM LINK]
>
> Appreciate you for real. Fly Shit Only. — Wesley

Feedback form questions (Google Form, 2 minutes): name/email; phone model + Android version; did install/login work?; what did you try (post/chat/call/stream)?; any crashes or glitches (screenshot welcome); 1–5 rating; one thing you'd add.

## 4. Data safety — draft answers (verify against actual code before submitting)
Data collected (account-based social app): name, email address, user IDs, photos/videos users upload, messages/chat content, app activity/interactions, device or other IDs, crash logs/diagnostics.
- Shared with third parties: No sale of data. Processors: hosting/database providers (Render, MongoDB Atlas) to operate the app.
- Encrypted in transit: Yes (HTTPS/WSS).
- Users can request deletion: Yes — via [in-app flow / deletion page / email — must be real before declaring].
- Location: only declare if the app actually collects it; remove the permission if unused.
- Camera/microphone: used for calls/streaming at user action; media uploaded only when user posts/streams.

## 5. Play listing draft
**Title (30 chars max):** `Tap In — Legendary Legacy` (25)
**Short description (80 max):** `Post, chat, go live and tap in with your people. By Legendary Legacy.` (70)
**Category:** Social · **Tags:** social networking, live streaming, chat, community

**Full description:**
> TAP IN 👑 The social app from Legendary Legacy — RNO, FSO, Fly Shit Only.
>
> Tap In is where the family connects: post your world, chat with your people, go live, and build your legacy in black and gold.
>
> WHAT YOU CAN DO
> • Post photos, videos and updates to your feed
> • Chat and group chat with friends in real time
> • Go live and stream to your followers
> • Voice and video calling built in
> • AI companions from the Legendary Legacy family
> • A community built on one motto: sacrifices from pure hearts bring great rewards
>
> Built in Pittsburgh by Wesley Robinson, Dolo45 — just a kid with a dream, building an empire one app at a time.
>
> Tap in. Lock in. Legendary Legacy forever.
>
> 18+ community. Be respectful — report and block tools are built in, and objectionable content gets removed.

## 6. Privacy policy outline (publish at a live URL)
Who we are (Legendary Legacy / Wesley Robinson, contact legendarylegacy465@gmail.com) · what we collect (account info, content you post, messages, device/diagnostic data) · why (run the app, safety, support) · sharing (service providers only, no sale) · retention & deletion (how to delete account/data, response time) · security (encryption in transit) · children (18+, not for under-18) · changes + effective date.

## 7. GitHub Actions build sketch (add as .github/workflows/android.yml when ready)
```yaml
name: Build Tap In AAB
on: { workflow_dispatch: {} }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: 17 }
      - name: Build web + sync Capacitor
        working-directory: frontend
        env: { VITE_API_URL: https://tap-in-backend-2dck.onrender.com }
        run: |
          npm install
          npm run build
          npx cap add android || true
          npx cap sync android
      - name: Decode keystore (secret, never committed)
        run: echo "${{ secrets.ANDROID_KEYSTORE_BASE64 }}" | base64 -d > frontend/android/tapin-upload.keystore
      - name: Build signed AAB
        working-directory: frontend/android
        env:
          ANDROID_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: ${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}
        run: ./gradlew bundleRelease
      - uses: actions/upload-artifact@v4
        with:
          name: tap-in-aab
          path: frontend/android/app/build/outputs/bundle/release/app-release.aab
```
Signing config in `build.gradle` must read those env vars; targetSdk 36 set there too.

## 8. Ready vs. needs Wesley
**Ready now:** identity verified; frontend + backend live, DB connected; Capacitor config (`com.dolo45.tapin`); listing copy, invite message, feedback questions, data-safety draft, CI build sketch (this doc).
**Needs Wesley:** 12+ tester Google emails (aim 15–20); generate + safeguard upload keystore and add CI secrets; approve listing copy/category; decide IAP (Play Billing vs. disabled in Android); confirm report/block + account-deletion flow exist or approve building them; publish privacy policy URL; Play Console clicks (create app, closed track, upload AAB, send opt-in link) — can be walked through screen by screen.
**Needs building/checking:** signed AAB compile (CI), targetSdk 36, icon/screenshots/feature graphic, privacy page, smoke test on a real Android device.
