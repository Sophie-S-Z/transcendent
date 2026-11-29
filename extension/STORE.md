# Chrome Web Store submission

The text and answers to paste into the Chrome Web Store Developer Dashboard, and the steps to upload.

## Store listing

**Name:** Transcendent

**Short description** (100 characters, the limit is 132; it is the manifest description):

> Use web pages with one signal: a held blink or any key. The camera and the page stay on this laptop.

**Full description:**

> Transcendent helps a person who can make only one signal use the web. The signal is a held blink, seen by the laptop camera, or a press of any key.
>
> Open the side panel on a web page. Transcendent lists the links, buttons, fields, and headings you can see on the page. It puts the likely next actions first and highlights them one at a time. A held blink or any key selects the highlighted action.
>
> - A caregiver turns on each site by name. The extension asks for no site at install.
> - Send, post, pay, delete, and submit actions open a confirm screen with Cancel first.
> - The extension refuses clicks and text entry on pages with a card field.
> - A held blink of 3 seconds, or the Escape key, stops the scan.
> - Each action goes to a log on this computer. You can export the log as a CSV file or delete it.
>
> The camera frames and the page content stay on this computer. Transcendent has no account, no server, and no analytics.

**Category:** Accessibility

**Language:** English

**Icon:** the package holds `icons/icon-128.png` (96 px artwork with 16 px of transparent padding). Upload the same file if the dashboard asks for a store icon.

**Screenshots** (1280x800 PNG, at least 1, up to 5). Use the demo sites in `public/demo-sites`, served with `npx vite preview`:

1. The mail demo with the side panel open and an action highlighted.
2. The side panel setup view, with a site being turned on.
3. The confirm screen for a Send action, with Cancel first.
4. The checkout demo, where the panel shows only scroll and move actions, because the page has a card field.
5. The log section with the Export and Delete log buttons.

**Privacy policy URL:** https://sophie-s-z.github.io/transcendent/privacy.html (from `public/privacy.html`; it goes live when the site deploys from `main`). The dashboard requires it, because the extension handles website content and uses the camera.

## Single purpose

> Transcendent lets a person with very limited movement use the web page in the current tab with one signal, a held blink or any key, by highlighting the page's actions one at a time and running the one they select.

## Permission justifications

**activeTab:** A click on the toolbar button grants access to the current tab. The side panel then reads the tab's address to show the site name and offer to turn the site on.

**scripting:** The side panel injects the page reader (`content.js`, inside the package) into a tab on a site the caregiver turned on. The reader lists the page's actions and runs the selected one.

**sidePanel:** The whole interface is in the side panel. The toolbar button opens it, so it stays open beside the page.

**storage:** `chrome.storage.local` keeps the settings, the list of sites turned on, and the action log (the newest 5,000 actions). It stays on this computer.

**Optional host permissions (`http://*/*`, `https://*/*`):** Nothing is granted at install. When the caregiver turns on a site in the panel, the extension asks Chrome for that one site. The reader then works on every page load on that site, not only after a toolbar click. The panel can turn a site off, which removes the permission.

**Camera:** this is not a manifest permission. The extension opens its own tab (`permission.html`) to ask once for the camera, because Chrome cannot show the prompt in the side panel. Keys work without the camera.

**Remote code:** No. All JavaScript, the MediaPipe WebAssembly files, and the face model are in the package. The extension page policy allows `'wasm-unsafe-eval'` only so MediaPipe can run its packaged WebAssembly. `npm run test:extension` checks that the package loads no code from the web.

## Privacy tab answers

**Data collection:** check none of the categories. The extension collects no user data.

- It reads website content and the user's actions on the page only to show and run the actions. This stays on the computer.
- The camera frames go to MediaPipe in the side panel to detect a blink. They are never stored or sent.
- The action log (time, site, action name, risk level) stays in `chrome.storage.local` on the computer. The user can export or delete it in the panel.
- The extension makes no network requests.

**Certify all three:**

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

## Make the zip

```sh
npm ci
npm run test:extension
cd extension/dist && zip -r ../transcendent-extension.zip . && cd ../..
```

`npm run test:extension` builds `extension/dist` and runs the end-to-end test. Zip the contents of `extension/dist`, not the folder itself, so `manifest.json` is at the top of the zip. Raise `version` in `extension/vite.config.ts` before each new upload.

## Upload

1. Open the Chrome Web Store Developer Dashboard and sign in with the developer account (the account needs the one-time registration).
2. Select "New item" and upload `extension/transcendent-extension.zip`.
3. Fill in the Store listing tab from the sections above, and add the screenshots.
4. Fill in the Privacy tab: the single purpose, each permission justification, the remote code answer, the data use answers, and the privacy policy URL.
5. On the Distribution tab, choose the visibility and the regions.
6. Select "Submit for review".
