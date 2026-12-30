# Teams Sound Stickers (Chrome Extension - Manifest V3)

Send WhatsApp-style stickers with sound effects in **Microsoft Teams Web** (`teams.microsoft.com` / `teams.live.com`).

## Features
- **WhatsApp-style Sticker Drawer** in Microsoft Teams (floating `🎭` button) with **All**, **Recent**, **Favorites**, and **Pack** tabs + search.
- **Unlimited Sticker Sources:**
  - **Right-click any image/sticker** on **WhatsApp Web** or any website -> *"Save as Teams Sound Sticker"*.
  - **Paste from Clipboard (`Ctrl+V`)** directly in the extension popup.
  - **Import by URL** or **Upload any image** (PNG, WebP, GIF, SVG).
- **Sound Effects:**
  - Built-in Web Audio API presets (*Pop*, *Ba-dum-tss*, *Airhorn*, *Sad Trombone*, *Ding!*, *Wow*, *Applause*).
  - Upload your own custom **MP3 / WAV / OGG** sound per sticker.
  - Mute / Unmute toggle in the sticker drawer.

## How to Test Locally
1. Open Chrome and go to `chrome://extensions/`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `E:\teams-sound-stickers`.
4. Open [Microsoft Teams Web](https://teams.microsoft.com/), click into any chat message box, and click the **🎭** button in the bottom-right corner.

## How to Deploy to Your Staff
1. Zip the contents of `E:\teams-sound-stickers` (excluding any `.git` folders).
2. Upload the `.zip` to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
3. Set visibility to **Unlisted** (share the link with staff) or **Private** (restrict to your Google Workspace domain).
