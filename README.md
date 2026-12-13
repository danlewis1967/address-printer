# Address Printer

Print UK addresses on Avery A4 label sheets, envelopes (DL, C5) or a whole page, from an iPhone or any browser. Install it from Safari with Share → Add to Home Screen. Works offline; the address book syncs between your own devices.

Address: https://print.dansailab.org/

Free to use, with no invite key. An account (email and password) is only needed to sync between devices.

This repository holds only the app. **Never** add addresses, backup files or passwords.

To release a new version, change the number in `version.js` **and** `VERSION` in `sw.js`.

## Files
- `index.html`, `app.js` the app (layout, preview, PDF, address book, import/export).
- `sync.js` sign-in and sync with the Address Printer sync service.
- `sw.js` keeps a copy of the app on the device for offline use. Add new files to its list.
- `lib/jspdf.umd.min.js` makes the PDFs (jsPDF 2.5.1, MIT licence).
- `server/` the sync service, a Cloudflare Worker deployed separately (not with the app). It keeps addresses in its own D1 database `address-printer`,.
