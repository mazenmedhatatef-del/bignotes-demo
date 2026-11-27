import { settings, logActivity } from "../db.js";
import { icon, esc, $, $$, toast, fmtDuration, german, banner, confetti } from "../ui.js";

const BREAK_LINES = [
  "Salad Days break — stretch it out.",
  "This old dog needs water. So do you.",
  "Chamber of reflection: five minutes, no phone.",
  "Still beating? Take a lap around the room.",
  "Easy now. Shoulders down, eyes off the screen.",
];
const breakLine = () => BREAK_LINES[Math.floor(Date.now() / 60000) % BREAK_LINES.length];
import { subjectsMap, activity } from "./common.js";
import { dayKey } from "../db.js";

// Timer state survives navigation (module-level)
const T = { phase: "focus", running: false, endsAt: 0, left: 0, subjectId: "", rounds: 0, startedFocusAt: 0 };
let wakeLock = null;

export async function render(el) {
  const st = settings.get();
  const { list: subjects } = await subjectsMap();
  if (!T.running && !T.left) T.left = st.focusMin * 60;
  const act = await activity();
  const todaySecs = act.rows.filter((r) => r.type === "focus" && r.day === dayKey()).reduce((a, r) => a + r.seconds, 0);

  el.innerHTML = `<div class="page">
    <header class="page-head"><div><div class="eyebrow">Tools</div><h1 class="h1" style="margin-top:6px">Focus</h1>
      <p class="small faint" style="margin-top:6px"><span id="todayF">${fmtDuration(todaySecs)}</span> focused today · ${T.rounds} rounds this session</p></div>
      <div class="actions"><select class="select" id="fsub" style="width:auto" aria-label="Subject"><option value="">No subject</option>${subjects
        .map((s) => `<option value="${s.id}" ${s.id === T.subjectId ? "selected" : ""}>${esc(s.name)}</option>`)
        .join("")}</select></div>
    </header>
    <div class="focus-wrap">
      <div class="segmented" role="group" aria-label="Phase">
        <button data-ph="focus" aria-pressed="${T.phase === "focus"}">Focus · ${st.focusMin}m</button>
        <button data-ph="break" aria-pressed="${T.phase === "break"}">Break · ${st.breakMin}m</button>
      </div>
      <div class="timer-ring">
        <svg viewBox="0 0 200 200" class="ring" aria-hidden="true"><circle class="track" cx="100" cy="100" r="90" stroke-width="6"/>
          <circle class="fill" id="arc" cx="100" cy="100" r="90" stroke-width="6" stroke="${T.phase === "focus" ? "var(--primary)" : "var(--info)"}" stroke-dasharray="${2 * Math.PI * 90}" stroke-dashoffset="0" style="transition:stroke-dashoffset 1s linear"/></svg>
        <div class="time"><b id="tt" class="tabular" role="timer" aria-live="off">--:--</b><span class="small faint" id="tl">${T.phase === "focus" ? (german() ? "Konzentration" : "Deep work") : esc(breakLine())}</span></div>
      </div>
      <div class="row">
        <button class="icon-btn" id="reset" aria-label="Reset timer" style="border:1px solid var(--border-strong);width:56px;height:56px">${icon("reset")}</button>
        <button class="btn primary lg" id="toggle" style="min-width:180px;min-height:64px;font-size:1.1rem">${T.running ? icon("pause") + " Pause" : icon("play") + " Start"}</button>
        <button class="icon-btn" id="skip" aria-label="Skip to next phase" style="border:1px solid var(--border-strong);width:56px;height:56px">${icon("right")}</button>
      </div>
      <div class="card flat" style="padding:14px 18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;max-width:520px">
        <span class="small" style="font-weight:600">${icon("pulse", 16, 'style="display:inline;vertical-align:-3px;color:var(--primary)"')} Study soundtrack · Mac DeMarco</span>
        <a class="btn sm" href="https://open.spotify.com/search/Mac%20DeMarco" target="_blank" rel="noopener">Spotify</a>
        <a class="btn sm" href="https://music.apple.com/search?term=Mac%20DeMarco" target="_blank" rel="noopener">Apple Music</a>
      </div>
      <p class="xs faint" style="max-width:420px">Tip: put the iPad in Do Not Disturb. The screen stays awake while the timer runs.</p>
    </div>
  </div>`;

  const total = () => (T.phase === "focus" ? st.focusMin : st.breakMin) * 60;
  const C = 2 * Math.PI * 90;
  function paint() {
    const left = T.running ? Math.max(0, Math.round((T.endsAt - Date.now()) / 1000)) : T.left;
    const tt = $("#tt", el);
    if (!tt) return;
    tt.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
    $("#arc", el).setAttribute("stroke-dashoffset", C * (1 - left / total()));
    document.title = T.running ? `${tt.textContent} · BigNotes` : "BigNotes — Med Study";
    if (T.running && left <= 0) complete();
  }
  async function complete() {
    T.running = false;
    releaseWake();
    if (T.phase === "focus") {
      T.rounds++;
      await logActivity({ type: "focus", subjectId: T.subjectId || null, count: 0, seconds: st.focusMin * 60 });
      chime();
      banner(german() ? "Halbzeit!" : "Half-time!", "Focus round done — take a break");
      confetti({ count: 80 });
      T.phase = "break";
    } else {
      chime();
      toast(german() ? "Anpfiff! Break over — back to it" : "Break over — back to it");
      T.phase = "focus";
    }
    T.left = total();
    render(el);
  }
  async function toggle() {
    if (T.running) {
      T.left = Math.max(0, Math.round((T.endsAt - Date.now()) / 1000));
      T.running = false;
      releaseWake();
    } else {
      T.endsAt = Date.now() + T.left * 1000;
      T.running = true;
      requestWake();
    }
    render(el);
  }
  $("#toggle", el).onclick = toggle;
  $("#reset", el).onclick = () => {
    T.running = false;
    T.left = total();
    releaseWake();
    render(el);
  };
  $("#skip", el).onclick = () => {
    T.running = false;
    T.phase = T.phase === "focus" ? "break" : "focus";
    T.left = (T.phase === "focus" ? st.focusMin : st.breakMin) * 60;
    releaseWake();
    render(el);
  };
  $$("[data-ph]", el).forEach(
    (b) =>
      (b.onclick = () => {
        if (T.running) return;
        T.phase = b.dataset.ph;
        T.left = total();
        render(el);
      })
  );
  $("#fsub", el).onchange = (e) => (T.subjectId = e.target.value);
  paint();
  const iv = setInterval(paint, 500);
  return () => clearInterval(iv);
}

async function requestWake() {
  try {
    wakeLock = await navigator.wakeLock?.request("screen");
  } catch {}
}
function releaseWake() {
  try {
    wakeLock?.release();
  } catch {}
  wakeLock = null;
}
function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880, 990].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.55);
    });
  } catch {}
}
