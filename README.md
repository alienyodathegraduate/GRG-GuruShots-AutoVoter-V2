# GRG AutoVoter V2

A Chrome extension for controlled manual voting, optional automatic exposure filling, and manual TURBO play on GuruShots.

**Version:** 0.3.2

## Dashboard

The dashboard displays active GuruShots challenges in one compact panel. It shows exposure, votes, rank, and remaining time, with an individual **VOTE** control for manual one-shot voting.

![GRG AutoVoter V2 Dashboard](screenshots/dashboard.png)

The panel can be minimized while keeping its title and support link visible.

![GRG AutoVoter V2 Minimized](screenshots/minimized.png)

## Features

- Displays multiple active challenges in one compact dashboard.
- Shows challenge exposure, votes, rank, and remaining time.
- Provides an individual **VOTE** button for one-shot manual voting.
- Supports user-started automatic gameplay for TURBO Classic and SNAP modes.
- Prioritizes eligible vertical photos, then considers horizontal and square photos when needed.
- Validates photo tokens and vote limits before submission.
- Optional **Auto Exposure**, disabled by default.
- Configurable **Start Voting Below (%)** threshold (default 50%; range 1-100). A challenge is eligible only when fresh server exposure is strictly below the threshold.
- Once triggered, Auto Exposure fills to an estimated 105% selection target to provide a safety margin above 100%. The target is not configurable.
- Per-challenge Auto Exposure checkbox, enabled by default. Unchecking a challenge excludes it from Auto Exposure without affecting manual VOTE or TURBO.
- Checkbox choices persist by challenge ID across refreshes and browser restarts.
- Configurable normal check interval (1-60 minutes; default 10 minutes).
- Configurable final-phase window (5, 10, 12, 15, 20, or 30 minutes; default 10 minutes). During this window, the scheduler checks every 30 seconds.
- A live countdown beside **Refresh** shows the time remaining until the next scheduled Auto Exposure check. It reads the existing Chrome alarm and does not create extra voting cycles.
- Shared per-challenge execution lock prevents overlapping Auto Exposure, manual VOTE, and TURBO runs.
- Auto Exposure is stopped for challenges that are closed, not joined, not open for voting, at or above the configured trigger, or already at 100%.
- Does not use paid unlocks or coins.
- Includes a direct Ko-fi support link.

## Manual Voting

Manual **VOTE** remains user-initiated and one-shot. Select a challenge and click its **VOTE** button. Manual VOTE and TURBO are not affected by the per-challenge Auto Exposure checkbox.

## TURBO: automatic gameplay started manually

The **TURBO** button starts the extension's automatic gameplay for the TURBO mode currently assigned to that challenge by GuruShots. The user must click the button; TURBO is not started automatically in the background and has no separate Auto TURBO scheduler.

Before starting, the extension refreshes the active challenge data and verifies the challenge is still open and that GuruShots reports a supported TURBO mode and a playable state. The mode is detected from the server; the extension does not let the user force Classic or SNAP when the server reports a different mode.

### TURBO Classic

- The extension requests the current Classic TURBO battle from GuruShots.
- It processes unresolved image pairs in the order returned by the server; pairs already resolved by the server are skipped.
- For each unresolved pair, it submits a selection for the first image. If GuruShots does not confirm that selection as successful, it waits briefly and tries the second image.
- It continues through the available pairs until the server reports a win or the battle data is exhausted.
- The result shown in the dashboard reports whether the game was won and summarizes played, correct, flipped, and unsuccessful pairs.

### TURBO SNAP

- The extension requests a SNAP session from GuruShots and validates the session response before submitting answers.
- A SNAP session contains 10 image positions. The extension submits a **YES** answer for each remaining position in that session.
- Answers are sent sequentially, with a short delay between submissions.
- SNAP is reported as complete only when GuruShots confirms successful completion on the final position.
- If a response is unsuccessful or completion cannot be confirmed, the run stops and reports the problem. It does not automatically retry a failed SNAP submission.

### TURBO safety and availability

- TURBO is available only when the server confirms the challenge's current mode and a playable state (including a timer that has reached its opening time).
- The challenge must still be active and not closed.
- Only one run per challenge can execute at a time. TURBO shares the per-challenge execution lock with manual VOTE and Auto Exposure.
- The per-challenge Auto Exposure checkbox does not disable TURBO.
- TURBO uses the authenticated GuruShots session already available to the extension. It does not use paid unlocks or coins.

## Auto Exposure

Auto Exposure is OFF by default. Enable it only when you want the extension to automatically fill exposure on eligible active challenges.

1. Open GuruShots and sign in.
2. Open the dashboard using the Chrome toolbar icon.
3. Enable **Auto Exposure**.
4. Set **Start Voting Below (%)**. The default is 50%; the allowed range is 1-100%.
5. Set the normal check interval (default 3 minutes; configurable from 1 to 60 minutes).
6. Choose the final-phase threshold (default 10 minutes).
7. Use the checkbox beside each challenge to include or exclude it from Auto Exposure.

Each cycle obtains fresh challenge and voting data before deciding whether to submit. A challenge is eligible only when its exposure is strictly below the configured trigger and voting is open. Once started, the selector aims for an estimated 105% exposure to provide a safety margin above 100%, while respecting GuruShots voting and image limits. At or above the trigger, the challenge is skipped; at 100%, no votes are submitted.

If a submission response is uncertain, the next scheduled cycle re-reads current server exposure before deciding whether more votes are needed. There is no persistent per-challenge quarantine. The extension does not run overlapping cycles for the same challenge.

The countdown is informational only. It displays the next Chrome alarm time and does not initiate checks itself.

## Installation

See the complete [Installation Guide](INSTALLATION.md).

The extension is loaded locally in Chrome using **Developer mode** and **Load unpacked**.

![Chrome Extension Installation](screenshots/installation.png)

## Authentication and Data

The extension requires an authenticated GuruShots session. It reads the `gs_t` session token from the GuruShots page when needed and sends it to GuruShots API endpoints using the `X-TOKEN` request header.

The extension does not send the session token to Ko-fi. The Ko-fi support page opens only when the user clicks the support link. Use the extension only with an account you are authorized to access.

## Project Files

- `manifest.json` - Chrome extension configuration and permissions.
- `background.js` - Background service worker, API communication, scheduler, and vote submission.
- `content.js` - GuruShots page integration and dashboard interface.
- `icons/` - Extension icons.
- `screenshots/` - Project screenshots.
- `INSTALLATION.md` - Step-by-step installation guide.

## Support

If you find GRG AutoVoter useful, you can support its development:

https://ko-fi.com/grgautovoter

## Third-Party Disclaimer

GRG AutoVoter is an independent, unofficial third-party project. It is not affiliated with, associated with, sponsored by, endorsed by, or officially connected to GuruShots or its owners, operators, or affiliates.

GuruShots is not responsible for this extension or its functionality. The name GuruShots and all related names, logos, and trademarks belong to their respective owners. Their use is solely for identification and compatibility purposes and does not imply any official relationship, authorization, or endorsement.
