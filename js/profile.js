// BigNotes for teachers & centers (product build). One school profile; see detect() below.
const PROFILES = {
  demo: {
    id: "demo",
    ns: "bignotes-demo",
    name: (localStorage.getItem("bignotes-app.lang") || "ar") === "ar" ? "يا بطل" : "Champion",
    field: "school",
    german: false,
    demo: true,
    student: "Egyptian secondary-school (Thanaweya Amma) student",
    tagline: "Every lesson, <b>exam-ready</b>.",
    casesLabel: "Step-by-step problems",
    casesShort: "Problems",
    chips: ["PDF → MCQs", "Smart flashcards", "AI tutor", "Arabic & English"],
    footer: "Live demo",
    reference: "school",
    // Fill in to show a "Get this for your center" button (international format, digits only, e.g. "201001234567")
    contact: { whatsapp: "201118237952" },
    lines: [
      "Ten questions a day beat a hundred the night before.",
      "Read it, test it, review it. That's the whole secret.",
      "Every mistake today is a mark saved in the exam.",
      "Short sessions, every day. That's how top scorers do it.",
      "Your teacher explains it once. The app keeps it fresh.",
      "One lesson today. Tomorrow you'll thank yourself.",
      "Bubble sheet ready? Practise like it's the real exam.",
    ],
  },
};
// the demo lives at …/bignotes-demo/
PROFILES["bignotes-demo"] = PROFILES.demo;

// The product build: one school profile. With an account (teacher or student) the app uses its
// own storage ("bignotes-app"); without one it's the public demo with sample lessons ("bignotes-demo").
export const ME_KEY = "bignotes-app.me";
const AUTHOR_KEY = "bignotes-app.author";
const PACK_KEY = "bignotes-app.pack";
function detect() {
  const p = PROFILES.demo;
  let me = null;
  try {
    me = JSON.parse(localStorage.getItem(ME_KEY) || "null");
  } catch {}
  if (me?.role) {
    p.demo = false;
    p.ns = "bignotes-app";
    p.role = me.role;
    p.name = me.role === "student" ? me.name : me.name || "Teacher";
    p.footer = me.role === "student" ? `with <b style="color:var(--primary)">${String(me.teacher_name || "").replace(/[<>&"]/g, "")}</b>` : "Teacher";
    return p;
  }
  // No account. Three ways in, no server needed:
  //   ?lesson=<slug>  a teacher's lesson published as a file (lessons/<slug>.json), opened by a link
  //   ?author=1       preparing lessons on this computer (upload, generate, review, export the link file)
  //   otherwise       the public demo with two sample lessons
  try {
    const q = new URLSearchParams(location.search);
    if (q.get("author") === "0") localStorage.removeItem(AUTHOR_KEY);
    if (q.get("author") === "1") localStorage.setItem(AUTHOR_KEY, "1");
    const slug = (q.get("lesson") || "").toLowerCase();
    if (/^[a-z0-9-]{2,60}$/.test(slug)) localStorage.setItem(PACK_KEY, slug);
    else if (q.has("center") || q.has("demo")) localStorage.removeItem(PACK_KEY);
    if (localStorage.getItem(AUTHOR_KEY) && !q.has("lesson")) {
      p.demo = false;
      p.role = "author";
      p.ns = "bignotes-author";
      p.footer = "Author";
      return p;
    }
    const pack = localStorage.getItem(PACK_KEY);
    if (pack) {
      p.demo = false;
      p.role = "pack";
      p.pack = pack;
      p.ns = "bignotes-pack-" + pack;
      p.footer = "";
    }
  } catch {}
  return p;
}
export const PROFILE = detect();
export const isTeacher = PROFILE.role === "teacher";
export const isStudent = PROFILE.role === "student";
/** Namespaced storage key, e.g. key("settings") → "bignotes.settings" / "bignotes-lara.settings" */
export const key = (k) => `${PROFILE.ns}.${k}`;
export const isPhysio = PROFILE.field === "physio";
export const isSchool = PROFILE.field === "school";

// Demo: the center's name comes from the link (?center=El-Nour) and is remembered on this device.
function readCenter() {
  if (!PROFILE.demo) return "";
  try {
    const q = new URLSearchParams(location.search).get("center");
    const clean = (q || "").replace(/[<>"'&`]/g, "").replace(/[-_+]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    if (clean) localStorage.setItem(key("center"), clean);
    return localStorage.getItem(key("center")) || "";
  } catch {
    return "";
  }
}
export const CENTER = readCenter();
if (PROFILE.demo) PROFILE.footer = CENTER ? `Live demo for <b style="color:var(--primary)">${CENTER}</b>` : "Live demo";
