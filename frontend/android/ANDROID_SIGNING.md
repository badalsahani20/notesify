# Android Release Signing

Notesify Android (`in.notesify.app`) must be signed with the **same release key** for every update. Android rejects an update with an "App not installed" / signature conflict error when the new APK was signed with a different key than the installed app.

## Release key details

| Field | Value |
| --- | --- |
| Keystore file | `frontend/android/app/notesify-release.keystore` |
| Keystore password | `notesify123` |
| Key alias | `notesify` |
| Key password | `notesify123` |
| Certificate DN | `CN=Notesify, OU=Mobile, O=Notesify, L=Bangalore, ST=Karnataka, C=IN` |
| Certificate SHA-256 | `F0:AA:93:10:F1:2D:73:B3:33:CC:58:AA:F8:89:09:EB:13:22:14:F2:EA:8E:A7:B3:E8:5D:4F:80:F6:43:7F:1F` |
| Certificate SHA-1 | `8A:32:2A:02:A5:D9:CB:DF:AA:E4:1A:66:74:11:E5:EE:A7:F5:01:75` |
| Validity | 03 Nov 2026 to 21 Mar 2054 |
| Signing schemes | V1 + V2 enabled |

The Gradle release config reads these values from `frontend/android/keystore.properties`.

## Important rules

1. **Never delete or regenerate `notesify-release.keystore`.** Replacing it changes the signing certificate and breaks in-place updates.
2. **Never distribute the debug APK as an update.** Debug builds use the Android debug keystore (`CN=Android Debug`), which does not match the release certificate.
3. **Increment `versionCode` for every release** in `frontend/android/app/build.gradle` (currently `8`, `versionName` `1.5.1`). Android needs a higher version code to install an update over an existing release.
4. If a phone already has an APK signed with a different key (for example a debug build or an older build made with another keystore), that one-time conflict can only be fixed by uninstalling the old app before installing a release-signed build. From then on, use the release key above for every build.

## Build a release APK with the correct key

From the repository root:

```powershell
cd frontend
npm run build:android
npx cap sync android
cd android
.\gradlew.bat assembleRelease
```

Output:

```text
frontend/android/app/build/outputs/apk/release/app-release.apk
```

## Verify the APK signature

The certificate SHA-256 must match the value above before publishing an update:

```powershell
$apksigner = "$env:LOCALAPPDATA\Android\Sdk\build-tools\36.0.0\apksigner.bat"
& $apksigner verify --print-certs frontend/android/app/build/outputs/apk/release/app-release.apk
```

Expected certificate SHA-256 digest:

```text
f0aa9310f12d73b333cc58aaf88909eb132214f2ea8ea7b3e85d4f80f6437f1f
```
