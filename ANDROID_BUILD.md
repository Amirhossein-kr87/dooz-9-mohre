# Android APK Build Guide — دوز ۹ مهره‌ای

No Android Studio, Java, or Android SDK installation is required. Your APK builds automatically in the cloud via **GitHub Actions** (free).

## First-Time Setup (1 time only)
1. Click the **GitHub** button in AI Studio to push this project to a GitHub repository.
2. Open your repository on GitHub and click the **Actions** tab.
3. Select **Build Android APK** → click **Run workflow** (or wait for the automatic push build).
4. When the green checkmark appears (~2–4 minutes), scroll to **Artifacts** and download **`dooz-9-mohre-apk`**.
5. Unzip it and install the `.apk` on your Android phone.

## Future Builds (One Click)
Whenever you update the game:
1. Push your updates from AI Studio to GitHub (auto-builds automatically), **or**
2. Go to **Actions → Build Android APK → Run workflow**, optionally bump `version_name` / `version_code`, and download the new APK.

## Signed Release APK for Cafe Bazaar & Myket
Never upload your keystore file or commit it to GitHub. Keep a safe offline backup too.

1. Generate a private signing key once (on any computer with Java, or inside Google Cloud Shell):
   ```bash
   keytool -genkey -v -keystore dooz-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias dooz
   ```
2. Convert the keystore to Base64 text:
   - **Windows PowerShell:** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("dooz-release.jks")) | Set-Clipboard`
   - **macOS/Linux:** `base64 -w 0 dooz-release.jks`
3. In your GitHub repo go to **Settings → Secrets and variables → Actions → New repository secret**, and add these 4 encrypted secrets:
   - `ANDROID_KEYSTORE_BASE64` — pasted Base64 text
   - `ANDROID_KEYSTORE_PASSWORD` — your keystore password
   - `ANDROID_KEY_ALIAS` — `dooz`
   - `ANDROID_KEY_PASSWORD` — your key password
4. Run **Build Android APK** with `build_type: release` and increment `version_code` (`1`, `2`, `3`, ...).
   - GitHub Actions decodes the keystore only inside the temporary runner memory, builds a **signed, R8-shrunk `release` APK** with v1 + v2 signatures, deletes the temporary file immediately, and uploads `dooz-9-mohre-vX.Y.Z-release.apk`.
   - Ready to upload directly to **Cafe Bazaar (کافه‌بازار)** and **Myket (مایکت)** (`packageName`: `ir.dooz.ninemensmorris`).

> **Note:** On `remove_internet_permission: true` (default), the APK has zero internet permission and runs 100% offline. Test the APK on a real phone in Airplane Mode before publishing. If you ever need an online feature or WebView debugging, rerun the workflow with `remove_internet_permission: false`.
