# Address Printer

Print UK addresses on Avery A4 label sheets, envelopes (DL, C5) or a whole page, from an iPhone or any browser. Install it from Safari with Share → Add to Home Screen. Works offline; the address book syncs between your own devices.

Address: https://danlewis1967.github.io/address-printer/

Invite only: an account needs an invite key, made on the Invite Keys page (app id `address-printer`).

This repository holds only the app. **Never** add addresses, backup files or passwords.

To release a new version, change the number in `version.js` **and** `VERSION` in `sw.js`.

## Files
- `index.html`, `app.js` the app (layout, preview, PDF, address book, import/export).
- `sync.js` sign-in and sync with the Address Printer sync service.
- `sw.js` keeps a copy of the app on the device for offline use. Add new files to its list.
- `lib/jspdf.umd.min.js` makes the PDFs (jsPDF 2.5.1, MIT licence).
- `server/` the sync service, a Cloudflare Worker deployed separately (not by GitHub Pages). It keeps addresses in its own D1 database `address-printer`, and reads invite keys from `gazsafe-beta`.
