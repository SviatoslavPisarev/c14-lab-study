# C-14 Lab Study

A free study app for the FDNY C-14 Certificate of Fitness exam (supervising chemicals in non-production laboratories). It has 54 short lessons, each with a narrated video and review questions, a quiz for every chapter, and a timed 50-question practice exam. It works offline, needs no account, and keeps your progress on your own device.

> [!IMPORTANT]
> **This app was built with Claude, an AI made by Anthropic, so it may contain inaccurate information.**
>
> **It is not affiliated with, endorsed by or approved by the FDNY or the City of New York.**
>
> **Everyone who uses this app should consult the official FDNY booklet for accurate information:** [FDNY C-14 study material](https://www.nyc.gov/assets/fdny/downloads/pdf/business/cof-c14-noe-study-materials.pdf). If the app and the booklet differ, follow the booklet.

The lessons and questions are based on the edition of that booklet revised in January 2026, and each one shows its booklet page. The booklet is FDNY's copyright, so it is linked here and not included. All questions were written for this app. None are real exam questions.

## Install it

For Windows, Mac and Android, get the file from the [latest release](../../releases/latest).

### iPhone or iPad (iOS 16.4 or newer)

There is no file to download. The app is a web page that you put on your Home Screen.

1. Open <https://sviatoslavpisarev.github.io/c14-lab-study/> in **Safari**.
2. Tap **Share**. On newer iPhones it is in the **•••** menu beside the address.
3. Tap **Add to Home Screen**. If you don't see it, tap **View More** first or scroll down. Leave **Open as Web App** on, and tap **Add**.
4. Open **C-14 Study** from your Home Screen, and always use it from there. Safari and the Home Screen app keep separate progress.
5. To study without internet, open a chapter, scroll to **Videos offline**, and tap **Save**.

### Before you install a file

The app isn't in any app store and has no paid certificate from Microsoft or Apple. So Windows, Mac and Android warn you the first time. The steps below show what to press. Only do this for a file that you downloaded from this page.

### Windows 10 or 11

1. Download `C-14-Lab-Study-Windows-Setup.exe` and open it.
2. If you see "Windows protected your PC", select **More info**, and then **Run anyway**.
3. Follow the steps. The app is then in your Start menu.

### Mac (Apple silicon or Intel, macOS 11 or newer)

1. Download `C-14-Lab-Study-Mac.dmg`, open it, and drag **C-14 Lab Study** to **Applications**.
2. Open the app. Your Mac says that it can't check the app. Close that message.
3. Open **System Settings**, then **Privacy & Security**. Scroll down and select **Open Anyway** beside the app's name.
4. Select **Open** in the message that follows. You only do this once. ([Apple's own instructions](https://support.apple.com/en-us/102445))

### Android 8 or newer

1. Download `C-14-Lab-Study-Android.apk` on your phone and open it.
2. If your phone asks, allow your browser or file app to **install unknown apps**, and then go back.
3. Select **Install**. If Google Play Protect asks, choose to install anyway.

To update later, install the new file over the old one. Your progress stays.

### Chrome or Edge, without a file

The web page also installs from Chrome and Edge on any computer or Android phone. Look for **Install** in the browser's menu.

### Watch faster

Hold the right side of a playing video to run it at 2x. Let go to return to normal speed.

### Videos without internet

Lessons, questions and tables always work offline. Videos play from the internet until you save them. To save a chapter's videos, open the chapter, scroll to **Videos offline**, and select **Save**. The app gets vertical videos on a phone and wide ones on a computer.

### Move your progress to another device

Open **Progress**, then **Export file**, and send the file to your other device. There, open **Progress** and **Import file**. Importing adds to what is there and never removes anything.

---

## For developers

One codebase: React and TypeScript for the pages, and [Tauri 2](https://v2.tauri.app) to put them in an app for each device. You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run build
npm run preview
```

Then open http://localhost:4173. Offline use needs the built version, not `npm run dev`. For an installed app, also install [Rust and Tauri's requirements](https://v2.tauri.app/start/prerequisites/), and run `npx tauri build`.

| Folder | Contents |
|---|---|
| `content/` | Everything the learner reads: lessons, questions, tables and video scripts |
| `src/` | The app's pages. `src/device.ts` is the only file that knows if it runs in a browser or an installed app |
| `src-tauri/` | The installed apps. `src-tauri/gen/android` is the Android project |
| `video/` | Makes the videos from their scripts |
| `tests/` | Browser tests, in `tests/installed` the tests for the finished apps, and in `tests/iphone` the test on an iPhone simulator |

### Change the content

The content is separate from the app's code. Every fact, question and script records its booklet page, and says which labs it applies to: pre-existing, new Fire Code or all. Unclear points in the booklet are in [CONTENT_NOTES.md](CONTENT_NOTES.md). For a new edition of the booklet, change the files in `content/` and the `source` in `content/course.json`.

- `npm run check` checks every question, table, page reference and video file. `npm run build` runs it first.
- `node tools/check-content.mjs --booklet FOLDER` also looks up each number on its cited page. The folder holds the booklet's text, one file per PDF page (`p001.txt` and so on). Keep it outside this project.
- `npx playwright install chromium webkit`, then `npm test`, uses the app at phone and computer sizes. Set `WEBKIT=1` to include the tests in Safari's engine.
- `node tests/live.mjs ADDRESS`, after `npm run build`, checks the published website: every video, and the app in the engines of Safari and Chrome. The "Publish the web app" workflow runs it after each publication.
- `node tests/iphone/run.mjs`, on a Mac with Xcode and [XcodeGen](https://github.com/yonaskolb/XcodeGen), uses the app with real taps on an iPhone simulator: in Safari, from the Home Screen and without a connection.

### Rebuild the videos

Each script in `content/*/videos.json` makes a 9:16 and a 16:9 version, laid out separately. You need FFmpeg with libx264.

```
cd video
npm install
node voice.mjs       # narration and phrase times. Downloads the voice model from Hugging Face. Add a lesson number to do only one, such as 4.1
python align.py      # checks caption timing against the audio. Needs: pip install pocketsphinx
node run-all.mjs     # draws and encodes every video
cd ..
node tools/media-manifest.mjs
```

[video/README.md](video/README.md) has the details. The scenes are drawn in `video/lib/`.

### Publish a version

**Once, before the first release**

1. Make the repository public. GitHub Pages is free only for public repositories, and the installed apps load their videos from there.
2. In **Settings > Pages**, set **Source** to **GitHub Actions**. The "Publish the web app" workflow then puts the website online, with the videos.
3. Make an Android signing key. Android only installs an update that has the same key as the version before, so **keep the key and its password safe, and never put them in this repository**. You need Java for its `keytool` command. On Windows, `winget install EclipseAdoptium.Temurin.21.JDK` installs it. Then open a new PowerShell window:

   ```
   keytool -genkeypair -v -keystore "$HOME\c14-android.jks" -storetype PKCS12 -alias c14 -keyalg RSA -keysize 4096 -validity 10950
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\c14-android.jks")) | Set-Clipboard
   ```

   The first command asks for a password. The second copies the key as text.
4. In **Settings > Secrets and variables > Actions**, add three repository secrets:

   | Name | Value |
   |---|---|
   | `ANDROID_KEY_BASE64` | The text from the second command |
   | `ANDROID_KEY_ALIAS` | `c14` |
   | `ANDROID_KEY_PASSWORD` | Your password |

**For every version**

1. Change `version` in `package.json` and `src-tauri/Cargo.toml`, for example to `1.0.1`.
2. Push a tag with the same number: `git tag v1.0.1`, then `git push origin v1.0.1`.
3. GitHub Actions builds the Windows, Mac and Android files, installs each one and tries it. If all of that works, it makes a **draft** release. Check it under **Releases**, and publish it.

If you copy this project to another account, change `homepage` in `package.json`. The apps look for their videos there.

### A native iPhone app

The project is ready for one, but Apple only allows installing it with an [Apple Developer account](https://developer.apple.com/programs/). On a Mac with Xcode, run `npx tauri ios init` once, set your team as `bundle.iOS.developmentTeam` in `src-tauri/tauri.conf.json`, and then run `npx tauri ios build`. The icons are already in `src-tauri/icons/ios`.

### License

The app's code, lessons, questions, pictures and videos are under the [MIT License](LICENSE).

These parts were made by others and keep their own terms. All of them may be shipped with the app, and [public/licenses.txt](public/licenses.txt) has the full list:

| Part | License |
|---|---|
| Barlow fonts | SIL Open Font License 1.1. The fonts may not be sold on their own |
| Narration voice (Kokoro) and Material Design Icons | Apache License 2.0 |
| React, Tauri and most code libraries | MIT, Apache 2.0, BSD, ISC and similar |
| Five small libraries inside the installed apps (`cssparser`, `cssparser-macros`, `dtoa-short`, `option-ext`, `selectors`) | Mozilla Public License 2.0, used unchanged |

FDNY's booklet is not part of this project. It belongs to FDNY, and the app only links to it. The videos have no music.

### Credits

The narration is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voice `af_heart`. The fonts are [Barlow](https://github.com/jpt/barlow) (SIL Open Font License). Some icons are from [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0). The app lists all licenses under **Progress**.
