// Who this copy of BigNotes is for. Same code, different person:
//   …/hazim-bignotes/  → Hazim (medicine)      …/lara/  → Lara (physiotherapy)
// Each profile gets its own storage namespace, so data never mixes.

const PROFILES = {
  hazim: {
    id: "hazim",
    ns: "bignotes", // original keys — keeps Hazim's existing data
    name: "Hazim",
    field: "medicine",
    german: true,
    student: "second-year medical student",
    tagline: "Second year, <b>sorted</b>.",
    casesLabel: "Clinical cases",
    chips: ["PDF → MCQs", "FSRS cards", "AI tutor", "Clinical cases"],
    footer: 'made for Hazim · <span style="color:var(--primary);font-weight:700">Mia san mia</span>',
    reference: "labs",
  },
  lara: {
    id: "lara",
    ns: "bignotes-lara",
    name: "Lara",
    field: "physio",
    german: false,
    student: "second-year physiotherapy (physical therapy) student",
    tagline: "Future physio, <b>in progress</b>.",
    casesLabel: "Patient cases",
    chips: ["PDF → MCQs", "FSRS cards", "AI tutor", "Patient cases"],
    footer: 'made for Lara · with love from <b style="color:var(--primary)">Ahmed</b>',
    reference: "physio",
    from: "Ahmed",
    theme: "rain",
    pet: {
      name: "Rain",
      photo: "assets/rain.jpg",
      lines: [
        "Rain believes in you.",
        "Rain says: one more card?",
        "Purr-fect progress, Lara.",
        "Rain is guarding your streak.",
        "Slow blink. That's Rain for “I love you”.",
        "Nap after this chapter? Rain insists.",
        "Rain read your notes. 10/10, would sit on them.",
      ],
    },
    message:
      "You are going to be a great physiotherapist and every time u open this website remember that I am always proud of you and will always be there for u, love u",
    lines: [
      "Small daily reps beat one heavy set. Same goes for revision.",
      "Assess, plan, treat, re-assess. Your study plan works the same way.",
      "Progressive overload works on memory too.",
      "Know the muscle: origin, insertion, action, nerve.",
      "Strong foundations, strong recovery. One lecture today.",
      "Every patient you'll help starts with today's page.",
      "Consistency is the best exercise prescription.",
    ],
  },
};

function detect() {
  try {
    const q = new URLSearchParams(location.search).get("for");
    if (q && PROFILES[q]) return PROFILES[q];
    const segs = location.pathname.toLowerCase().split("/").filter(Boolean);
    for (const s of segs) if (PROFILES[s]) return PROFILES[s];
  } catch {}
  return PROFILES.hazim;
}

export const PROFILE = detect();
/** Namespaced storage key, e.g. key("settings") → "bignotes.settings" / "bignotes-lara.settings" */
export const key = (k) => `${PROFILE.ns}.${k}`;
export const isPhysio = PROFILE.field === "physio";
