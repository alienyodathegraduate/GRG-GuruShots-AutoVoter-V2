const DEFAULTS = {
  targetExposure: 100,
  selectionMode: "horizontal-random",
  randomize: true,
  sessionState: "stopped"
};

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const missing = {};

  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (current[key] === undefined) missing[key] = value;
  }

  if (Object.keys(missing).length) {
    await chrome.storage.local.set(missing);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "GRG_GET_SETTINGS") {
    chrome.storage.local.get(DEFAULTS).then(sendResponse);
    return true;
  }

  if (message?.type === "GRG_SET_STATE" &&
      ["running", "paused", "stopped"].includes(message.state)) {
    chrome.storage.local.set({ sessionState: message.state }).then(() => {
      sendResponse({ ok: true, state: message.state });
    });
    return true;
  }

  if (message?.type === "GRG_GET_ACTIVE_CHALLENGES") {
    const pageUrl = sender.url || "";
    const token = message.token;

    if (!/^https:\/\/(www\.)?gurushots\.com\//i.test(pageUrl)) {
      sendResponse({ ok: false, error: "Unauthorized origin." });
      return;
    }

    if (typeof token !== "string" || !token.trim()) {
      sendResponse({ ok: false, error: "Session token is unavailable." });
      return;
    }

    (async () => {
      try {
        const response = await fetch(
          "https://api.gurushots.com/rest/get_my_active_challenges",
          {
            method: "POST",
            credentials: "omit",
            headers: {
              "Accept": "application/json, text/plain, */*",
              "Content-Type": "application/x-www-form-urlencoded",
              "X-API-Version": "13",
              "X-Env": "WEB",
              "X-Requested-With": "XMLHttpRequest",
              "X-TOKEN": token
            },
            body: new URLSearchParams()
          }
        );

        const data = await response.json();

        if (!response.ok || data.success !== true ||
            !Array.isArray(data.challenges)) {
          sendResponse({
            ok: false,
            httpStatus: response.status,
            error: "Could not retrieve active challenges."
          });
          return;
        }

        // Request fresh ranking and exposure for every active challenge.
        const updateBody = new URLSearchParams();

        data.challenges.forEach((challenge, index) => {
          const id = Number(challenge?.id);
          if (Number.isSafeInteger(id) && id > 0) {
            updateBody.append(`challenge_ids[${index}]`, String(id));
          }
        });

        const updateResponse = await fetch(
          "https://api.gurushots.com/rest/get_my_active_challenges_update",
          {
            method: "POST",
            credentials: "omit",
            headers: {
              "Accept": "application/json, text/plain, */*",
              "Content-Type": "application/x-www-form-urlencoded",
              "X-API-Version": "13",
              "X-Env": "WEB",
              "X-Requested-With": "XMLHttpRequest",
              "X-TOKEN": token
            },
            body: updateBody
          }
        );

        const updateData = await updateResponse.json();

        if (!updateResponse.ok ||
            updateData.success !== true ||
            !Array.isArray(updateData.challenges)) {
          throw new Error(
            "Could not retrieve refreshed challenge rankings."
          );
        }

        const updatedById = new Map(
          updateData.challenges
            .filter(item => Number.isSafeInteger(Number(item?.id)))
            .map(item => [Number(item.id), item])
        );

        const challenges = data.challenges
          .filter(challenge =>
            challenge &&
            String(challenge.status || "").toLowerCase() === "active" &&
            Number.isSafeInteger(Number(challenge.id)) &&
            typeof challenge.url === "string" &&
            /^[a-z0-9-]+$/i.test(challenge.url)
          )
          .map(challenge => {
            const freshChallenge =
              updatedById.get(Number(challenge.id));

            if (!freshChallenge) {
              throw new Error(
                `Fresh ranking missing for challenge ${challenge.id}.`
              );
            }

            const ranking = freshChallenge.member?.ranking || {};
            const exposure = ranking.exposure || {};
            const total = ranking.total || {};

            return {
              id: Number(challenge.id),
              title: String(challenge.title || "Untitled challenge"),
              url: challenge.url,
              status: challenge.status,
              exposure: Number(
                exposure.exposure_factor ?? total.exposure ?? 0
              ),
              votes: Number(total.votes ?? 0),
              rank: Number(total.rank ?? 0),
              timeLeft: challenge.time_left || null,
              players: Number(challenge.players ?? 0),
              entries: Number(challenge.entries ?? 0)
            };
          });

        sendResponse({ ok: true, challenges });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error?.message || "API communication error."
        });
      }
    })();

    return true;
  }
  if (message?.type === "GRG_GET_VOTE_DATA") {
    const pageUrl = sender.url || "";
    const token = message.token;
    const slug = message.challengeUrl;

    if (!/^https:\/\/(www\.)?gurushots\.com\//i.test(pageUrl)) {
      sendResponse({ ok: false, error: "Unauthorized origin." });
      return;
    }

    if (typeof token !== "string" || !token.trim()) {
      sendResponse({ ok: false, error: "Session token is unavailable." });
      return;
    }

    if (typeof slug !== "string" || !/^[a-z0-9-]+$/i.test(slug)) {
      sendResponse({ ok: false, error: "Invalid challenge slug." });
      return;
    }

    (async () => {
      try {
        const headers = {
          "Accept": "application/json, text/plain, */*",
          "Content-Type": "application/x-www-form-urlencoded",
          "X-API-Version": "13",
          "X-Env": "WEB",
          "X-Requested-With": "XMLHttpRequest",
          "X-TOKEN": token
        };

        // 1. Identify the challenge using the URL slug.
        const challengeResponse = await fetch(
          "https://api.gurushots.com/rest/get_challenge",
          {
            method: "POST",
            credentials: "omit",
            headers,
            body: new URLSearchParams({ challenge_url: slug })
          }
        );

        const challengeData = await challengeResponse.json();
        const challenge = challengeData.challenge;

        if (!challengeResponse.ok || challengeData.success !== true ||
            !challenge?.id) {
          sendResponse({
            ok: false,
            stage: "get_challenge",
            httpStatus: challengeResponse.status,
            errorCode: challengeData.error_code ?? null,
            error: "Could not identify the challenge."
          });
          return;
        }

        // 2. Retrieve voting data using the identified ID.
        const voteResponse = await fetch(
          "https://api.gurushots.com/rest/get_vote_data",
          {
            method: "POST",
            credentials: "omit",
            headers,
            body: new URLSearchParams({
              c_id: String(challenge.id),
              url: challenge.url || slug
            })
          }
        );

        const voteData = await voteResponse.json();

        if (!voteResponse.ok || voteData.success !== true) {
          sendResponse({
            ok: false,
            stage: "get_vote_data",
            httpStatus: voteResponse.status,
            challengeId: challenge.id,
            challengeTitle: challenge.title ?? null,
            errorCode: voteData.error_code ?? null,
            error: "Challenge identified, but voting data could not be retrieved."
          });
          return;
        }

        sendResponse({
          ok: true,
          challengeId: challenge.id,
          challengeTitle: challenge.title ?? null,
          challengeUrl: challenge.url || slug,
          challengeStatus: challenge.status ?? null,
          isJoined: challengeData.member?.is_joined ?? null,
          submitState: challengeData.member?.submit_state ?? null,
          exposure: voteData.voting?.exposure?.exposure_factor ?? null,
          votingOpen: voteData.voting?.is_voting_open ?? null,
          imagesCount: Array.isArray(voteData.images)
            ? voteData.images.length : null,
          voteLimit: voteData.voting?.vote_limit ?? null,
          photoRecords: (voteData.images || []).map(image => ({
            token: image.token,
            width: image.width,
            height: image.height,
            adult: image.adult === true
          })),
          voteExposureFactor: voteData.voting?.exposure?.vote_exposure_factor ?? null,
          exposureDetails: voteData.voting?.exposure ?? null,
          votingPower: voteData.member?.voting_power ?? null,
          imagesLimit: voteData.voting?.images_limit ?? null,
          imageFields: [...new Set(
            (voteData.images || []).flatMap(image => Object.keys(image))
          )],
          voteRelatedFields: [...new Set(
            (voteData.images || []).flatMap(image => Object.keys(image))
          )].filter(key => /vote|view|seen|select|used|status|eligible/i.test(key)),
          imageSample: (voteData.images || []).slice(0, 3).map(image =>
            Object.fromEntries(
              Object.entries(image).filter(([key]) =>
                !/token|secret|password|auth/i.test(key)
              )
            )
          )
        });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error?.message || "API communication error."
        });
      }
    })();

    return true;
  }
});


