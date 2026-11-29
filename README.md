# Transcendent

Transcendent lets a person finish computer tasks with one signal. The signal is a held blink or a press of any key or switch. The app predicts the next full action, and the user confirms it with one signal.

All processing occurs in the browser. No camera frame and no workspace content leaves the device. There is no server and no account. The build adds a Content Security Policy that allows scripts from the site only, and network requests only to the Tier 1 model hosts and to ntfy.sh for the optional phone alert.

Live app: https://sophie-s-z.github.io/transcendent/

Privacy: see the [privacy policy](PRIVACY.md).

New to the app? Read the [Getting Started Guide](GETTING_STARTED.md).

## Why it matters

Some people can move only one muscle. ALS, a high spinal cord injury, a stroke, or cerebral palsy can take away speech and hand control. About 30,000 people in the United States live with ALS alone ([CDC, 2018 data](https://cdc.gov/als/media/pdfs/2024/05/FAQS-Prevalence-2018.pdf)).

Their usual tool is a switch that scans a keyboard one letter at a time. For these systems, "rates of 1 wpm and lower are common" ([arXiv 1712.10073](https://ar5iv.arxiv.org/html/1712.10073)). Transcendent asks for one choice per action in place of one choice per letter. In the simulated test below, an 8-word reply took 83 signals on the scanning keyboard and 3 with Transcendent.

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

`npm run simulate` runs a simulated user that uses only the space bar and always selects the correct item. Its counts are the lowest possible for this design. They are not results from people. On 29 November, the median was 16 signals for the baseline and 3 signals for Tier 0.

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

To load it, run `npm run build:extension`. Open `chrome://extensions`, turn on Developer mode, select "Load unpacked", and select `extension/dist`. The demo sites for the Phase 1 gate are in `public/demo-sites` (mail, video, shop). `npm run test:extension` runs the end-to-end test, which includes hostile pages with hidden and fake buttons. `extension/STORE.md` has the Chrome Web Store listing and the upload steps.

## Desktop app for Windows and macOS (Phases 3 and 4)

A small Tauri app has two modes (`desktop/`):

- **Switch:** one held blink sends one Space key press to the whole system. The Windows On-Screen Keyboard in scan mode, or Switch Control on macOS, then controls any app.
- **Predict (Windows only):** the app reads the controls of the app in front with Windows UI Automation. The same Tier 0 rules as the extension rank them (`src/core/actions.ts`), and one held blink runs the highlighted control. It never types into a password field.

See `desktop/README.md`. The "Desktop app" GitHub workflow lints and tests the Rust code on Windows and macOS. It builds the Windows installers and a macOS disk image. Nobody tested the macOS app on a Mac yet.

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
