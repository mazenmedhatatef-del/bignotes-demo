// Cinematic launch: full intro the first time, then a short greeting.
// Profiles with a personal message (e.g. Lara ← Ahmed) get a letter that unfolds
// after the intro, and the message greets her every time she opens the app.
import { settings } from "./db.js";
import { esc, greetingText, dailyLine } from "./ui.js";
import { PROFILE, key } from "./profile.js";

const SEEN = key("introSeen");
const LAST = key("greetDay");
const MSG_SESSION = key("msgShown");
const today = () => new Date().toDateString();
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const ECG = "M0 70 H150 L170 70 L182 52 L194 70 H232 L246 70 L258 14 L272 122 L286 46 L298 70 H340 L362 70 Q380 40 398 70 H600";
const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2 0 3.4 1.1 4.4 2.6 1-1.5 2.4-2.6 4.4-2.6 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z";
const ARROW = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`;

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

let fontLoaded = false;
function loadLetterFont() {
  if (fontLoaded) return;
  fontLoaded = true;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap";
  document.head.appendChild(l);
}

/** The letter card. `quick` = the every-open version. */
function letterHTML({ quick = false } = {}) {
  const words = PROFILE.message.split(/\s+/);
  const step = quick ? 0.035 : 0.06;
  const start = quick ? 0.55 : 1.45;
  const text = words.map((w, k) => `<span style="--t:${(start + k * step).toFixed(2)}s">${esc(w)}</span>`).join(" ");
  const signAt = start + words.length * step + 0.2;
  return `<div class="letter-scene ${quick ? "quick" : ""}" style="--sign:${signAt.toFixed(2)}s">
      ${quick ? "" : `<div class="wax-seal" aria-hidden="true"><span>${esc(PROFILE.from[0])}</span></div>`}
      <article class="letter" aria-label="A message from ${esc(PROFILE.from)}">
        <div class="letter-eyebrow">A message from ${esc(PROFILE.from)}</div>
        <p class="letter-text">${text}</p>
        <div class="letter-sign">— ${esc(PROFILE.from)}
          <svg class="letter-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART}"/></svg></div>
      </article>
      <button class="intro-go letter-go">${quick ? "Let's study" : "Start studying"} ${ARROW}</button>
    </div>`;
}

/** press → light blooms from the button → app focuses in behind it */
function launch(el, btn, resolve) {
  if (el.classList.contains("launching")) return;
  const r = btn.getBoundingClientRect();
  el.style.setProperty("--cx", `${r.left + r.width / 2}px`);
  el.style.setProperty("--cy", `${r.top + r.height / 2}px`);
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
}

/** First launch — the "wow" moment. */
function fullIntro(name) {
  if (PROFILE.message) loadLetterFont();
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
        <p class="intro-sub">Your lectures become questions, flashcards &amp; ${esc(PROFILE.casesLabel.toLowerCase())}.<br>${PROFILE.tagline}</p>
        <div class="intro-feats" aria-hidden="true">${PROFILE.chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>
        <button class="intro-go">Let's begin ${ARROW}</button>
      </div>
      <div class="intro-powered">Powered by <b>Manzarlo</b></div>`);
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("play"));
    const go = el.querySelector(".intro-go");
    const markSeen = () => {
      localStorage.setItem(SEEN, "1");
      localStorage.setItem(LAST, today());
      sessionStorage.setItem(MSG_SESSION, "1");
    };

    const toLetter = () => {
      if (el.classList.contains("to-letter")) return;
      markSeen();
      el.classList.add("to-letter");
      setTimeout(() => {
        el.insertAdjacentHTML("beforeend", letterHTML());
        const btn = el.querySelector(".letter-go");
        btn.onclick = () => launch(el, btn, resolve);
        setTimeout(() => btn.focus({ preventScroll: true }), 4000);
      }, 650);
    };
    const done = () => {
      if (PROFILE.message) return toLetter();
      markSeen();
      launch(el, go, resolve);
    };
    go.onclick = done;
    setTimeout(() => go.focus({ preventScroll: true }), 3600);
    el.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== "Escape") return;
      const lb = el.querySelector(".letter-go");
      if (lb) launch(el, lb, resolve);
      else done();
    });
  });
}

/** Every open (once per session) for profiles with a personal message. */
function messageGreeting(name) {
  loadLetterFont();
  return new Promise((resolve) => {
    const el = shell(`
      <div class="msg-hi"><span>${esc(greetingText())},</span> <b class="hi-name">${esc(name)}</b></div>
      ${letterHTML({ quick: true })}
      <div class="intro-powered">Powered by <b>Manzarlo</b></div>`, "is-message");
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("play"));
    sessionStorage.setItem(MSG_SESSION, "1");
    localStorage.setItem(LAST, today());
    const btn = el.querySelector(".letter-go");
    btn.onclick = () => launch(el, btn, resolve);
    el.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === "Escape") && launch(el, btn, resolve));
    setTimeout(() => btn.focus({ preventScroll: true }), 1500);
  });
}

/** Once a day — 2 s heartbeat greeting, tap to skip. */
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

export function runIntro({ force = false, message = false } = {}) {
  const s = settings.get();
  const name = (s.name || PROFILE.name).trim();
  if (message && PROFILE.message) return messageGreeting(name);
  if (reduced() && !force) {
    localStorage.setItem(SEEN, "1");
    if (PROFILE.message && !sessionStorage.getItem(MSG_SESSION)) return messageGreeting(name);
    return Promise.resolve();
  }
  if (force || !localStorage.getItem(SEEN)) return fullIntro(name);
  if (PROFILE.message && !sessionStorage.getItem(MSG_SESSION)) return messageGreeting(name);
  if (s.dailyGreeting !== false && localStorage.getItem(LAST) !== today()) return dailyGreeting(name);
  return Promise.resolve();
}

export const hasMessage = !!PROFILE.message;
