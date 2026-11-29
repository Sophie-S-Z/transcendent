# Transcendent

**One held blink, one whole task.** Transcendent lets a person who can move only one muscle use a computer. A webcam sees a held blink, and any key or assistive switch works too. In place of one letter at a time, the app offers the next whole action, such as "Reply to Mom", and one signal confirms it.

**[Try it now](https://sophie-s-z.github.io/transcendent/)** (press the space bar in place of a blink) · [Download for Windows, Mac and Chrome](https://github.com/Sophie-S-Z/transcendent/releases/latest) · [Getting Started Guide](GETTING_STARTED.md) · [Privacy policy](PRIVACY.md)
<!-- Add the demo video link here: · [Demo video](https://youtu.be/...) -->

![The Transcendent home screen. The lit card at the top is the next predicted action. Smaller cards below offer Reply to Mom, Say aloud, Message Sam, and Call for help.](docs/screenshot.jpg)

| An 8-word reply to Mom | Signals |
| --- | --- |
| Scanning keyboard | 81 |
| Transcendent | 3 |

The counts come from a simulated user that never makes a mistake. Over all 10 test tasks, the median was 15 signals on the keyboard and 3 with Transcendent. See [Evaluation](#evaluation).

All processing occurs in the browser. No camera frame and no workspace content leaves the device. There is no server and no account. The build adds a Content Security Policy that allows scripts from the site only, and network requests only to the Tier 1 model hosts and to ntfy.sh for the optional phone alert.

## Why it matters

I read that many people who can move only one muscle still type one letter at a time, often at one word per minute or less. I started Transcendent so that a short reply to someone they love can take three blinks.

Some people can move only one muscle. ALS, a high spinal cord injury, a stroke, or cerebral palsy can take away speech and hand control. About 30,000 people in the United States live with ALS alone ([CDC, 2018 data](https://cdc.gov/als/media/pdfs/2024/05/FAQS-Prevalence-2018.pdf)).

Their usual tool is a switch that scans a keyboard one letter at a time. For these systems, "rates of 1 wpm and lower are common" ([arXiv 1712.10073](https://ar5iv.arxiv.org/html/1712.10073)). Transcendent asks for one choice per action in place of one choice per letter.

## Install

Transcendent is free in three forms. Each one works with a held blink or with any key or switch.

| Form | Use it for | Get it |
| --- | --- | --- |
| Web app | Mail, messages, a calendar, and notes in the browser | Open https://sophie-s-z.github.io/transcendent/. There is nothing to install. |
| Chrome extension | Real web pages, one site at a time | [Install the Chrome extension](#install-the-chrome-extension) |
| Desktop app (Transcendent Switch) | Any app on the computer, with one key press for each held blink | [Install on Windows](#install-on-windows) or [Install on macOS](#install-on-macos) |

All the downloads are on the [latest release page](https://github.com/Sophie-S-Z/transcendent/releases/latest). The files have no paid signature yet, so Windows and macOS show a warning the first time. The steps below go past each warning.

### Install the Chrome extension

The extension is not in the Chrome Web Store yet. You can load it for free in Chrome 114 or later.

1. Download [transcendent-extension.zip](https://github.com/Sophie-S-Z/transcendent/releases/latest/download/transcendent-extension.zip).
2. Unzip the file into a folder that you keep, for example `Documents/Transcendent extension`. Chrome loads the extension from this folder each time it starts. Do not move or delete the folder.
3. In Chrome, type `chrome://extensions` in the address bar and press Enter.
4. Turn on "Developer mode" at the top right.
5. Select "Load unpacked".
6. Select the folder from step 2. It is the folder that holds `manifest.json`.
7. Select the puzzle icon at the right of the address bar. Select the pin next to Transcendent.
8. Open a web page and select the Transcendent icon. The side panel opens.
9. Chrome opens a tab that asks for the camera. Select "Allow", then close the tab. To use only a key or a switch, turn off the camera in the panel.
10. In the panel, select "Turn on" for the site. The extension reads only the sites that you turn on.

To update the extension, download the new zip and replace the files in the same folder. Then select the reload arrow on the Transcendent card in `chrome://extensions`.

### Install on Windows

You need Windows 10 or 11 on a 64-bit computer.

1. Open the [latest release page](https://github.com/Sophie-S-Z/transcendent/releases/latest).
2. Under "Assets", download the file that ends in `-setup.exe`.
3. If the browser says that the file is not commonly downloaded, select "Keep". In Microsoft Edge, select "...", then "Keep", then "Show more", then "Keep anyway".
4. Open the file.
5. Windows SmartScreen says "Windows protected your PC". Select "More info".
6. Select "Run anyway".
7. Complete the installer. It installs for your account only, so it does not ask for an administrator password. If the computer has no Microsoft Edge WebView2, the installer downloads it.
8. Open Transcendent Switch from the Start menu.
9. The app asks for the camera. Select "Allow". If the camera does not start, open Settings > Privacy & security > Camera. Turn on "Camera access" and "Let desktop apps access your camera". Then close and open the app again.
10. Select "Calibrate" and follow the steps in the window.
11. Set up the On-Screen Keyboard in scan mode. The steps are in [desktop/README.md](desktop/README.md#turn-on-the-on-screen-keyboard).

An IT department can use the `.msi` file from the same page in place of the `-setup.exe` file. The `.msi` file needs an administrator.

### Install on macOS

You need a Mac with Apple silicon (M1 or later). An Intel Mac cannot run this build. Nobody tested the app on a Mac yet, so tell us about each problem in an [issue](https://github.com/Sophie-S-Z/transcendent/issues).

1. Open the [latest release page](https://github.com/Sophie-S-Z/transcendent/releases/latest).
2. Under "Assets", download the file that ends in `_aarch64.dmg`.
3. Open the file. Drag Transcendent Switch to the Applications folder.
4. Open Applications and open Transcendent Switch.
5. macOS says that it cannot verify the developer. Select "Done", or "OK" on an older macOS.
6. Open System Settings > Privacy & Security. Scroll down to "Security".
7. Next to the message about Transcendent Switch, select "Open Anyway". Type your Mac password.
8. Select "Open Anyway" again. macOS remembers this choice.
9. The app asks for the camera. Select "Allow". If the camera does not start, open System Settings > Privacy & Security > Camera, turn on Transcendent Switch, and open the app again.
10. Select "Calibrate" and follow the steps in the window.
11. Hold one blink. macOS asks for the Accessibility permission, because the app sends a key. Select "Open System Settings". Turn on Transcendent Switch, then quit the app and open it again.
12. Set up Switch Control. The steps are in [desktop/README.md](desktop/README.md#turn-on-switch-control).

If macOS says that the app "is damaged", the download kept a quarantine flag. Open Terminal and run `xattr -cr "/Applications/Transcendent Switch.app"`. Then do step 4 again.

### Make a release

The "Apps" workflow builds the Windows installers, the macOS disk image, and the extension zip on each pull request that changes them. To publish a release:

1. Set the same version in `desktop/src-tauri/tauri.conf.json` and in `extension/vite.config.ts`, for example `0.2.0`.
2. Merge the change to `main`.
3. On GitHub, select Releases > "Draft a new release". Create the tag `v0.2.0` on `main`, and select "Publish release".

The tag starts the workflow. It checks that the tag matches both versions, and then it adds the four files to the release.

## How it works

1. A built-in workspace (mail, messages, calendar, notes) with sample data lists every valid action for its state (`src/core/workspace.ts`).
2. A predictor ranks that list. Tier 0 uses rules and action counts (`src/core/predict.ts`). Tier 1 asks a small open model in the browser through WebLLM and falls back to Tier 0 after 1.5 seconds (`src/core/tier1.ts`). The app drops every predicted ID that is not in the list.
3. The screen shows the top 4 actions and "Something else". An action can be a one-blink intent: a goal in another app, such as "Reply to Mom" from the inbox. The ranker looks ahead 2 go or open steps, only to items that wait for the user (unread mail, an open invitation, an unanswered message, an open to-do), and one select makes the trip (`src/core/predict.ts`). Each step is a valid action in its state, and Undo goes back to the state before the trip. "Message" the caregiver and "Call for help" are fixed items on the home screen, and "Call for help" is also in "Something else", so it is 2 signals away. "Something else" shows the groups first and then the next 4 predictions, so a goal in places 5 to 8 costs one more select. A highlight moves through the items, and one signal selects the highlighted item (`src/screens/Loop.tsx`).
4. Send and delete actions need a second select on a confirm screen. Other actions show an Undo bar for 5 seconds.
5. "Say aloud" on the home screen speaks a phrase to the person in the room with the browser voice. The list has the user's phrases, some fixed phrases, and "Write my own" (`src/screens/Loop.tsx`).
6. Free text uses three complete drafts, then a row-column scanning keyboard with the most frequent letters first. The first row of the keyboard holds 4 next-word suggestions, so each letter row waits for one item and not for four (`src/text/entry.ts`).

While the eyes are closed, the highlight stays on the item that the user saw. A close in the first 300 ms of an item takes the item before it, because people react late to a moving light. When the hold time ends, a two-note chime sounds and the voice of the browser says the label, so the user knows the result before they open their eyes (`src/input/useScan.ts`, `src/ui/sound.ts`).

"Call for help" can also alert a phone. On the setup screen, "Pair a phone" makes a random ntfy topic and shows it as a QR code. The caregiver installs the free ntfy app, scans the code, and allows alerts. After that, each confirmed "Call for help" sends the help text to the phone as an urgent alert, and the message also goes to the caregiver chat. Only the help text leaves the device, and test sessions send no alert (`src/core/alert.ts`).

A held blink comes from the MediaPipe Face Landmarker eye-blink scores. A calibration of about 16 seconds (natural blinks, a look down at the keyboard, and one held blink) sets the threshold above the look-down level and sets the hold time. A 1-minute reading test checks for false selects and raises the hold time if a natural blink came close to it (`src/input/blink.ts`).

## Evaluation

The baseline mode uses the same workspace with fixed category menus and the scanning keyboard only: no ranking, no drafts, and no word suggestions. With "Test mode" on, "Start test session" on the setup screen runs the 10 tasks, the 5 "Call for help" tests, and hold-out tasks. The app records signals, time, errors, and prediction hits for each task, and the results screen exports the log as CSV (`src/eval/`).

During a test task in Tier 0 or Tier 1, the header shows the baseline count for the same task next to the live count: the measured median when the log has one, else the simulated best case.

`npm run simulate` runs a simulated user that uses only the space bar and always selects the correct item. Its counts are the lowest possible for this design. They are not results from people. On 29 November, the median was 15 signals for the baseline and 3 signals for Tier 0.

A scanning user pays in seconds, because each item waits for the highlight. At a 300 ms step, Tier 0 takes less time than the baseline on 9 of the 10 tasks. Task 6 (archive a read email) takes 3.3 s against 2.6 s, because the goal is not in the predictions and "Something else" adds one select before the groups.

### Demo scenarios

In test mode, the setup screen has a scenario list. "Evaluation" is the measured set above. Five more packs give the demo its own sample data, tasks, and automatic checks: Needs and care, Work mail and calendar, Study, Health, and Judges’ live demo. A sixth pack, Setup, is a 2-step checklist for the caregiver on the setup screen. The profiles in the packs are illustrative. They are not real people. The log records the scenario with each task (`src/eval/scenarios.ts`).

### What the tests taught us

Friends and family tried the app over the Thanksgiving break. Their feedback gave three concerns, and the last night went to them:

1. **"I did not know what I picked until I opened my eyes."** The highlight kept moving during the hold, so a select could land on the next item. Now the highlight locks when the eyes close. A chime and the spoken label confirm the select while the eyes are still closed, and a "Selected" banner shows it after they open.
2. **"One late blink cost me a full round."** A close in the first 300 ms of an item now selects the item before it (the reaction grace, 0 to 500 ms in the settings). The first item, which is the most likely one, gets 1.5 times the step time. After a round with no select, the next round is 20% slower. A thin bar in the highlighted card shows the time left.
3. **"It looks like a prototype."** The test controls now hide behind a "Test mode" switch. The caregiver can set a theme (Chrome night, Monet day, High contrast), the text size, the highlight style, the voice, and auditory scanning, and the user can change most of them by scan from "Something else", then "Preferences". The caregiver's name goes on the caregiver chat, and up to 3 "My phrases" come first in its replies.

These fixes came after the test sessions, so no tester used them yet. The sessions gave feedback, not measured numbers.

### Limits

- No person with a motor impairment tested the app. The testers were friends and family, and none of them has a motor impairment.
- The sample data and the reply drafts were written with knowledge of the 10 tasks. The hold-out tasks, written by a second person after the code freeze, check this bias.
- The keyboard has no capital letters.

## Chrome extension (Phases 1 and 2)

The extension runs the same loop on real web pages. A page reader lists the visible links, buttons, fields, and headings, and the ranker only ranks that list (`extension/`).

- The extension asks for no site at install. The caregiver turns on each site by name in the side panel.
- Send, post, pay, delete, and submit actions always open a confirm screen with Cancel first. A button whose page name differs from its visible text shows both names.
- The extension refuses every click and every text entry on a page with a card field.
- A held blink selects when the eyes open. A held blink of 3 seconds, or the Escape key, stops the scan.
- Each action goes to a log on the device. The log keeps the newest 5,000 actions. The panel can export or delete it.
- Tier 0 ranks the page actions. The extension has no Tier 1 model, because Chrome Web Store rules forbid code that loads from the web, and WebLLM loads its model library from GitHub. The end-to-end test checks that the package holds no such code.

To install it, see [Install the Chrome extension](#install-the-chrome-extension). To load a local build, run `npm run build:extension` and load `extension/dist` with the same steps. The demo sites for the Phase 1 gate are in `public/demo-sites` (mail, video, shop). `npm run test:extension` runs the end-to-end test, which includes hostile pages with hidden and fake buttons. `extension/STORE.md` has the Chrome Web Store listing and the upload steps.

## Desktop app for Windows and macOS (Phases 3 and 4)

A small Tauri app has two modes (`desktop/`):

- **Switch:** one held blink sends one Space key press to the whole system. The Windows On-Screen Keyboard in scan mode, or Switch Control on macOS, then controls any app.
- **Predict (Windows only):** the app reads the controls of the app in front with Windows UI Automation. The same Tier 0 rules as the extension rank them (`src/core/actions.ts`), and one held blink runs the highlighted control. It never types into a password field.

See `desktop/README.md`. The "Apps" GitHub workflow lints and tests the Rust code on Windows and macOS. It builds the Windows installers and a macOS disk image, and a version tag publishes them (see [Make a release](#make-a-release)). Nobody tested the macOS app on a Mac yet.

## Run

```sh
npm install
npm run dev
```

## Check

```sh
npm run check      # lint, type check, unit tests
npm run build
npm run test:extension
npx vite preview --port 4173 & npm run simulate
```

The two browser tests use `playwright-core`. Set `CHROME` to the path of a Chrome or Chromium binary, or run `npx playwright install chromium` once.

## Stack

TypeScript, React, Vite, Tailwind CSS, MediaPipe Face Landmarker, WebLLM, Paper Shaders (the grain backdrop, the liquid chrome mark, and the dithered loader), Tauri (the Windows switch), Unbounded (headings) and Familjen Grotesk (all other text and numbers). The face model is in `public/models`. The MediaPipe WebAssembly files are copied from `node_modules` on install.