// GRG AutoVoter: one-shot vote submission.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "GRG_SUBMIT_VOTES") return;

  const pageUrl = sender.url || "";
  const token = message.sessionToken;
  const challengeId = Number(message.challengeId);
  const tokens = message.tokens;
  const voteLimit = Number(message.voteLimit);

  if (!/^https:\/\/(www\.)?gurushots\.com\//i.test(pageUrl)) {
    sendResponse({ ok: false, error: "Unauthorized origin." });
    return;
  }

  if (typeof token !== "string" || !token.trim()) {
    sendResponse({ ok: false, error: "Session unavailable." });
    return;
  }

  if (!Number.isSafeInteger(challengeId) || challengeId <= 0) {
    sendResponse({ ok: false, error: "Invalid challenge ID." });
    return;
  }

  if (!Array.isArray(tokens) || tokens.length === 0 ||
      tokens.length > 200 ||
      !tokens.every(t => typeof t === "string" && t.trim())) {
    sendResponse({ ok: false, error: "Invalid vote list." });
    return;
  }

  if (new Set(tokens).size !== tokens.length) {
    sendResponse({ ok: false, error: "Duplicate tokens detected." });
    return;
  }

  if (!Number.isFinite(voteLimit) || voteLimit <= 0 ||
      tokens.length > Math.floor(voteLimit)) {
    sendResponse({ ok: false, error: "Vote limit exceeded." });
    return;
  }

  (async () => {
    try {
      const body = new URLSearchParams();
      body.set("c_id", String(challengeId));
      body.set("c_token", "");

      tokens.forEach((value, index) => {
        body.set(`tokens[${index}]`, value);
        body.set(`viewed_tokens[${index}]`, value);
      });

      const response = await fetch(
        "https://api.gurushots.com/rest/submit_votes",
        {
          method: "POST",
          credentials: "omit",
          headers: {
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/x-www-form-urlencoded",
            "X-API-Version": "13",
            "X-Env": "WEB",
            "X-Requested-With": "XMLHttpRequest",
            "X-TOKEN": token
          },
          body
        }
      );

      let data;
      try {
        data = await response.json();
      } catch {
        sendResponse({
          ok: false,
          uncertain: true,
          httpStatus: response.status,
          error: "Unknown API response. DO NOT resubmit votes."
        });
        return;
      }

      if (!response.ok || data.success !== true) {
        sendResponse({
          ok: false,
          uncertain: response.ok,
          httpStatus: response.status,
          errorCode: data.error_code ?? null,
          error: "GuruShots did not confirm the votes. No retry will be attempted."
        });
        return;
      }

      sendResponse({
        ok: true,
        confirmed: true,
        httpStatus: response.status,
        submittedCount: tokens.length
      });
    } catch (error) {
      sendResponse({
        ok: false,
        uncertain: true,
        error: error?.message || "Network error. DO NOT resubmit votes."
      });
    }
  })();

  return true;
});


// GRG AutoVoter: toolbar button toggles the page panel.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !/^https:\/\/(www\.)?gurushots\.com\//i.test(tab.url || "")) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, {
      type: "GRG_TOGGLE_PANEL"
    });
  } catch (error) {
    console.warn("GRG panel toggle failed:", error.message);
  }
});