// Cinematic launch: full intro the first time, a short heartbeat greeting once a day after that.
import { settings } from "./db.js";
import { esc, greetingText, dailyLine } from "./ui.js";

const SEEN = "bignotes.introSeen";
const LAST = "bignotes.greetDay";
const today = () => new Date().toDateString();
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const ECG = "M0 70 H150 L170 70 L182 52 L194 70 H232 L246 70 L258 14 L272 122 L286 46 L298 70 H340 L362 70 Q380 40 398 70 H600";

function shell(inner, cls = "") {
  const el = document.createElement("div");
  el.className = `intro ${cls}`;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Welcome to BigNotes");
  el.innerHTML = `<div class="intro-bg" aria-hidden="true">
      <i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i>
      ${Array.from({ length: 14 }, (_, k) => `<i class="cell" style="--x:${(k * 37) % 100}%;--d:${6 + (k % 5) * 1.7}s;--s:${6 + (k % 4) * 5}px;--delay:${-(k * 0.9)}s"></i>`).join("")}
    </div>${inner}`;
  return el;
}

function letters(word, start = 0) {
  return [...word].map((c, k) => `<span style="--i:${k + start}">${esc(c)}</span>`).join("");
}

/** First launch — the "wow" moment. */
function fullIntro(name) {
  return new Promise((resolve) => {
    const el = shell(`
      <div class="intro-stage">
        <svg class="intro-ecg" viewBox="0 0 600 140" aria-hidden="true">
          <defs><linearGradient id="ecgG" x1="0" x2="1"><stop offset="0" stop-color="#5483b3" stop-opacity="0"/><stop offset=".35" stop-color="#7da0ca"/><stop offset=".6" stop-color="#c1e8ff"/><stop offset="1" stop-color="#5483b3" stop-opacity="0"/></linearGradient></defs>
          <path class="ecg-glow" d="${ECG}"/><path class="ecg-line" d="${ECG}"/>
          <circle class="ecg-dot" r="5"><animateMotion dur="2.2s" begin="0.2s" fill="freeze" path="${ECG}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .25 1"/></circle>
        </svg>
        <div class="intro-brand"><span class="intro-mark" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></span>
          <span class="intro-word">${letters("bignotes")}<i class="intro-dot"></i></span></div>
        <h1 class="intro-hi"><span class="hi-wave">Hi,</span> <span class="hi-name">${esc(name)}</span><span class="hi-period">.</span></h1>
        <p class="intro-sub">Your lectures become questions, flashcards &amp; clinical cases.<br>Second year, <b>sorted</b>.</p>
        <div class="intro-feats" aria-hidden="true"><span>PDF → MCQs</span><span>FSRS cards</span><span>AI tutor</span><span>Clinical cases</span></div>
        <button class="intro-go">Let's begin <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button>
      </div>
      <div class="intro-powered">Powered by <b>Manzarlo</b></div>`);
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("play"));
    const go = el.querySelector(".intro-go");
    const done = () => {
      if (el.classList.contains("launching")) return;
      localStorage.setItem(SEEN, "1");
      localStorage.setItem(LAST, today());
      const r = go.getBoundingClientRect();
      el.style.setProperty("--cx", `${r.left + r.width / 2}px`);
      el.style.setProperty("--cy", `${r.top + r.height / 2}px`);
      // 1) press  2) light blooms from the button while the stage zooms through
      // 3) light dissolves and the app comes into focus behind it
      const flash = document.createElement("div");
      flash.className = "intro-flash";
      el.appendChild(flash);
      el.classList.add("launching");
      try {
        navigator.vibrate?.(12);
      } catch {}
      setTimeout(() => {
        document.documentElement.classList.add("app-enter");
        el.classList.add("dissolve");
      }, 720);
      setTimeout(() => {
        el.remove();
        resolve();
      }, 1300);
      setTimeout(() => document.documentElement.classList.remove("app-enter"), 2100);
    };
    go.onclick = done;
    setTimeout(() => go.focus({ preventScroll: true }), 3600);
    el.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === "Escape") && done());
  });
}

/** Every later day — 1.8 s heartbeat greeting, tap to skip. */
function dailyGreeting(name) {
  return new Promise((resolve) => {
    const el = shell(`
      <div class="intro-stage short">
        <svg class="intro-ecg" viewBox="0 0 600 140" aria-hidden="true">
          <defs><linearGradient id="ecgG" x1="0" x2="1"><stop offset="0" stop-color="#5483b3" stop-opacity="0"/><stop offset=".5" stop-color="#c1e8ff"/><stop offset="1" stop-color="#5483b3" stop-opacity="0"/></linearGradient></defs>
          <path class="ecg-glow" d="${ECG}"/><path class="ecg-line" d="${ECG}"/></svg>
        <h1 class="intro-hi"><span class="hi-wave">${esc(greetingText())},</span> <span class="hi-name">${esc(name)}</span></h1>
        <p class="intro-sub">${esc(dailyLine())}</p>
      </div>
      <div class="intro-powered">Powered by <b>Manzarlo</b></div>`, "is-short");
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("play"));
    let gone = false;
    const done = () => {
      if (gone) return;
      gone = true;
      localStorage.setItem(LAST, today());
      el.classList.add("fade-out");
      setTimeout(() => {
        el.remove();
        resolve();
      }, 450);
    };
    el.addEventListener("click", done);
    setTimeout(done, 2300);
  });
}

export function runIntro({ force = false } = {}) {
  if (reduced() && !force) {
    localStorage.setItem(SEEN, "1");
    return Promise.resolve();
  }
  const s = settings.get();
  const name = (s.name || "Hazim").trim();
  if (force || !localStorage.getItem(SEEN)) return fullIntro(name);
  if (s.dailyGreeting !== false && localStorage.getItem(LAST) !== today()) return dailyGreeting(name);
  return Promise.resolve();
}
