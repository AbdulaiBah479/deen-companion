# Deen Companion Android beta

## Candidate

Version 0.3.5 uses Android package `com.abdulaibah.deen.alarms` and version code 8. The trial APK uses a private test certificate. Confirm the permanent package name and signing arrangement before the first Play upload. A differently signed Play install may require removing a trial installation. Record native alarm choices before uninstalling. Web progress and native alarm choices use separate storage.

## Pilot

Start with a small group that can check different phone models and network conditions. Include a device with a fresh install and one upgrading from the trial. Ask for the phone model, Android version, app version, steps, expected result and observed result. Never request an exact location, credentials, backup files, personal prayer logs or payment details.

| Area | Trial task | Success |
| --- | --- | --- |
| First launch | Decline location, select a city, then try automatic location | The choice is respected and progress survives |
| Prayer times | Compare five times, calculation method and Asr convention against a local timetable | Differences are understood and displayed settings are clear |
| Alerts | Check comfortable volume, test one adhan while locked, restart and unlock once | Correct sound, stop action and next scheduled prayer |
| Reminders | Enable one practice and disable another | Only the selected one appears and opens its intended feature |
| Offline | Read a saved chapter offline, use Dhikr, reconnect and retry the dashboard | Saved progress persists and the network page recovers |
| Learning | Open Quran, translation, Hadith, Quiz, Learn and practice playback | Correct text, verse range, progress and navigation |
| Backup | Use a disposable profile to export, cancel, import and reject a malformed file | No false success, no unexpected changes to the device schedule |
| Giving | Open the recipient confirmation, cancel, then check the external destination | Correct recipient and no charge or payment data in Deen |
| Accessibility | Try larger text, screen reader labels, dark mode, rotation and system Back | Controls stay readable and reachable |

## Release gates

- Review the matching website build, operator contact and production origin before promotion. The Android WebView reads the hosted version. The export handoff requires the updated Settings page.
- Validate real account recovery, sync and deletion with a dedicated test account if accounts are enabled. Verify production service configuration, error reporting, backups and rollback.
- Have a qualified reviewer check the religious content, citations and regional prayer conventions. Calculation comparisons alone do not establish accuracy.
- Confirm audio and text redistribution rights, privacy disclosures, Play data declarations and the release signing key. Keep signing credentials outside Git.
- Check native JSON save and import on a phone after the website update. Verify a second Android device. Check Safari on a physical iPhone before advertising iPhone support.
- Resolve any lost data, missed alarms, broken navigation, incorrect donation destination or privacy issue before widening the pilot.

## Draft Play listing

**Deen Companion**

Read Quran, check prayer times and set personal reminders.

Choose a city, review your prayer times and select a notification or adhan for each prayer. Build a routine with reminders for reading, remembrance and study. Explore hadith, duas, quizzes and a giving directory.

Android schedules saved prayer alarms locally. Online features need an internet connection. Notification and alarm permissions are needed for scheduled alerts. Location is optional. Check prayer times against your local mosque.
