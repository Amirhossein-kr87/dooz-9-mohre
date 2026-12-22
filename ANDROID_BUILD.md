# راهنمای ساخت نسخه انتشار (مایکت و کافه‌بازار) — سه به سه قطار

نام برنامه در اندروید: **`سه به سه قطار`**
شناسه بسته (Package ID): **`ir.dooz.ninemensmorris`**

## چرا مایکت خطای «کلید دیباگ» داد؟
وقتی ۴ کلید امضا (Secrets) در تنظیمات گیت‌هاب ثبت نشده باشند، فایل خروجی با کلید آزمایشی (Debug) امضا می‌شود که برای تست روی گوشی خودتان خوب است، اما مایکت و کافه‌بازار آن را قبول نمی‌کنند.

## ساخت یک‌باره کلید انتشار (کاملاً خصوصی و امن)
فایل کلید (`.jks`) را **هرگز** در مخزن گیت‌هاب قرار ندهید و حتماً یک کپی پشتیبان از آن نزد خودتان نگه دارید.

1. یک کلید انتشار بسازید (روی کامپیوتر دارای Java یا داخل **Google Cloud Shell** رایگان):
   ```bash
   keytool -genkey -v -keystore seh-be-seh-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias sehbeseh
   ```
   *(یک رمز عبور قوی یادداشت کنید و به سؤال‌ها به دلخواه پاسخ دهید.)*

2. متن Base64 فایل کلید را کپی کنید:
   - **ویندوز (PowerShell):**
     ```powershell
     [Convert]::ToBase64String([IO.File]::ReadAllBytes("seh-be-seh-release.jks")) | Set-Clipboard
     ```
   - **لینوکس / Cloud Shell:**
     ```bash
     base64 -w 0 seh-be-seh-release.jks
     ```

3. در مخزن گیت‌هاب به مسیر زیر بروید:
   **Settings → Secrets and variables → Actions → New repository secret**
   و دقیقاً این ۴ مورد را بسازید:
   - `ANDROID_KEYSTORE_BASE64` ← متن Base64 کپی‌شده
   - `ANDROID_KEYSTORE_PASSWORD` ← رمز keystore
   - `ANDROID_KEY_ALIAS` ← `sehbeseh`
   - `ANDROID_KEY_PASSWORD` ← رمز کلید (معمولاً همان رمز keystore)

4. به تب **Actions → Build Android APK → Run workflow** بروید:
   - `build_type`: **`release`**
   - `version_name`: **`1.0.0`**
   - `version_code`: **`1`** (برای هر آپدیت بعدی یکی اضافه کنید: `2`, `3`, ...)
   - `remove_internet_permission`: **`true`**

5. پس از اتمام ساخت، از بخش **Artifacts** فایل **`seh-be-seh-ghatar-apk`** را دانلود و از حالت زیپ خارج کنید.
   فایل **`seh-be-seh-ghatar-v1.0.0-release.apk`** با امضای انتشار واقعی (v1 + v2) ساخته و توسط `apksigner` بررسی شده است و آماده بارگذاری در **مایکت** و **کافه‌بازار** است.
