# Deen Companion for Android

Version 0.3.6 updates the native Deen Alarms package (com.abdulaibah.deen.alarms). Install as an update using the same signing key to keep native preferences. Avoid upgrading immediately before a scheduled prayer because Android reschedules alarms during an update.

The Deen tab loads https://deen-companion-six.vercel.app/dashboard in Android WebView. Online content depends on the deployed site. WebView storage is separate from Chrome and the existing WebAPK. Approximate location, camera and microphone access require consent. The Alarms, Reminders and Giving screens use local data. Payment links open externally after confirmation. Support Deen is email only.

Before release, test permission denial and approval, Back navigation, offline retry, reminder destinations and cancellation of external links on a phone. Check the next scheduled prayer after updating. Verify browser-only features such as sign-in, backup import and downloads separately in WebView.

## Navigation

The updated dashboard has five tabs and a reminder bell. Prayer and Settings open the native controls when the matching website and Android shell are both active. Older pages retain the native tab bar so alarms and reminders remain accessible. If the site cannot load, open Alarms from the retry screen. Test this handoff with the matching deployment before wider distribution.

## Phone trial

1. Open **Deen Companion** and choose **Prayer → Prayer alarms** or the fallback **Alarms** tab. Allow notifications and **Alarms & reminders**. The alarm volume is separate from notification volume. Start with a comfortable alarm volume.
2. Open **Alarm test settings** and tap **Test adhan in 30 seconds**, then lock the screen. Check that playback starts, unlock the phone if needed, and use **Stop adhan** in the notification or **Stop adhan** in the app.
3. Select a city or enter latitude and longitude in decimal degrees. West and south are negative. Use a location in the phone's current time zone. Update the location manually when travelling.
4. Pick the calculation method and preview the times. Compare with the local mosque. The app uses standard Asr. Set each prayer to Off, Notification or Adhan and choose an optional early reminder. Choose one of three recordings and a playback level.
5. Tap **Save and enable daily alarms**. Verify the next alarm. Disable overlapping browser reminders if desired. The trial never changes your existing WebAPK.
6. Check alarm delivery in airplane mode and after restarting and unlocking the phone. Android can suppress playback after force-stop, when permissions are revoked or when the system blocks alarm audio. If a prayer is marked unavailable, consult a local timetable.

The app keeps coordinates and choices in private local preferences. It schedules the next occurrence of each enabled alarm with Android AlarmManager and reschedules on delivery, reboot, package update, permission grant, and clock or zone changes. It uses a foreground playback service with alarm audio attributes. It does not alter the system volume, override Do Not Disturb or request a battery optimization exemption.

## Windows build

Use Node 24, an installed JDK with JAVA_HOME pointing to it, and the existing npm dependencies. Set DEEN_SDK to a private folder outside the repository. It defaults to `../../.deen-sdk` relative to this folder.

- Set ANDROID_JAR to the Android 35 platform android.jar and ANDROID_BUILD_TOOLS to the directory for Android build tools 35.0.0. Defaults are the extracted Google platform and build tools under DEEN_SDK/ready.
- Put [Adhan Java 1.2.1](https://repo.maven.apache.org/maven2/com/batoulapps/adhan/adhan/1.2.1/adhan-1.2.1.jar) in DEEN_SDK as adhan.jar. The build checks its SHA-256. The MIT license and the three audio credits are packaged under Credits.
- Run `node android-trial/check.mjs` from the Deen repo for offline schedule tests, then `node android-trial/build.mjs` for the signed local trial. The build also runs the schedule tests. It writes `android-trial/out/Deen-Companion.apk` and checks its signature and package identity.
- Keep the generated local key and password files private in DEEN_SDK. Reuse them for trial updates. This is not the release signing identity.
- For an unsigned Android App Bundle, save [bundletool 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3) as `DEEN_SDK/bundletool-all-1.18.3.jar`. Run `node android-trial/build.mjs --bundle` to check its digest, package the module and validate `android-trial/out/Deen-Companion-unsigned.aab`. Keep the trial key separate from the Play upload key.

## Backup verification

Export depends on the matching Settings page being deployed. Test it with a disposable profile. Pick a destination and wait for Android to confirm success. Cancel once and verify no success appears. Import a valid backup and check restored progress after reloading. Check a malformed file and a cancelled import. Phone alarms, permissions and location are separate from the backup. Never include backups or signing material in a bug report.

The tests compare 200 times for two methods across five cities against the web app within two minutes. Scheduling checks cover eight methods, disabled prayers, 10-minute reminders, day rollover and daylight saving dates. These comparisons do not establish religious accuracy or device delivery.
