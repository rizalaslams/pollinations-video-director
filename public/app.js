// Wire the page to the lab: poll /api/state, one running job, stamp on done.
"use strict";

const $ = (id) => document.getElementById(id);
const form = $("run-form"), promptEl = $("prompt"), scenesEl = $("scenes"),
    modeEl = $("mode"), narrateEl = $("narrate"), runBtn = $("runBtn"),
    runLabel = $("runLabel"), errEl = $("err"),
    stepsWrap = $("stepsWrap"), logLine = $("logLine"),
    boardEl = $("board"), boardTitle = $("boardTitle"), logline = $("logline"),
    sceneList = $("sceneList"), resultEl = $("result"), player = $("player"),
    readyStamp = $("readyStamp"), printMeta = $("printMeta"),
    download = $("download"), jobNo = $("jobNo"), live = $("live"),
    connect = document.querySelector("polli-connect");

// Visitors sign in with the polli-connect widget: their own balance bills
// every film. Without sign-in the lab falls back to the server-side key.
const getKey = () => (typeof connect?.apiKey === "string" && connect.apiKey.startsWith("sk_") ? connect.apiKey : null);

const STEP_KEYS = ["storyboard", "stills", "voiceover", "assembly"];
const stepEls = Object.fromEntries(
    [...document.querySelectorAll(".steps li")].map((li) => [li.dataset.step, li]),
);

let busy = false;
let shownJob = null;
let shownBoard = false;
let jobStarted = false; // true once the lab accepted a run (202 or rehydrated)

function setStep(key, state, note = "") {
    const li = stepEls[key];
    if (!li) return;
    li.classList.remove("active", "done");
    const st = li.querySelector(".st");
    if (state === "active") {
        li.classList.add("active");
        st.innerHTML = '<span class="spinner"></span>' + (note ? ` ${note}` : " working");
    } else if (state === "done") {
        li.classList.add("done");
        st.textContent = note || "done ✓";
    } else {
        st.textContent = "—";
    }
}

function resetSteps() {
    STEP_KEYS.forEach((k) => setStep(k, "idle"));
}

function onStep(text) {
    if (live.textContent !== text) live.textContent = text;
    const lower = text.toLowerCase();
    for (const key of STEP_KEYS) {
        if (lower.startsWith(key)) {
            const note = text.slice(key.length).replace(/^[\s—-]+/, "").slice(0, 34);
            setStep(key, "active", note);
        }
    }
    if (lower.startsWith("voiceover")) setStep("stills", "done");
    // The stills line covers both render phases that run before assembly:
    // free still frames and the (optional, slow) paid video clips.
    if (lower.startsWith("still frames") || lower.startsWith("video clips")) {
        setStep("storyboard", "done");
        setStep("stills", "active");
    }
    if (lower.startsWith("assembly")) setStep("stills", "done", "ready");
    if (lower.startsWith("done")) STEP_KEYS.forEach((k) => setStep(k, "done"));
}

function showError(msg) {
    errEl.hidden = false;
    errEl.textContent = msg;
    live.textContent = msg;
    // An empty-prompt refusal happens before the job exists: clear the
    // ticket. A mid-run failure keeps it — the steps tell the user how far
    // the lab got.
    if (!jobStarted) {
        stepsWrap.hidden = true;
        boardEl.hidden = true;
    }
    busy = false;
    runBtn.disabled = false;
    runLabel.textContent = "Send to the lab";
}

function renderBoard(board, job = "") {
    boardTitle.textContent = board.title ?? "Untitled job";
    logline.textContent = board.logline ?? "";
    sceneList.innerHTML = (board.scenes ?? [])
        .map(
            (s, i) => `<li>
        <img src="/api/out/${job}/scene-${i + 1}.jpg" alt="Scene ${s.n ?? i + 1} still frame">
        <div>
          <span class="no">SCENE ${String(s.n ?? i + 1).padStart(2, "0")}</span>
          <p class="narr">${String(s.narration ?? "").replace(/[<>&]/g, "")}</p>
          <span class="vp">${String(s.videoPrompt ?? "").replace(/[<>&]/g, "")}</span>
        </div>
      </li>`,
        )
        .join("");
    boardEl.hidden = false;
}

function renderState(s) {
    if (s.busy && !busy) {
        busy = true;
        jobStarted = true;
        runBtn.disabled = true;
        runLabel.textContent = "In the lab…";
        errEl.hidden = true;
        stepsWrap.hidden = false;
        resultEl.hidden = true;
        readyStamp.hidden = true;
        shownJob = null;
        shownBoard = false;
        resetSteps();
        setStep("storyboard", "active");
    }
    if (s.busy) onStep(s.log);
    if (s.board && s.job && !shownBoard) {
        renderBoard(s.board, s.job);
        shownBoard = true;
    }
    if (s.error) showError(s.error);
    if (!s.busy && s.video && s.job !== shownJob) {
        shownJob = s.job;
        onStep("done");
        logLine.textContent = "";
        renderBoard(s.board, s.job);
        player.src = s.video;
        download.href = s.video;
        printMeta.textContent = `${s.board?.scenes?.length ?? 0} scenes · assembled locally with ffmpeg`;
        resultEl.hidden = false;
        readyStamp.hidden = false;
        live.textContent = "The print is ready.";
        busy = false;
        runBtn.disabled = false;
        runLabel.textContent = "Send to the lab";
    }
}

// Instant ack: the label moves before the async submit round-trip.
runBtn.addEventListener("click", () => {
    if (!busy) runLabel.textContent = "Sending…";
});

form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    errEl.hidden = true;
    const prompt = promptEl.value.trim();
    runLabel.textContent = "Sending…";
    busy = true;
    jobStarted = false;
    runBtn.disabled = true;
    runLabel.textContent = "In the lab…";
    jobNo.textContent = `JOB ${new Date().toISOString().slice(11, 19).replace(/:/g, "")}`;
    stepsWrap.hidden = false;
    boardEl.hidden = true;
    resultEl.hidden = true;
    readyStamp.hidden = true;
    shownBoard = false;
    shownJob = null;
    resetSteps();
    setStep("storyboard", "active");
    live.textContent = "Sending the prompt to the lab.";

    try {
        const res = await fetch("/api/run", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                prompt,
                scenes: Number(scenesEl.value),
                mode: modeEl.value,
                narrate: narrateEl.checked,
                key: getKey() ?? undefined,
            }),
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            showError(data.error ?? `Lab refused the job (${res.status}).`);
            return;
        }
        jobStarted = true;
    } catch {
        showError("Could not reach the lab server. Is `node serve.mjs` running?");
    }
});

setInterval(async () => {
    try {
        const s = await fetch("/api/state", { cache: "no-store" }).then((r) => r.json());
        renderState(s);
    } catch {
        /* the server may be down between runs; the next tick retries */
    }
}, 1200);
