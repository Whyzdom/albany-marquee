# Albany Lions marquee

This is a simple, free signage system for the Fire TVs at Albany ISD. Every TV opens the **same** web page and shows a slideshow, video, or image full screen. You choose what plays from a friendly control page in your school Google account.

You do not reserve IP addresses, edit code, or give each TV a different link. When you plug in a new TV, it shows a short code. On the Marquee control page you name that code (for example, Front Hall) and the screen starts playing.

The usual everyday workflow is: make announcements in Google Slides, publish the deck to the web, paste that link into the Marquee page, and click **Send to all TVs**. The TVs pick up the change within about a minute. You can also send something different to just one TV, or add a short message that scrolls across the bottom of the screens.

## Files

- `index.html` — the player every TV opens (one start URL for all of them)
- `config.json` — a backup way to choose content by editing a file (optional once the control page is set up)
- `config.example.json` — a filled-in sample of that file
- `apps-script/` — the control page (a Google Apps Script web app)

You do not need to install any build tools.

## 1. Everyday use (after setup)

1. Open the **Marquee** bookmark (the control page) while signed in with your Albany ISD Google account (`you@albany.esc14.net`).
2. Publish your Google Slides deck (see the next section) and paste the published link into **Play on every TV**.
3. If it is a slideshow, pick how long each slide should stay on screen (5, 8, 10, or 15 seconds).
4. Click **Send to all TVs**.
5. To send something to just one hallway screen, paste the link on that TV’s card and click **Send to this TV only**. Click **Back to default** when you want that TV to match the others again.
6. You can save a frequently used link (for example, “Daily Announcements”) and pick it later from the dropdown.
7. The optional **Message at the bottom of the screens** field puts a short ticker on the TVs. You can also give one TV its own message.

The **Screens** list is not fixed at three. It grows as you add TVs. Each card shows whether that screen is online (seen in the last few minutes) and what it is playing.

Changes show up within about a minute. You do not need to restart the TVs.

## 2. Adding a new TV

Do this on each Toshiba Fire TV (or any new screen). You can do it yourself — there is no IP reservation and no code to edit.

