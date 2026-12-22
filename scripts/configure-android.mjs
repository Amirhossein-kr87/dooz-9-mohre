import fs from 'node:fs';
import path from 'node:path';

const androidDir = path.resolve(process.cwd(), 'android');
const gradlePath = path.join(androidDir, 'app', 'build.gradle');
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(gradlePath)) {
  console.error(`Missing ${gradlePath}. Run "npx cap add android" first.`);
  process.exit(1);
}

const versionName = process.env.ANDROID_VERSION_NAME?.trim() || '1.0.0';
const versionCodeRaw = Number.parseInt(process.env.ANDROID_VERSION_CODE || '1', 10);
const versionCode = Number.isFinite(versionCodeRaw) && versionCodeRaw > 0 ? versionCodeRaw : 1;
const removeInternet = process.env.REMOVE_INTERNET_PERMISSION !== 'false';

const keystorePath = process.env.ANDROID_KEYSTORE_PATH?.trim() || '';
const keystorePassword = process.env.ANDROID_KEYSTORE_PASSWORD || '';
const keyAlias = process.env.ANDROID_KEY_ALIAS?.trim() || '';
const keyPassword = process.env.ANDROID_KEY_PASSWORD || '';
const hasSigning =
  Boolean(keystorePath) &&
  fs.existsSync(keystorePath) &&
  Boolean(keystorePassword) &&
  Boolean(keyAlias) &&
  Boolean(keyPassword);

let gradle = fs.readFileSync(gradlePath, 'utf8');

// 1. Apply versionCode & versionName
gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

// 2. Limit AndroidX locale resources to Persian & English to shrink APK size
if (!gradle.includes('resourceConfigurations')) {
  gradle = gradle.replace(
    /(defaultConfig\s*\{)/,
    `$1\n        resourceConfigurations += ["fa", "en"]`
  );
}

// 3. Optimize buildTypes.release BEFORE inserting signingConfigs so we never match signingConfigs.release
const releaseSigningLine = hasSigning ? '\n            signingConfig signingConfigs.release' : '';
const releaseBlock = `        release {${releaseSigningLine}
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }`;

if (/^[ \t]*release\s*\{[\s\S]*?^\s*\}/m.test(gradle)) {
  gradle = gradle.replace(/^[ \t]*release\s*\{[\s\S]*?^\s*\}/m, releaseBlock);
} else {
  console.warn('Warning: could not locate release buildType block in build.gradle.');
}

// 4. Configure optional release signing purely from environment variables (never hardcoded)
if (hasSigning && !gradle.includes('signingConfigs {')) {
  const signingBlock = `    signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            v1SigningEnabled true
            v2SigningEnabled true
        }
    }\n\n`;
  gradle = gradle.replace(/^([ \t]*buildTypes\s*\{)/m, `${signingBlock}$1`);
}

fs.writeFileSync(gradlePath, gradle, 'utf8');

// 5. Ensure ProGuard keeps Capacitor bridge classes intact during R8 shrinking
const proguardPath = path.join(androidDir, 'app', 'proguard-rules.pro');
const extraRules = `
# Capacitor & Android WebView bridge rules
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.getcapacitor.** { *; }
`;
const existingProguard = fs.existsSync(proguardPath)
  ? fs.readFileSync(proguardPath, 'utf8')
  : '';
if (!existingProguard.includes('com.getcapacitor.**')) {
  fs.writeFileSync(proguardPath, `${existingProguard.trimEnd()}\n${extraRules}`, 'utf8');
}

// 6. Harden & localize AndroidManifest.xml (RTL, portrait lock, optional zero-permission offline)
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  if (manifest.includes('android:supportsRtl="false"')) {
    manifest = manifest.replace('android:supportsRtl="false"', 'android:supportsRtl="true"');
  } else if (!manifest.includes('android:supportsRtl=')) {
    manifest = manifest.replace('<application', '<application\n        android:supportsRtl="true"');
  }

  if (!manifest.includes('android:screenOrientation=')) {
    manifest = manifest.replace(
      /(<activity\b[^>]*android:name="\.MainActivity")/,
      '$1\n            android:screenOrientation="portrait"'
    );
  }

  if (removeInternet) {
    manifest = manifest.replace(
      /\s*<uses-permission\s+android:name="android\.permission\.INTERNET"\s*\/>\s*/g,
      '\n'
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

// 7. Enforce Android launcher label and activity title in strings.xml
const stringsPath = path.join(androidDir, 'app', 'src', 'main', 'res', 'values', 'strings.xml');
let appName = 'سه به سه قطار';
const capConfigPath = path.resolve(process.cwd(), 'capacitor.config.json');
if (fs.existsSync(capConfigPath)) {
  try {
    const capCfg = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
    if (typeof capCfg.appName === 'string' && capCfg.appName.trim()) {
      appName = capCfg.appName.trim();
    }
  } catch {
    // Keep default app name
  }
}
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(
    /<string name="app_name">[^<]*<\/string>/,
    `<string name="app_name">${appName}</string>`
  );
  stringsXml = stringsXml.replace(
    /<string name="title_activity_main">[^<]*<\/string>/,
    `<string name="title_activity_main">${appName}</string>`
  );
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
}

console.log(
  `Configured Android project: appName="${appName}", version=${versionName} (${versionCode}), signedRelease=${hasSigning}, removeInternet=${removeInternet}`
);
