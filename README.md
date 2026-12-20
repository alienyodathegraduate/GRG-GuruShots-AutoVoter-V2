# GuruShots Auto Voter - Chrome Extension

GuruShots Auto Voter is a Chrome extension for controlled, manual voting in GuruShots challenges. Open the compact dashboard from the Chrome toolbar and start a one-shot voting batch only for the challenge you select.

**Version:** 0.2.1

## Dashboard

The dashboard displays your active GuruShots challenges in one compact panel.

![GRG AutoVoter V2 Dashboard](screenshots/dashboard.png)

The panel can also be minimized while keeping the title and support link visible.

![GRG AutoVoter V2 Minimized](screenshots/minimized.png)

## Features

- Displays multiple active challenges in one dashboard.
- Shows challenge exposure, votes, rank, and remaining time.
- Provides an individual **VOTE** button for each challenge.
- Performs one voting batch for the selected challenge per click.
- Aims to fill the selected challenge exposure to 100%.
- Selects and randomly shuffles eligible horizontal photos only. Vertical, square, unknown, and adult photos are excluded.
- Validates selected photo tokens and vote limits before submission.
- Does not automatically retry uncertain vote submissions.
- Opens only when the user clicks the Chrome toolbar extension icon.
- Supports a compact minimized panel.
- Includes a direct Ko-fi support link.

## Controlled Voting

GuruShots Auto Voter does not perform background or automatic voting.

To start a voting session:

1. Open GuruShots and sign in.
2. Click the GRG AutoVoter toolbar icon.
3. Find the challenge you want to participate in.
4. Click that challenge's **VOTE** button.

Only the selected challenge is processed by that click. No other challenge is started automatically.

## Installation

See the complete [Installation Guide](INSTALLATION.md).

The extension is loaded locally in Chrome using **Developer mode** and **Load unpacked**.

![Chrome Extension Installation](screenshots/installation.png)

## Authentication and Data

The extension requires an authenticated GuruShots session.

It reads the `gs_t` session token from the GuruShots page when needed and sends it to the official GuruShots API using the `X-TOKEN` request header.

API requests are directed to GuruShots endpoints. The extension does not send the session token to Ko-fi. The Ko-fi support page opens only when the user clicks the support link.

Use the extension only with an account you are authorized to access.

## Project Files

- `manifest.json` - Chrome extension configuration and permissions.
- `background.js` - Background service worker, API communication, validation, and vote submission.
- `content.js` - GuruShots page integration and dashboard interface.
- `icons/` - Extension icons.
- `screenshots/` - Project screenshots.
- `INSTALLATION.md` - Step-by-step installation guide.

## Support

If you find GRG AutoVoter useful, you can support its development:

https://ko-fi.com/grgautovoter

## Third-Party Disclaimer

This is an independent, unofficial third-party project. It is not affiliated with, associated with, sponsored by, endorsed by, or officially connected to GuruShots or its owners, operators, or affiliates.

GuruShots is not responsible for this extension or its functionality. The name GuruShots and all related trademarks, logos, and brand assets are the property of their respective owners. Their use is solely for identification and compatibility purposes and does not imply any official relationship, authorization, or endorsement.

## Version

0.2.1