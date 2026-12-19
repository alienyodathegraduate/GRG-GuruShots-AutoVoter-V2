(() => {
  if (window.__GRG_AUTOVOTER_LOADED__) return;
  window.__GRG_AUTOVOTER_LOADED__ = true;

  function classifyOrientation(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) ||
        width <= 0 || height <= 0) return "unknown";
    if (height > width) return "vertical";
    if (width > height) return "horizontal";
    return "square";
  }

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function buildVotingQueue(photoRecords) {
    const eligible = photoRecords.filter(p => !p.adult);
    const vertical = eligible.filter(p => p.orientation === "vertical");
    const fallback = eligible.filter(p => p.orientation === "horizontal");
    return {
      vertical: shuffle(vertical),
      fallback: shuffle(fallback)
    };
  }

  window.GRGAutoVoter = Object.freeze({
    classifyOrientation,
    shuffle,
    buildVotingQueue
  });



  function readSessionToken() {
    const item = document.cookie.split(";")
      .map(value => value.trim())
      .find(value => value.startsWith("gs_t="));

    if (!item) return "";

    const raw = item.slice(5);
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  function getCurrentChallengeSlug() {
    const match = location.pathname.match(/^\/challenge\/([^/]+)/i);
    return match ? decodeURIComponent(match[1]) : "";
  }

  async function testApi(status) {
    const slug = getCurrentChallengeSlug();

    if (!slug) {
      status.textContent =
        "No challenge is open. Open a challenge to run the test.";
      return;
    }

    status.textContent = `Detecting challenge: ${slug}...`;

    const token = readSessionToken();

    if (!token) {
      status.textContent = "gs_t token unavailable. Check your login status.";
      return;
    }

    try {
      const result = await chrome.runtime.sendMessage({
        type: "GRG_GET_VOTE_DATA",
        token,
        challengeUrl: slug
      });

      if (!result?.ok) {
        status.textContent =
          `Request failed (${result?.stage || "API"}). ` +
          `HTTP: ${result?.httpStatus ?? "-"}; ` +
          `Code: ${result?.errorCode ?? "-"}; ` +
          `${result?.error || "Request unsuccessful."}`;
        return;
      }

      status.textContent =
        `${result.challengeTitle} | ID: ${result.challengeId} | ` +
        `Exposure: ${result.exposure}% | ` +
        `Voting: ${result.votingOpen ? "Open" : "Closed"} | ` +
        `Photos: ${result.imagesCount} | ` +
        `Joined: ${result.isJoined ? "Yes" : "No"}`;

      const classified = (result.photoRecords || []).map(photo => ({
        ...photo,
        orientation: classifyOrientation(photo.width, photo.height)
      }));

      const queue = buildVotingQueue(classified);

      // PREVIEW ONLY: does not submit votes.
      const targetExposure = 100;
      const voteRatio = Number(result.exposureDetails?.vote_ratio);
      const currentExposure = Number(result.exposure);
      const safeVertical = queue.vertical.filter(p => !p.adult);
      const safeHorizontal = queue.fallback.filter(
        p => p.orientation === "horizontal" && !p.adult
      );

      let preview = {
        valid: false,
        reason: "Date insuficiente pentru estimare."
      };

      if (Number.isFinite(voteRatio) && voteRatio > 0 &&
          Number.isFinite(currentExposure)) {
        const estimatedTotal = Math.ceil(
          Math.max(0, targetExposure - currentExposure) / voteRatio
        );

        const limit = Number(result.voteLimit);
        const allowed = Number.isFinite(limit) && limit > 0
          ? Math.floor(limit) : 0;

        const verticalSelected = safeVertical.slice(0, estimatedTotal);
        const horizontalNeeded = Math.max(
          0, estimatedTotal - verticalSelected.length
        );
        const horizontalSelected = safeHorizontal.slice(
          0,
          Math.max(0, Math.min(
            horizontalNeeded,
            allowed - verticalSelected.length
          ))
        );

        const selectedPhotos = [
          ...verticalSelected,
          ...horizontalSelected
        ];

        const uniqueTokens = new Set(
          selectedPhotos.map(p => p.token).filter(Boolean)
        );

        const selectionAudit = {
          total: selectedPhotos.length,
          vertical: verticalSelected.length,
          horizontal: horizontalSelected.length,
          square: selectedPhotos.filter(
            p => classifyOrientation(p.width, p.height) === "square"
          ).length,
          adult: selectedPhotos.filter(p => p.adult === true).length,
          missingDimensions: selectedPhotos.filter(
            p => !Number.isFinite(Number(p.width)) ||
                 !Number.isFinite(Number(p.height))
          ).length,
          missingTokens: selectedPhotos.filter(p => !p.token).length,
          duplicateTokens: selectedPhotos.length - uniqueTokens.size,
          photos: selectedPhotos.map((p, index) => ({
            number: index + 1,
            orientation: p.orientation,
            width: p.width,
            height: p.height
          }))
        };

        console.info(
          "GRG AutoVoter - SELECTION AUDIT (NO TOKENS)",
          selectionAudit
        );
        const selectedCount =
          verticalSelected.length + horizontalSelected.length;

        preview = {
          valid: true,
          estimatedTotal,
          selectedVertical: verticalSelected.length,
          selectedHorizontal: horizontalSelected.length,
          selectedTotal: selectedCount,
          voteLimit: allowed,
          enoughPhotos: selectedCount >= estimatedTotal,
          estimatedExposure: currentExposure +
            selectedCount * voteRatio
        };
      }

      console.info("GRG AutoVoter - SELECTION PREVIEW (NO VOTING)", preview);

      if (preview.valid) {
        status.textContent +=
          ` | PREVIEW: ${preview.selectedTotal} photos` +
          ` (${preview.selectedVertical} vertical + ` +
          `${preview.selectedHorizontal} horizontal)` +
          ` | Estimated exposure: ${preview.estimatedExposure.toFixed(2)}%` +
          (preview.enoughPhotos ? "" : " | Not enough photos");
      }
      const horizontalCount = classified.filter(
        p => p.orientation === "horizontal"
      ).length;
      const squareCount = classified.filter(
        p => p.orientation === "square"
      ).length;
      const unknownCount = classified.filter(
        p => p.orientation === "unknown"
      ).length;
      const adultCount = classified.filter(p => p.adult).length;

      status.textContent +=
        ` | Vertical: ${queue.vertical.length}` +
        ` | Horizontal: ${horizontalCount}` +
        ` | Square: ${squareCount}` +
        ` | Unknown: ${unknownCount}` +
        ` | Adult: ${adultCount}` +
        ` | Vote limit: ${result.voteLimit}` +
        ` | Vote factor: ${result.voteExposureFactor}`;

      console.info("GRG AutoVoter - Selection statistics", {
        vertical: queue.vertical.length,
        horizontal: horizontalCount,
        patrate: squareCount,
        unknown: unknownCount,
        adult: adultCount,
        limitaVoturi: result.voteLimit,
        factorVot: result.voteExposureFactor
      });

      console.info("GRG AutoVoter - Exposure analysis", {
        exposure: result.exposure,
        exposureDetails: result.exposureDetails,
        votingPower: result.votingPower,
        voteLimit: result.voteLimit,
        imagesLimit: result.imagesLimit
      });

      console.info("GRG AutoVoter - Photo structure", {
        imageFields: result.imageFields,
        voteRelatedFields: result.voteRelatedFields,
        imageSample: result.imageSample
      });
    } catch (error) {
      status.textContent = `Error: ${error.message}`;
    }
  }

  let grgVoteInProgress = false;

  async function startVoting(status, startButton, challengeSlug, refreshDashboard) {
    if (grgVoteInProgress) {
      status.textContent = "A vote submission is already in progress."; 
      return;
    }

    grgVoteInProgress = true;
    startButton.disabled = true;

    try {
      status.textContent = "Reading current challenge data...";

      await chrome.runtime.sendMessage({
        type: "GRG_SET_STATE",
        state: "running"
      });

      const token = readSessionToken();
      const slug = challengeSlug;

      if (!token || !slug) {
        throw new Error("Session token or challenge URL is missing.");
      }

      const result = await chrome.runtime.sendMessage({
        type: "GRG_GET_VOTE_DATA",
        token,
        challengeUrl: slug
      });

      if (!result || !result.ok) {
        throw new Error(result?.error || "Could not read voting data.");
      }

      if (result.votingOpen !== true) {
        throw new Error("Voting is not open for this challenge.");
      }

      if (result.isJoined !== true) {
        throw new Error("This account has not joined the challenge.");
      }

      const challengeId = Number(result.challengeId);

      if (!Number.isSafeInteger(challengeId) || challengeId <= 0) {
        throw new Error("Invalid challenge ID.");
      }

      const targetExposure = 100;
      const exposure = Number(result.exposure);
      const voteRatio = Number(result.exposureDetails?.vote_ratio);

      if (!Number.isFinite(exposure) ||
          !Number.isFinite(voteRatio) ||
          voteRatio <= 0) {
        throw new Error("Invalid exposure data or vote ratio.");
      }

      const voteLimit = Math.floor(Number(result.voteLimit));
      const imagesLimit = Number(result.imagesLimit);
      const caps = [voteLimit, 200];

      if (Number.isFinite(imagesLimit) && imagesLimit > 0) {
        caps.push(Math.floor(imagesLimit));
      }

      const allowed = Math.min(...caps);

      if (!Number.isSafeInteger(allowed) || allowed <= 0) {
        throw new Error("The API returned an invalid vote limit.");
      }

      const records = Array.isArray(result.photoRecords)
        ? result.photoRecords
        : [];

      const seen = new Set();
      const vertical = [];
      const secondary = [];
      const horizontal = [];

      for (const photo of records) {
        if (!photo ||
            typeof photo.token !== "string" ||
            !photo.token.trim() ||
            seen.has(photo.token)) {
          continue;
        }

        seen.add(photo.token);

        const orientation = classifyOrientation(
          Number(photo.width),
          Number(photo.height)
        );

        const item = {
          ...photo,
          orientation,
          adult: photo.adult === true
        };

        if (orientation === "vertical" && !item.adult) {
          vertical.push(item);
        } else if (orientation === "square" || item.adult) {
          secondary.push(item);
        } else if (orientation === "horizontal") {
          horizontal.push(item);
        }
      }

      const ordered = [
        ...shuffle(vertical),
        ...shuffle(secondary),
        ...shuffle(horizontal)
      ];

      const needed = Math.ceil(
        Math.max(0, targetExposure - exposure) / voteRatio
      );

      if (needed <= 0) {
        status.textContent =
          "Exposure target already reached. No votes submitted.";
        return;
      }

      if (ordered.length === 0) {
        throw new Error("No eligible photos with valid tokens were found.");
      }

      const selected = ordered.slice(0, Math.min(needed, allowed));
      const tokens = selected.map(photo => photo.token);

      if (tokens.length === 0) {
        throw new Error("No photos selected for submission.");
      }

      status.textContent =
        `Submitting one batch of ${tokens.length} votes...`;

      // Never retry after a submission request has been sent.

      const submitted = await chrome.runtime.sendMessage({
        type: "GRG_SUBMIT_VOTES",
        sessionToken: token,
        challengeId,
        tokens,
        voteLimit: allowed
      });

      if (submitted?.ok === true && submitted?.confirmed === true) {
        status.textContent =
          `Confirmed: ${submitted.submittedCount} votes. Updating dashboard...`;

        const refreshed = await refreshDashboard();

        status.textContent = refreshed
          ? `Confirmed: ${submitted.submittedCount} votes. Dashboard updated.`
          : `Confirmed: ${submitted.submittedCount} votes. Dashboard refresh failed. Use Refresh to retry.`;
      } else {
        status.textContent =
          submitted?.error ||
          "Submission outcome uncertain. Do not submit again.";
      }
    } catch (error) {
      status.textContent = `Error: ${error.message}`;
    } finally {
      grgVoteInProgress = false;

      startButton.disabled = false;
    }
  }
  async function mountPanel() {
    const settings = await chrome.runtime.sendMessage({
      type: "GRG_GET_SETTINGS"
    });

    if (document.getElementById("grg-autovoter-panel")) return;

    const panel = document.createElement("section");
    panel.id = "grg-autovoter-panel";
    panel.hidden = true;
    panel.style.setProperty("display", "none", "important");

    const header = document.createElement("header");
    header.className = "grg-head";

    const title = document.createElement("strong");
    title.textContent = "GRG AutoVoter";

    const supportButton = document.createElement("a");
    supportButton.className = "grg-support";
    supportButton.href = "https://ko-fi.com/grgautovoter";
    supportButton.target = "_blank";
    supportButton.rel = "noopener noreferrer";
    supportButton.textContent = "Buy a coffee";

    const headerLeft = document.createElement("div");
    headerLeft.className = "grg-header-left";
    headerLeft.append(title, supportButton);

    const headerRight = document.createElement("div");
    headerRight.className = "grg-header-right";

    const count = document.createElement("span");
    count.className = "grg-count";
    count.textContent = "Loading...";

    const minimize = document.createElement("button");
    minimize.type = "button";
    minimize.className = "grg-min";
    minimize.setAttribute("aria-label", "Minimize");
    minimize.textContent = "−";

    const close = document.createElement("button");
    close.type = "button";
    close.className = "grg-close";
    close.setAttribute("aria-label", "Close panel");
    close.textContent = "×";

    headerRight.append(count, minimize, close);
    header.append(headerLeft, headerRight);

    const main = document.createElement("div");
    main.className = "grg-main";

    const toolbar = document.createElement("div");
    toolbar.className = "grg-toolbar";

    const target = document.createElement("span");
    target.textContent =
      `Target exposure: ${Number(settings?.targetExposure) || 100}%`;

    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "grg-refresh";
    refresh.textContent = "Refresh";

    toolbar.append(target, refresh);

    const status = document.createElement("div");
    status.className = "grg-status";
    status.textContent = "Loading active challenges...";

    const list = document.createElement("div");
    list.className = "grg-list";

    main.append(toolbar, status, list);

    const footer = document.createElement("footer");
    footer.className = "grg-footer";
    const note = document.createElement("small");
    note.textContent =
      "One vote batch per click. No automatic voting or retries.";

    footer.append(note);
    panel.append(header, main, footer);

    const style = document.createElement("style");
    style.textContent = `
      #grg-autovoter-panel {
        position:fixed; z-index:2147483647;
        right:18px; bottom:18px;
        width:380px; max-width:calc(100vw - 24px);
        height:min(680px, 82vh);
        max-height:calc(100vh - 30px);
        display:flex; flex-direction:column;
        color:#f5f5f5; background:#101010;
        border:1px solid #80651b;
        border-radius:15px; overflow:hidden;
        box-shadow:0 12px 40px #0009;
        font:13px/1.45 Arial,sans-serif;
      }
      #grg-autovoter-panel * { box-sizing:border-box; }
      #grg-autovoter-panel button {
        font:inherit; cursor:pointer;
      }
      #grg-autovoter-panel button:disabled {
        opacity:.45; cursor:not-allowed;
      }
      #grg-autovoter-panel .grg-head {
        flex:0 0 auto;
        display:flex; align-items:center;
        justify-content:space-between;
        padding:13px 15px;
        background:#191919;
        border-bottom:1px solid #292929;
      }
      #grg-autovoter-panel .grg-head strong {
        color:#FFC928; font-size:15px;
        letter-spacing:.3px;
      }
      #grg-autovoter-panel .grg-header-left {
        display:flex; align-items:center; gap:9px;
        min-width:0;
      }
      #grg-autovoter-panel .grg-header-right {
        display:flex; align-items:center; gap:7px;
      }
      #grg-autovoter-panel .grg-count {
        color:#999; font-size:11px; margin-right:5px;
      }
      #grg-autovoter-panel .grg-min,
      #grg-autovoter-panel .grg-close {
        width:27px; height:27px; padding:0;
        border:0; border-radius:6px;
        color:#ddd; background:transparent;
        font-size:19px;
      }
      #grg-autovoter-panel .grg-min:hover,
      #grg-autovoter-panel .grg-close:hover {
        background:#303030; color:#FFC928;
      }
      #grg-autovoter-panel .grg-main {
        flex:1 1 auto; min-height:0;
        display:flex; flex-direction:column;
        padding:12px 13px 5px;
      }
      #grg-autovoter-panel .grg-toolbar {
        flex:0 0 auto;
        display:flex; align-items:center;
        justify-content:space-between;
        margin-bottom:10px;
        color:#aaa; font-size:11px;
      }
      #grg-autovoter-panel .grg-refresh {
        border:1px solid #444; border-radius:6px;
        padding:5px 10px;
        background:#202020; color:#FFC928;
      }
      #grg-autovoter-panel .grg-refresh:hover {
        border-color:#FFC928;
      }
      #grg-autovoter-panel .grg-status {
        flex:0 0 auto;
        min-height:20px; margin-bottom:8px;
        color:#b9a45f; font-size:11px;
        overflow-wrap:anywhere;
      }
      #grg-autovoter-panel .grg-list {
        flex:1 1 auto; min-height:0;
        overflow-y:auto; overscroll-behavior:contain;
        padding:1px 3px 8px 0;
      }
      #grg-autovoter-panel .grg-card {
        padding:12px; margin-bottom:9px;
        border:1px solid #303030;
        border-radius:10px; background:#191919;
      }
      #grg-autovoter-panel .grg-card-top {
        display:flex; justify-content:space-between;
        align-items:flex-start; gap:10px;
      }
      #grg-autovoter-panel .grg-name {
        color:#f2f2f2; font-weight:600;
        font-size:13px; overflow-wrap:anywhere;
      }
      #grg-autovoter-panel .grg-exposure {
        flex:0 0 auto; color:#FFC928;
        font-weight:bold; font-size:14px;
      }
      #grg-autovoter-panel .grg-progress {
        height:4px; margin:9px 0;
        border-radius:5px; background:#353535;
        overflow:hidden;
      }
      #grg-autovoter-panel .grg-progress span {
        display:block; height:100%;
        background:#FFC928; border-radius:5px;
      }
      #grg-autovoter-panel .grg-meta {
        display:flex; flex-wrap:wrap;
        gap:5px 13px; color:#999;
        font-size:10px;
      }
      #grg-autovoter-panel .grg-card-bottom {
        display:flex; justify-content:space-between;
        align-items:center; gap:8px; margin-top:11px;
      }
      #grg-autovoter-panel .grg-time {
        color:#888; font-size:10px;
      }
      #grg-autovoter-panel .grg-vote {
        min-width:85px; padding:7px 13px;
        border:0; border-radius:6px;
        background:#FFC928; color:#171717;
        font-weight:bold; font-size:11px;
      }
      #grg-autovoter-panel .grg-vote:hover:not(:disabled) {
        background:#ffda58;
      }
      #grg-autovoter-panel .grg-vote.complete {
        background:#292929; color:#aaa;
      }
      #grg-autovoter-panel .grg-empty {
        padding:25px 12px; text-align:center;
        color:#999; font-size:12px;
      }
      #grg-autovoter-panel .grg-footer {
        flex:0 0 auto; padding:10px 13px 12px;
        background:#151515;
        border-top:1px solid #303030;
      }
      #grg-autovoter-panel .grg-support {
        display:inline-flex; align-items:center; justify-content:center;
        white-space:nowrap; padding:6px 9px;
        border:1px solid #a78320; border-radius:6px;
        background:#242018; color:#FFC928;
        font-weight:bold; text-decoration:none; font-size:11px;
      }
      #grg-autovoter-panel .grg-support:hover {
        background:#FFC928; color:#171717;
      }
      #grg-autovoter-panel .grg-footer small {
        display:block; margin-top:7px;
        color:#777; text-align:center; font-size:10px;
      }
      #grg-autovoter-panel.grg-collapsed {
        height:auto !important;
        min-height:0 !important;
      }
      #grg-autovoter-panel.grg-collapsed .grg-main,
      #grg-autovoter-panel.grg-collapsed .grg-footer {
        display:none !important;
      }
      @media (max-width:480px) {
        #grg-autovoter-panel {
          right:8px; bottom:8px;
          width:calc(100vw - 16px);
          max-height:calc(100vh - 16px);
        }
      }
    `;

    document.documentElement.append(style, panel);

    function formatTime(value) {
      if (!value || typeof value !== "object") return "Time remaining unavailable";

      const parts = [];
      for (const key of ["days", "hours", "minutes"]) {
        const amount = Number(value[key]);
        if (Number.isFinite(amount) && amount > 0) {
          parts.push(`${amount}${key === "days" ? "d" : key === "hours" ? "h" : "m"}`);
        }
      }

      return parts.length ? `${parts.join(" ")} left` : "Closing soon";
    }

    function addMeta(parent, label, value) {
      const item = document.createElement("span");
      item.textContent = `${label}: ${value}`;
      parent.append(item);
    }

    async function loadChallenges() {
      refresh.disabled = true;
      status.textContent = "Loading active challenges...";
      list.replaceChildren();
      count.textContent = "Loading...";

      try {
        const token = readSessionToken();
        if (!token) {
          throw new Error("Session token unavailable. Please sign in again.");
        }

        const result = await chrome.runtime.sendMessage({
          type: "GRG_GET_ACTIVE_CHALLENGES",
          token
        });

        if (!result?.ok) {
          throw new Error(result?.error || "Could not load challenges.");
        }

        const challenges = Array.isArray(result.challenges)
          ? result.challenges : [];

        // Sort active challenges by remaining time, shortest first.
        const getRemainingMinutes = challenge => {
          const value = challenge?.timeLeft;

          if (!value || typeof value !== "object") {
            return Infinity;
          }

          const days = Number(value.days);
          const hours = Number(value.hours);
          const minutes = Number(value.minutes);

          if (![days, hours, minutes].every(Number.isFinite) ||
              days < 0 || hours < 0 || minutes < 0) {
            return Infinity;
          }

          return days * 1440 + hours * 60 + minutes;
        };

        challenges.sort((a, b) =>
          getRemainingMinutes(a) - getRemainingMinutes(b)
        );

        count.textContent = `${challenges.length} active`;
        status.textContent = challenges.length
          ? "Select a competition to fill its exposure."
          : "No active challenges found.";

        if (!challenges.length) {
          const empty = document.createElement("div");
          empty.className = "grg-empty";
          empty.textContent = "No active competitions available.";
          list.append(empty);
          return true;
        }

        for (const challenge of challenges) {
          const card = document.createElement("article");
          card.className = "grg-card";

          const top = document.createElement("div");
          top.className = "grg-card-top";

          const name = document.createElement("div");
          name.className = "grg-name";
          name.textContent = challenge.title;

          const exposure = document.createElement("div");
          exposure.className = "grg-exposure";

          const currentExposure = Number(challenge.exposure);
          const safeExposure = Number.isFinite(currentExposure)
            ? Math.max(0, Math.min(100, currentExposure)) : 0;

          exposure.textContent = `${safeExposure}%`;
          top.append(name, exposure);

          const progress = document.createElement("div");
          progress.className = "grg-progress";

          const fill = document.createElement("span");
          fill.style.width = `${safeExposure}%`;
          progress.append(fill);

          const meta = document.createElement("div");
          meta.className = "grg-meta";
          addMeta(meta, "Votes", Number(challenge.votes) || 0);
          addMeta(meta, "Rank", Number(challenge.rank) || "-");
          if (Number(challenge.players) > 0) {
            addMeta(meta, "Players", challenge.players);
          }

          const bottom = document.createElement("div");
          bottom.className = "grg-card-bottom";

          const time = document.createElement("span");
          time.className = "grg-time";
          time.textContent = formatTime(challenge.timeLeft);

          const vote = document.createElement("button");
          vote.type = "button";
          vote.className = "grg-vote";

          if (safeExposure >= 100) {
            vote.textContent = "COMPLETE";
            vote.disabled = true;
            vote.classList.add("complete");
          } else {
            vote.textContent = "VOTE";
            vote.addEventListener("click", async () => {
              await startVoting(status, vote, challenge.url, loadChallenges);
            });
          }

          bottom.append(time, vote);
          card.append(top, progress, meta, bottom);
          list.append(card);
        }

        return true;
      } catch (error) {
        count.textContent = "Unavailable";
        status.textContent = error.message;

        const empty = document.createElement("div");
        empty.className = "grg-empty";
        empty.textContent = "Could not load active challenges. Try Refresh.";
        list.append(empty);
        return false;
      } finally {
        refresh.disabled = false;
      }
    }

    refresh.addEventListener("click", loadChallenges);

    minimize.addEventListener("click", () => {
      panel.classList.toggle("grg-collapsed");
    });

    close.addEventListener("click", () => {
      panel.hidden = true;
      panel.style.setProperty("display", "none", "important");
    });

    loadChallenges();
  }
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "GRG_TOGGLE_PANEL") return;

    (async () => {
      let panel = document.getElementById("grg-autovoter-panel");

      if (!panel) {
        await mountPanel();
        panel = document.getElementById("grg-autovoter-panel");
      }

      if (!panel) {
        throw new Error("GRG panel could not be created.");
      }

      const shouldOpen =
        panel.hidden || panel.style.display === "none";

      if (shouldOpen) {
        panel.hidden = false;
        panel.style.removeProperty("display");
        panel.classList.remove("grg-collapsed");
      } else {
        panel.hidden = true;
        panel.style.setProperty("display", "none", "important");
      }

      sendResponse({
        ok: true,
        visible: shouldOpen
      });
    })().catch(error => {
      sendResponse({
        ok: false,
        error: error.message
      });
    });

    return true;
  });
})();
