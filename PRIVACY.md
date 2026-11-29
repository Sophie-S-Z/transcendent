# Privacy policy

This policy covers the Transcendent web app, the Chrome extension, and the desktop app for Windows and macOS.

Transcendent has no account, no server, and no analytics. We do not collect, sell, or share your data.

## Camera

The camera frames go to MediaPipe, which runs on your device to detect a held blink. The frames are never stored and never sent anywhere. Keys work without the camera.

## What you see and do

The web app's workspace, the web pages the extension reads, and the app controls the desktop app reads on Windows stay on your device. Transcendent only uses them to list and run the actions you can select.

## What is stored on your device

- **Settings** are in the local storage of the browser, the extension, or the desktop app.
- **The action log** is in the same local storage. In the extension and in Predict mode of the desktop app, it holds the time, the site or app, the action name, and its risk level, and you can export it as a CSV file or delete it. In the web app, it holds the timing of each practice task, and you can export it from the results screen. To delete it there, clear the site data for the web app in your browser.

## Network requests

The web app loads its own files from its site. Apart from that, Transcendent makes only these requests, and only from the web app:

- **Tier 1 model download.** When you choose Tier 1 mode, the web app downloads a small language model from Hugging Face (`huggingface.co`) and its model library from GitHub (`raw.githubusercontent.com`). The model then runs on your device. Nothing you do is sent.
- **Phone alert.** If you pair a phone, the help action sends the text "I need help now. Please come." to your private topic on ntfy.sh. The test button sends a short test text. Nothing else is sent.

These services, and GitHub Pages, which hosts the web app, see your IP address like any web server. Their own privacy policies apply.

The Chrome extension and the desktop app make no network requests.

## Changes and contact

We will update this page if this changes. For questions, open an issue at https://github.com/Sophie-S-Z/transcendent/issues.