1. **Prepare the Fire TV first.** Connect it to the **AISD Staff** Wi-Fi. Let any Fire OS updates finish. Set the time zone to **Central Time**. Set the screensaver to **Never** (on many models this is under **Settings → Display & Sounds → Screensaver**; the wording may differ).
2. **Install a kiosk browser.** Install **Downloader** from the Amazon Appstore, allow apps from unknown sources if asked, and use it to install [Fully Kiosk Browser](https://www.fully-kiosk.com/) from their website (the free features are enough). Fully is not in the Amazon Appstore.
3. **Paste the one start URL.** In Fully Kiosk, set the **Start URL** to the player address — the same link on every TV, for example `https://YOUR-SITE/index.html`. Do not add `?tv=1` or anything else. Turn on **Launch on Boot** (or Start on boot) and **Keep Screen On**. If you will play video, also allow video autoplay, and on Fire TV set **Graphics Acceleration Mode** to **None** if Fully’s documentation still recommends that.
4. **Note the code.** The TV should show a red-and-white Albany Lions screen with a short code, such as `ABCD`, and the words “Open the Marquee control page and add code ABCD.”
5. **Approve it on the control page.** Open the Marquee control page, find that code under **Pending new screens**, type a name (Front Hall, Cafeteria, Gym), and click **Add this screen**. Within a few seconds the TV starts playing the shared announcements. You can rename it later or click **Remove this screen** if you retire it.

If you clear Fully Kiosk’s app data, or install it fresh, the TV will get a new code and you will need to add it again. Ordinary reboots keep the same screen.

Older start addresses that include `?tv=1` (or a name) still work if you already have those set up.

## 3. Publish a Google Slides deck

Publish to the web is required for hallway TVs. A normal “share” or “anyone with the link” address can still ask for a Google sign-in, which the Fire TVs cannot complete.

1. Open the presentation in Google Slides.
2. Open **File**, then **Share**, then **Publish to web**. (In some accounts this is **File → Publish to the web**.)
3. Choose how quickly the slides should advance.
4. Turn on the options to start the slideshow as soon as it loads and to restart it after the last slide, if you see those checkboxes.
5. Click **Publish** and confirm.
6. Copy the link it gives you. It will look something like:

   `https://docs.google.com/presentation/d/e/2PACX-.../pub?start=true&loop=true&delayms=8000`

   You can also use the **Embed** tab and copy the address from inside the iframe code. Either one is fine.

Paste that published link into the Marquee page. If you paste the regular editing link instead (the one in your browser bar while you work on the deck), the page will remind you to publish first.

Changes you make in the original Google Slides file usually show up on the published version within a few minutes. You do not have to republish every time, unless your domain admin has turned that off.

**If “Publish to web” is missing:** a Google Workspace admin may have disabled it. Ask your domain administrator to allow publishing for the account that owns the deck.

**Who can see it:** hallway TVs are not signed into Google, so the published deck must be viewable without signing in. Do not put student data, grades, or anything that should stay off the public hallway screens.

The control page also accepts a YouTube link, or a direct link to a photo (`.jpg`, `.png`, and similar) or a video file (`.mp4` and similar). A YouTube *page* link is fine; a raw video file must be a direct file address, not a Google Drive preview page.

## 4. Set up the control page (one-time)

This uses a free Google Apps Script web app in the school Workspace domain (`albany.esc14.net`). Nothing extra is hosted on a school server. The settings are stored in the script itself (Script Properties), so you do not need a Google Sheet.

You will make **two deployments of the same project**. That is important:

- The **admin** deployment is limited to people signed in on `albany.esc14.net`. Give this URL to the people who choose what plays, and bookmark it.
- The **config** deployment is open so the Fire TVs can check in and read the schedule **without a Google login**. The TVs can register themselves as waiting and can read *their own* content. They cannot approve a screen, rename one, or change what plays. Anyone who has the config URL can also see the shared announcements, so treat those like a hallway flyer.

### Create the project

1. Sign in at [script.google.com](https://script.google.com) with your Albany ISD Google account.
2. Click **New project**. If you are taken to the home screen first, use **+ New project**.
3. Click the project name at the top and rename it **Albany Lions Marquee**.
4. In the editor you will see a file called `Code.gs`. Select all of its contents, delete them, and paste in the contents of `apps-script/Code.gs` from this folder. Click the save icon (or **File → Save**).
5. Next to **Files**, click the **+** icon, choose **HTML**, and name the file `Index` (Apps Script will add `.html`). Paste in the contents of `apps-script/Index.html` and save.
6. Click **+** again, choose **Script**, and name the file `Logic`. Paste in the contents of `apps-script/Logic.gs` and save.
7. Optional but helpful: open **Project Settings** (the gear on the left), check **Show "appsscript.json" manifest file in editor**, then paste in the contents of `apps-script/appsscript.json`. This sets the time zone to America/Chicago (Central Time). If you skip this, you can still set the time zone under **Project Settings**.

The three files must all be in the same project. The names should be `Code.gs`, `Index.html`, and `Logic.gs`.

### Deploy the control page

1. In the top right, click **Deploy**, then **New deployment**.
2. Next to “Select type,” click the gear icon and choose **Web app**.
3. Description: `Admin`.
4. **Execute as:** Me (your school account).
5. **Who has access:** anyone in your organization. The wording is often “Anyone in Albany ISD” or “Anyone within albany.esc14.net.” Do not choose “Anyone” here.
6. Click **Deploy**.
7. The first time, Google will ask you to authorize the script. Choose your school account. If you see **Google hasn’t verified this app**, that is normal for a script you just created. Click **Advanced**, then **Go to Albany Lions Marquee** (or similar), then **Allow**.
8. Copy the **Web app** URL. It ends in `/exec`. This is the control page. Open it in a browser to confirm you see the red-and-white Albany Lions Marquee page.

### Deploy the TV config address

1. Click **Deploy**, then **New deployment** again (a second deployment, same project).
2. Type: **Web app**.
3. Description: `Config for TVs`.
4. **Execute as:** Me.
5. **Who has access:** **Anyone**. (Some accounts say “Anyone, even anonymous.”) This is what lets the Fire TVs check in without signing in.
6. Click **Deploy** and copy this second Web app URL (it also ends in `/exec`, but the long ID in the middle will be different).
7. You can add `?config=1` to peek at the shared JSON, like this:

   `https://script.google.com/macros/s/AKfycb…/exec?config=1`

8. Open that address on your computer. You should see a page of JSON text that starts with `{"pollSeconds"…`. If you are asked to sign in, the access is not set to Anyone yet — edit that deployment and deploy again.

The player adds the check-in details itself. You do not put a device name in the TV’s start URL.

### After you change the script later

Edits in the editor do not go live until you update a deployment. Click **Deploy → Manage deployments**, click the pencil on each deployment, choose **New version**, and click **Deploy**. Update both deployments if you changed the code. The URLs usually stay the same.

If you already had TVs named TV 1, TV 2, or TV 3 in an earlier version, those names and any one-TV specials are kept and will still appear in the Screens list. New TVs are added by code, as described above.

## 5. Host the player and connect the config URL

The TVs still need the player page (`index.html`) hosted on an ordinary website. The control page tells the TVs *what* to play; the player is *how* they show it.

The TVs must load the player over `http://` or `https://`. Double-clicking `index.html` on a computer (a `file://` address) usually will not work, so do not use that on the TVs.

**GitHub Pages is free and the simplest option.**

1. Create a GitHub account, or use one you already have.
2. Create a new public repository and upload `index.html` (you can also upload this README). The local `config.json` file is optional once the Apps Script config URL is set.
3. In the repository, open **Settings**, then **Pages**. Set the source to the `main` branch (and the `/` folder, if asked) and save.
4. After a minute or two, GitHub will give you a site address such as `https://YOUR-USERNAME.github.io/YOUR-REPO/`.

**Put the config URL in the player once.** Open `index.html` and, near the top of the script, find:

```
var CONFIG_URL = "config.json";
```

Replace it with your config deployment URL (with or without `?config=1`; the player will add check-in parameters):

```
var CONFIG_URL = "https://script.google.com/macros/s/YOUR-CONFIG-ID/exec";
```

Save and upload the updated `index.html`. Every TV then uses this same address:

`https://YOUR-USERNAME.github.io/YOUR-REPO/index.html`

If you already have a school web server, you can copy `index.html` into a public folder there instead. Any ordinary static host works (for example Cloudflare Pages or Netlify).

**Do not host the player on Google Sites or Google Drive.** Those services cannot serve this page the way a browser on a Fire TV needs.

If your school filter blocks `github.io` or `script.google.com` / `script.googleusercontent.com`, ask to allow those addresses for the TVs. The config response is redirected by Google to `script.googleusercontent.com`; the player follows that redirect automatically, and can fall back to JSONP if needed.

The TVs get their addresses from regular school DHCP. You do not need to reserve 172.16.80.x addresses for this to work.

## 6. Optional: edit a config file instead

If you would rather not use the control page, you can still host `config.json` next to `index.html` and leave `CONFIG_URL` set to `"config.json"`. Edit that file, save it, and the TVs will pick up the change. `config.example.json` shows the shape. In that backup mode, add `?tv=1` (or 2 or 3) to tell the TVs apart.

This is a backup for IT. Day-to-day changes and adding TVs are easier on the control page.

## Ticker countdowns

The bottom message can count days on the TV. Type the token in the message; the player fills in the number. It uses the TV’s local calendar date (Central Time on the school Fire TVs), updates each time the TV checks in, and again at local midnight.

- `{days:12/25}` — days until that month and day. If it has already passed this year, the count rolls to next year. Today shows `0`.
- `{days:12/25/2027}` — days until that exact date. Today or any past date shows `0`.

Leading zeros are optional (`{days:1/5}`), spaces inside the braces are fine (`{ Days : 12 / 25 }`), and `days` can be any capitalization. A token the player does not understand, including a date that is not real, is left unchanged.

Example: `Go Lions! {days:12/25} days till Christmas!` on December 4, 2026 shows `Go Lions! 21 days till Christmas!`.

## 7. Troubleshooting

- **The TV shows a code and nothing else.** That is normal for a new screen. Add the code on the control page. Waiting codes expire after 24 hours; if that happens, reopen or refresh the player to get a new one. At most 20 TVs can wait at once.
- **I added the code, but the TV has not changed.** Give it a few seconds (it checks often while it is waiting). Confirm the control page shows the new screen as online. Confirm the school filter allows `script.google.com` and `script.googleusercontent.com`.
- **The TV came back with a new code after I “cleared data” in Fully.** Clearing Fully Kiosk’s app data erases the TV’s saved ID. Add the new code, and you can remove the old screen from the list.
- **The admin page asks for a sign-in or says this is the TV config endpoint.** You are on the config URL, or you are not signed in with `@albany.esc14.net`. Open the *admin* deployment URL instead.
- **“Google hasn’t verified this app” when deploying.** Click **Advanced**, then go to the app, then **Allow**. Only the person who deploys has to do this.
- **I changed the script, but the page looks the same.** Update both deployments (**Deploy → Manage deployments →** pencil **→ New version → Deploy**).
- **TVs stay on the waiting screen (not a pairing code).** On a laptop, open the config URL with `?config=1` and confirm you see JSON without signing in. Confirm `CONFIG_URL` in `index.html` is that same address.
- **Google sign-in appears instead of slides.** The deck was shared, but not published to the web, or it is limited to people in the district. Publish it so it can be viewed without signing in.
- **The ticker is showing on some TVs and not others.** A TV can have its own message, or a blank one. On that TV’s card, click **Use the shared message** to follow the main message again.
- **Video is a black screen.** Confirm the URL is a direct MP4 (or a YouTube link). In Fully Kiosk on Fire TV, set Graphics Acceleration Mode to None and allow video autoplay, as described above.
- **“Publish to web” or “Anyone” is missing in Google.** A Workspace admin may have restricted those features. Ask them to allow publishing and public web apps for this project.

The player reloads itself around 3:00 a.m. Central Time so a long-running TV stays healthy.
