import { db, settings, onChange } from "./db.js";
import { icon, $, esc, toast } from "./ui.js";
import { isDue } from "./fsrs.js";
import { PROFILE } from "./profile.js";
import { isAr, setLang, startI18n } from "./i18n.js";
import { me, signOut, cloudReady } from "./cloud.js";

const ROLE = PROFILE.role || "demo"; // teacher | student | demo

const STUDY_NAV = [
  { group: "Study" },
  { path: "today", label: "Today", icon: "home" },
  { path: "library", label: "Library", icon: "library" },
  { path: "notes", label: "Notes", icon: "file" },
  { group: "Practice" },
  { path: "qbank", label: "Question bank", short: "Qbank", icon: "questions", badge: "q" },
  { path: "cards", label: "Flashcards", short: "Cards", icon: "cards", badge: "due" },
  { path: "cases", label: PROFILE.casesLabel, short: PROFILE.casesShort || "Cases", icon: "case" },
  { path: "match", label: "Match game", icon: "zap" },
];
const NAV =
  ROLE === "teacher"
    ? [
        { group: "Teacher" },
        { path: "t", label: "Dashboard", icon: "home" },
        { path: "t-lessons", label: "Lessons", icon: "library" },
        { path: "t-students", label: "Students", icon: "award" },
        { path: "t-exams", label: "Exams", icon: "target" },
        { path: "t-board", label: "Leaderboard", icon: "flame" },
      ]
    : ROLE === "student"
      ? [...STUDY_NAV, { group: "Class" }, { path: "exams", label: "Exams", icon: "target" }, { path: "board", label: "Leaderboard", icon: "flame" }, { path: "focus", label: "Focus timer", icon: "timer" }]
      : [...STUDY_NAV, { group: "Tools" }, { path: "focus", label: "Focus timer", icon: "timer" }];
const TABS = ROLE === "teacher" ? ["t", "t-lessons", "t-students", "t-exams", "t-board"] : ROLE === "student" ? ["today", "qbank", "cards", "exams", "board"] : ["today", "library", "qbank", "cards", "cases"];
const HOME = ROLE === "teacher" ? "t" : "today";

const tv = (fn) => () => import("./views/teacher.js").then((m) => ({ render: m[fn] }));
const ROUTES = {
  today: () => import("./views/today.js"),
  library: () => import("./views/library.js"),
  subject: () => import("./views/library.js").then((m) => ({ render: m.renderSubject })),
  doc: () => import("./views/doc.js"),
  qbank: () => import("./views/qbank.js"),
  quiz: () => import("./views/qbank.js").then((m) => ({ render: m.renderQuiz })),
  cards: () => import("./views/cards.js"),
  review: () => import("./views/cards.js").then((m) => ({ render: m.renderReview })),
  cases: () => import("./views/cases.js"),
  case: () => import("./views/cases.js").then((m) => ({ render: m.renderCase })),
  focus: () => import("./views/focus.js"),
  notes: () => import("./views/notes.js").then((m) => ({ render: (el, p) => (p[0] ? m.renderDocNotes(el, p) : m.render(el)) })),
  match: () => import("./views/match.js"),
  welcome: () => import("./views/welcome.js"),
  exams: () => import("./views/student.js").then((m) => ({ render: m.exams })),
  exam: () => import("./views/student.js").then((m) => ({ render: m.take })),
  board: () => import("./views/student.js").then((m) => ({ render: m.board })),
  t: tv("home"),
  "t-lessons": tv("lessons"),
  "t-lesson": tv("lesson"),
  "t-students": tv("students"),
  "t-student": tv("student"),
  "t-exams": tv("exams"),
  "t-exam": tv("exam"),
  "t-board": tv("board"),
};
// each role only reaches its own screens
const STUDENT_ONLY = ["exams", "exam", "board"];
function ALLOWED(r) {
  if (r === "welcome") return true;
  const teacherRoute = r === "t" || r.startsWith("t-");
  if (ROLE === "teacher") return teacherRoute;
  if (teacherRoute) return false;
  if (STUDENT_ONLY.includes(r)) return ROLE === "student";
  return true;
}

// Transient state passed between routes (e.g. quiz config)
export const session = {};

export function go(path) {
  location.hash = "#/" + path;
}

