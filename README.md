# Gyaan Pargaas (ਗਿਆਨ ਪਰਗਾਸ)

**Where Knowledge Creates Success**

A Punjabi-first, installable test maker for competitive exam preparation. Create
four-option MCQ tests, take them on this device, and review scores and
explanations. The app is a static Progressive Web App (PWA) and can be used
offline after its first visit.

## Run or deploy

No build step or package installation is needed. Serve this folder over HTTPS
(or use `localhost` while developing) so the service worker can cache the app.
To publish with GitHub Pages, choose **Settings → Pages → Source: GitHub
Actions**. The app URL will be
<https://japgunnoor2016-gif.github.io/gyaan-pargaas-app/> after the first
successful workflow run.

## Offline behavior

- Tests are stored in this browser on this device.
- Export a test as JSON to back it up or move it to another device; use **Import
  test** to restore it.
- The app shell and assets are cached for later offline use.
- Student links, shared rankings, server storage, and cross-device sync are not
  included in this offline version.

Clearing browser storage removes saved tests. Export backups regularly.
