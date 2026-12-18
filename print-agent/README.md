# Label print helper

Runs on the shop PC and sends raw TSPL to the label printer (XP-365B, 203 dpi).
It listens on 127.0.0.1 only, accepts requests only from the POS origin, and needs a shared token.
Needs Windows and Node.js 20 or newer. No packages to install.

## Set up

1. Copy this `print-agent` folder to the shop PC.
2. Run `node server.js` once. It creates `config.json` with a random token and stops.
3. Edit `config.json`:
   - `allowedOrigin`: the address of the POS exactly as the browser shows it, with no trailing slash (for example `https://pos.example.com`).
   - `printerName`: the Windows printer name. List them with `Get-Printer | Select-Object Name`.
4. Run `node server.js` again and leave it running.
5. In the POS, open Settings > Print & Labels, choose **Direct**, and paste the token.
   The browser may ask to allow access to devices on this computer; allow it.

Keep `config.json` private. It is ignored by git.

## Start with Windows

1. Press Win+R, type `shell:startup`, press Enter.
2. Right-click in that folder, New > Shortcut, and point it at `start-hidden.vbs` in this folder.
3. Sign out and in again. Output goes to `helper.log` in this folder.

To stop it, end the `node.exe` process in Task Manager.

## First print

Press **Calibrate gap** once after loading a new roll (the printer feeds a few labels), then **Test label**.
If the text is upside down, change the profile's Direction. Nudge with the X/Y offset in dots (8 dots = 1mm).

## Tests

`npm test`. The spooler is replaced in the tests, so nothing is printed.