function parse() {
  const h = location.hash.replace(/^#\/?/, "") || HOME;
  const [route, ...rest] = h.split("/");
  return { route: ROUTES[route] && ALLOWED(route) ? route : HOME, params: rest.map(decodeURIComponent) };
}

async function badges() {
  const now = Date.now();
  const cards = await db.all("cards");
  const due = cards.filter((c) => isDue(c, now) && c.srs.state !== 0).length;
  const fresh = cards.filter((c) => c.srs.state === 0).length;
  const newCap = settings.get().newCardsPerDay;
  return { due: due + Math.min(fresh, newCap), q: 0 };
}

async function renderNav(active) {
  const b = await badges();
  const activeTop = { subject: "library", doc: "library", quiz: "qbank", review: "cards", case: "cases", exam: "exams", "t-lesson": "t-lessons", "t-student": "t-students", "t-exam": "t-exams" }[active] || active;
  $("#nav").innerHTML = NAV.map((n) =>
    n.group
      ? `<div class="nav-label">${n.group}</div>`
      : `<a class="nav-item" href="#/${n.path}" ${n.path === activeTop ? 'aria-current="page"' : ""}>
          ${icon(n.icon)}<span>${n.label}</span>
          ${n.badge === "due" && b.due ? `<span class="badge teal">${b.due}</span>` : ""}</a>`
  ).join("");
  renderWho();
  $("#tabbar").innerHTML = TABS.map((p) => {
    const n = NAV.find((x) => x.path === p);
    return `<a class="tab" href="#/${p}" ${p === activeTop ? 'aria-current="page"' : ""}>${icon(n.icon, 22)}<span>${n.short || n.label}</span></a>`;
  }).join("");
}

function renderWho() {
  let box = document.querySelector("#who");
  if (!box) {
    box = document.createElement("div");
    box.id = "who";
    box.className = "who";
    $("#nav").after(box);
  }
  const ar = isAr();
  const m = me();
  box.innerHTML =
    ROLE === "demo"
      ? `${cloudReady ? `<a class="btn primary sm block" href="#/welcome">${icon("key", 14)} ${ar ? "دخول مدرس / طالب" : "Teacher / student sign in"}</a>` : ""}
         <button class="btn ghost sm block" data-lang>${ar ? "English" : "عربي"}</button>`
      : `<button class="who-me" data-acct><span class="avatar">${esc((m?.name || "?")[0])}</span><span class="grow"><b>${esc(m?.name || "")}</b><span class="xs faint">${
          ROLE === "teacher" ? esc(m?.subject || (ar ? "مدرس" : "Teacher")) : esc(m?.teacher_name || "")
        }</span></span></button>
         <div class="row" style="gap:6px"><button class="btn ghost sm grow" data-lang>${ar ? "English" : "عربي"}</button><button class="btn ghost sm grow" data-out>${ar ? "خروج" : "Sign out"}</button></div>`;
  box.querySelector("[data-lang]").onclick = () => setLang(ar ? "en" : "ar");
  box.querySelector("[data-out]")?.addEventListener("click", async () => {
    if (!confirm(ar ? "تسجيل خروج من الجهاز ده؟" : "Sign out on this device?")) return;
    await signOut();
    location.hash = "#/welcome";
    location.reload();
  });
  box.querySelector("[data-acct]")?.addEventListener("click", () => ROLE === "teacher" && import("./views/teacher.js").then((m) => m.accountSheet()));
}

let cleanup = null;
let token = 0;
async function router() {
  const { route, params } = parse();
  const my = ++token;
  if (typeof cleanup === "function") {
    try {
      cleanup();
    } catch {}
  }
  cleanup = null;
  renderNav(route);
  const main = $("#main");
  try {
    const mod = await ROUTES[route]();
    if (my !== token) return;
    main.scrollTop = 0;
    main.dataset.fresh = "1"; // page-in animation only on route change, not on re-draws
    setTimeout(() => my === token && delete main.dataset.fresh, 600);
    // each route renders into its own host, so a slow older route can't overwrite a newer one
    const host = document.createElement("div");
    main.replaceChildren(host);
    const c = await mod.render(host, params);
    if (my === token) cleanup = c;
    else if (typeof c === "function") c();
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="page"><div class="callout warn">${icon("alert")}<div><b>Something went wrong.</b><br>${esc(e.message)}</div></div></div>`;
  }
}

export const THEME_BG = {
  rain: "#f6f4f1", ocean: "#021024", "ocean-light": "#eef7ff", scrubs: "#05080b", munich: "#f6f6f8", salad: "#f3ead8" };
export function applyTheme() {
  const legacy = { dark: "ocean", light: "ocean-light" };
  const t = legacy[settings.get().theme] || settings.get().theme || "auto";
  // Auto: Ocean Light by day, Midnight Scrubs by night (follows the iPad's appearance)
  const actual = t === "auto" ? (matchMedia("(prefers-color-scheme: light)").matches ? "ocean-light" : "scrubs") : t;
  document.documentElement.dataset.theme = actual;
  document.querySelector('meta[name="theme-color"]').content = THEME_BG[actual] || "#021024";
}

export const THEME_ANIMS = [
  ["circle", "Ripple", "Circle grows from where you tap"],
  ["fade", "Crossfade", "Soft dissolve"],
  ["wipe", "Curtain", "Diagonal sweep"],
  ["blur", "Dream", "Blur & scale morph"],
  ["flip", "Kickoff", "3D page turn"],
  ["none", "Instant", "No animation"],
];

/** Switch theme with a smooth, choosable animation (View Transitions API; colour-fade fallback). */
export function setTheme(theme, origin, animOverride) {
  if (theme) settings.set({ theme });
  const anim = animOverride || settings.get().themeAnim || "circle";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  if (origin) {
    const r = origin.getBoundingClientRect ? origin.getBoundingClientRect() : { left: origin.x, top: origin.y, width: 0, height: 0 };
    root.style.setProperty("--vt-x", `${r.left + r.width / 2}px`);
    root.style.setProperty("--vt-y", `${r.top + r.height / 2}px`);
  } else {
    root.style.setProperty("--vt-x", "50vw");
    root.style.setProperty("--vt-y", "50vh");
  }
  if (anim === "none" || reduce) return applyTheme();
  if (document.startViewTransition) {
    root.dataset.vt = anim;
    const t = document.startViewTransition(() => applyTheme());
    t.finished.finally(() => delete root.dataset.vt);
    return t.finished;
  }
  // fallback: tween colours
  root.classList.add("theme-tween");
  applyTheme();
  setTimeout(() => root.classList.remove("theme-tween"), 650);
}

window.addEventListener("hashchange", router);
let navTimer;
onChange((store) => {
  if (store === "cards") {
    clearTimeout(navTimer);
    navTimer = setTimeout(() => renderNav(parse().route), 300);
  }
});
matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => setTheme(null, null, "fade"));

// Surgena (display font) — files listed in assets/fonts/fonts.json. Body text stays Sora.
async function loadSurgena() {
  try {
    const res = await fetch("assets/fonts/fonts.json");
    if (!res.ok) return;
    const { family = "Surgena", files = [] } = await res.json();
    const type = { woff2: "woff2", otf: "opentype", ttf: "truetype", woff: "woff" };
    const css = files
      .map((f) => {
        const ext = f.file.split(".").pop().toLowerCase();
        return `@font-face{font-family:"${family}";font-weight:${f.weight || 400};font-style:${f.style || "normal"};font-display:swap;src:url("assets/fonts/${f.file}") format("${type[ext] || ext}")}`;
      })
      .join("");
    const st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
  } catch {}
}

applyTheme();
loadSurgena();
document.documentElement.dataset.school = "";
document.documentElement.dataset.role = ROLE;
document.title = ROLE === "teacher" ? "BigNotes — Teacher" : ROLE === "student" ? "BigNotes" : "BigNotes — Live demo";
{
  const sub = document.querySelector(".brand-sub");
  if (sub) sub.textContent = ROLE === "teacher" ? (isAr() ? "لوحة المدرس" : "Teacher dashboard") : ROLE === "student" ? (isAr() ? "مع " : "with ") + (me()?.teacher_name || "") : "Study OS · demo";
}
const ready = Promise.all([
  import("./wording.js").then((m) => m.startSchoolWording()),
  ROLE === "demo" ? import("./demo.js").then((m) => m.seedDemo()) : null,
  ROLE === "student" ? import("./sync.js").then((m) => m.syncStudent({ force: true }).catch((e) => console.warn("sync", e))) : null,
])
  .catch((e) => console.warn("startup", e))
  .then(startI18n);
ready.then(router);
// students: refresh lessons when coming back to the app
if (ROLE === "student")
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") import("./sync.js").then((m) => m.syncStudent().then((changed) => changed && router()));
  });
if (ROLE !== "teacher") import("./intro.js").then((m) => m.runIntro()).catch(() => {});

// Ask the browser to keep our data (important on iPad Safari)
navigator.storage?.persist?.().catch(() => {});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
