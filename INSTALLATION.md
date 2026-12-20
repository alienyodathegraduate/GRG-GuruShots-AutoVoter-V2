# GRG AutoVoter V2 - Installation Guide

## Requirements

- Google Chrome
- A GuruShots account
- The GRG AutoVoter V2 project ZIP file

## Installation

1. Download `GRG-AutoVoter-V2.zip` from the project's GitHub Releases page.
2. Extract the ZIP file to a permanent folder on your computer.
3. Open Google Chrome.
4. Navigate to `chrome://extensions`.
5. Enable **Developer mode** using the switch in the top-right corner.
6. Click **Load unpacked**.
7. Select the extracted GRG AutoVoter V2 folder containing `manifest.json`.
8. The GRG AutoVoter extension should now appear in your extensions list.

## How to Use

1. Open GuruShots and sign in to your account.
2. Click the GRG AutoVoter icon in the Chrome toolbar.
3. The dashboard displays your active challenges.
4. Find the challenge you want to vote on.
5. Click its **VOTE** button.
6. The extension performs one voting batch for that selected challenge, aiming to fill its exposure to 100%.

## Important Behavior

- Voting is never automatic.
- The dashboard does not open automatically when GuruShots loads or when you navigate between pages.
- You must manually click the extension toolbar icon to open the dashboard.
- Each **VOTE** click starts one batch for the selected challenge only.
- The extension does not run background voting or automatic retries.

## Screenshots

### Dashboard

![GRG AutoVoter V2 Dashboard](screenshots/dashboard.png)

### Minimized Dashboard

![GRG AutoVoter V2 Minimized](screenshots/minimized.png)

### Chrome Extension Installation

![Chrome Extensions Page](screenshots/installation.png)

## Troubleshooting

If the extension does not appear to work:

1. Open `chrome://extensions`.
2. Check that GRG AutoVoter V2 is enabled.
3. If Chrome displays an error, inspect the error details.
4. Reload the GuruShots page.
5. Click the GRG AutoVoter toolbar icon to open the dashboard.

---
GRG AutoVoter V2

## Photo Selection

- Only horizontal photos are eligible for voting.
- Eligible horizontal photos are selected in random order.
- Vertical, square, unknown-orientation, and adult photos are excluded.
- The extension keeps the challenge exposure target and API vote limits.