# GRG AutoVoter V2 - Installation Guide

**Version:** 0.3.0

## Requirements

- Google Chrome
- A GuruShots account
- The GRG AutoVoter V2 ZIP archive

## Installation

1. Download and extract the extension ZIP archive.
2. Open Google Chrome.
3. Navigate to `chrome://extensions`.
4. Enable **Developer mode** using the switch in the top-right corner.
5. Click **Load unpacked**.
6. Select the extracted GRG AutoVoter V2 folder containing `manifest.json`.
7. The extension should now appear in your extensions list.

## Manual VOTE and TURBO

1. Open GuruShots and sign in.
2. Click the GRG AutoVoter icon in the Chrome toolbar.
3. Find the challenge you want to process.
4. Click its **VOTE** button to start one manual voting batch, or use the TURBO controls for manual TURBO play.

Manual VOTE remains one-shot and user-initiated.

## Auto Exposure

Auto Exposure is optional and OFF by default.

1. Open the dashboard.
2. Enable **Auto Exposure**.
3. Set **Start Voting Below (%)** (default 50%; configurable from 1 to 100).
4. Set the normal check interval (default 10 minutes; configurable from 1 to 60 minutes).
5. Choose the final-phase threshold (default 10 minutes; available options are 5, 10, 12, 15, 20, and 30 minutes).
6. Use the checkbox beside each challenge to include or exclude it from Auto Exposure. All challenges are included by default. Your choices persist by challenge ID.

Auto Exposure checks fresh server data and starts only when a challenge's exposure is strictly below the configured threshold. Once triggered, it fills exposure to a fixed 100% target. Challenges at or above the trigger are skipped; challenges already at 100% are not submitted.

During the configured final-phase window, the scheduler checks every 30 seconds. Outside that window, it uses the selected normal interval. The countdown beside **Refresh** displays the next scheduled check and does not start checks itself.

The per-challenge checkbox affects Auto Exposure only. It does not disable manual VOTE or TURBO for that challenge.

Keep an authenticated GuruShots tab open while using the extension.

## Important Behavior

- Auto Exposure is OFF by default and must be enabled by the user.
- Manual VOTE and TURBO remain manually initiated.
- Auto Exposure only processes active, joined challenges with voting open and fresh exposure below the configured trigger.
- The completion target is fixed at 100%.
- Auto Exposure does not use paid unlocks or coins.
- The dashboard opens when you click the Chrome toolbar icon.
- The extension requires an authenticated GuruShots tab to obtain the session token.
- Each challenge is protected against overlapping simultaneous runs.

## Screenshots

### Dashboard

![GRG AutoVoter V2 Dashboard](screenshots/dashboard.png)

### Minimized Dashboard

![GRG AutoVoter V2 Minimized](screenshots/minimized.png)

### Chrome Extensions Page

![Chrome Extension Installation](screenshots/installation.png)

## Troubleshooting

If the extension does not appear to work:

1. Open `chrome://extensions`.
2. Check that GRG AutoVoter V2 is enabled.
3. If Chrome displays an error, inspect the error details.
4. Reload the GuruShots page.
5. Click the GRG AutoVoter toolbar icon to open the dashboard.

## Third-Party Disclaimer

GRG AutoVoter is an independent, unofficial third-party project. It is not affiliated with, associated with, sponsored by, endorsed by, or officially connected to GuruShots or its owners, operators, or affiliates.

GuruShots names and trademarks belong to their respective owners.
