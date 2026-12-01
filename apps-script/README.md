# Albany Lions Marquee — control app

These files are a Google Apps Script web app for choosing what plays on the hallway TVs, and for adding a new TV by pairing code. They run in the school Google Workspace (`albany.esc14.net`). There is no separate server and no spreadsheet to set up; settings are stored in Script Properties.

## Files

- `Code.gs` — web app entry, admin actions, public check-in, and storage
- `Logic.gs` — link checks, pairing, and the JSON the TVs understand
- `Index.html` — the red-and-white control page
- `appsscript.json` — Central Time zone and default web app settings

## How to install

Follow **sections 2 and 4** of the main `README.md` in the parent folder. In short:

1. Create a new Apps Script project at [script.google.com](https://script.google.com) while signed in with an `@albany.esc14.net` account.
2. Paste these three files into the project (plus the optional manifest).
3. Deploy twice as a web app, both times **Execute as: Me**:
   - **Admin** — Who has access: anyone in the organization. This is the control-page bookmark.
   - **Config** — Who has access: Anyone. The TVs check in at that URL without signing in.
4. Put the config URL in `index.html` as `CONFIG_URL`. Every TV then uses the same player address.

The public config address can only register a waiting TV and return that TV’s own content. Approving, renaming, or removing a screen, and changing what plays, require the admin deployment and a signed-in Albany ISD account.

At most 20 TVs can wait to be added at once, and unused codes expire after 24 hours.
