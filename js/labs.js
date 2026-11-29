// Normal lab values (conventional units), USMLE-style reference sheet.
import { modal, esc } from "./ui.js";
import { isPhysio, isSchool } from "./profile.js";

// Physiotherapy quick reference (AAOS normal ROM, Oxford MMT, reflexes, Borg).
export const PHYSIO_REFS = [
  ["Upper limb ROM (degrees)", [
    ["Shoulder flexion", "0–180"], ["Shoulder extension", "0–60"], ["Shoulder abduction", "0–180"],
    ["Shoulder internal rotation", "0–70"], ["Shoulder external rotation", "0–90"], ["Elbow flexion", "0–150"],
    ["Forearm pronation", "0–80"], ["Forearm supination", "0–80"], ["Wrist flexion", "0–80"],
    ["Wrist extension", "0–70"], ["Radial deviation", "0–20"], ["Ulnar deviation", "0–30"],
  ]],
  ["Lower limb ROM (degrees)", [
    ["Hip flexion", "0–120"], ["Hip extension", "0–30"], ["Hip abduction", "0–45"], ["Hip adduction", "0–30"],
    ["Hip internal rotation", "0–45"], ["Hip external rotation", "0–45"], ["Knee flexion", "0–135"],
    ["Ankle dorsiflexion", "0–20"], ["Ankle plantarflexion", "0–50"], ["Inversion", "0–35"], ["Eversion", "0–15"],
  ]],
  ["Spine ROM (degrees)", [
    ["Cervical flexion", "0–45"], ["Cervical extension", "0–45"], ["Cervical lateral flexion", "0–45"], ["Cervical rotation", "0–60"],
    ["Thoracolumbar flexion", "0–80"], ["Thoracolumbar extension", "0–25"], ["Thoracolumbar lateral flexion", "0–35"], ["Thoracolumbar rotation", "0–45"],
  ]],
  ["Manual muscle testing (Oxford scale)", [
    ["0", "No contraction"], ["1", "Flicker / trace of contraction"], ["2", "Full ROM with gravity eliminated"],
    ["3", "Full ROM against gravity"], ["4", "Full ROM against gravity + some resistance"], ["5", "Normal strength"],
  ]],
  ["Deep tendon reflex grading", [
    ["0", "Absent"], ["1+", "Diminished"], ["2+", "Normal"], ["3+", "Brisk"], ["4+", "Very brisk, with clonus"],
  ]],
  ["Borg rating of perceived exertion", [
    ["6–20 scale", "6 = no exertion · 13 = somewhat hard · 20 = maximal"], ["CR-10 scale", "0 = nothing · 5 = hard · 10 = maximal"],
  ]],
  ["Vital signs (adult, at rest)", [
    ["Heart rate", "60–100 bpm"], ["Respiratory rate", "12–20 /min"], ["Blood pressure", "< 120/80 mmHg"], ["SpO₂", "95–100%"],
  ]],
];
export const refLabel = isSchool ? "Formulas" : isPhysio ? "Norms" : "Labs";

// Secondary-school quick sheet: constants and the laws students use most.
export const SCHOOL_REFS = [
  ["Physical constants", [
    ["Acceleration due to gravity g", "≈ 9.8 m/s² (often 10)"], ["Speed of light c", "3 × 10⁸ m/s"], ["Electron charge e", "1.6 × 10⁻¹⁹ C"],
    ["Planck's constant h", "6.625 × 10⁻³⁴ J·s"], ["Avogadro's number", "6.02 × 10²³ /mol"], ["Universal gas constant R", "8.31 J/(mol·K)"],
    ["Electron mass", "9.1 × 10⁻³¹ kg"], ["Absolute zero", "0 K = −273 °C"],
  ]],
  ["Electricity", [
    ["Current", "I = Q / t"], ["Ohm's law", "V = I R"], ["Resistivity", "R = ρ L / A"], ["Conductivity", "σ = 1 / ρ"],
    ["Series", "R = R₁ + R₂ + …"], ["Parallel", "1/R = 1/R₁ + 1/R₂ + …"], ["Closed circuit", "I = V_B / (R + r)"], ["Power", "P = V I = I²R = V²/R"],
  ]],
  ["Mechanics & waves", [
    ["Speed of a wave", "v = λ f"], ["Frequency", "f = 1 / T"], ["Density", "ρ = m / V"], ["Pressure", "P = F / A"],
    ["Liquid pressure", "P = ρ g h"], ["Kinetic energy", "KE = ½ m v²"],
  ]],
  ["Chemistry", [
    ["Number of moles", "n = mass / molar mass"], ["Molarity", "M = moles / volume (L)"], ["Gas at STP", "1 mol = 22.4 L"],
    ["pH", "pH = −log[H⁺]"], ["Neutral water (25 °C)", "pH = 7"], ["Kw (25 °C)", "1 × 10⁻¹⁴"],
  ]],
];

export const LABS = [
  ["Serum electrolytes & renal", [
    ["Sodium (Na⁺)", "136–145 mEq/L"], ["Potassium (K⁺)", "3.5–5.0 mEq/L"], ["Chloride (Cl⁻)", "95–105 mEq/L"],
    ["Bicarbonate (HCO₃⁻)", "22–28 mEq/L"], ["BUN", "7–18 mg/dL"], ["Creatinine", "0.6–1.2 mg/dL"],
    ["Calcium (total)", "8.4–10.2 mg/dL"], ["Magnesium", "1.5–2.0 mEq/L"], ["Phosphorus", "3.0–4.5 mg/dL"],
    ["Uric acid", "3.0–8.2 mg/dL"], ["Osmolality", "275–295 mOsm/kg H₂O"], ["Glucose (fasting)", "70–100 mg/dL"],
  ]],
  ["Liver & proteins", [
    ["ALT", "10–40 U/L"], ["AST", "12–38 U/L"], ["Alkaline phosphatase", "25–100 U/L"],
    ["Bilirubin, total", "0.1–1.0 mg/dL"], ["Bilirubin, direct", "0.0–0.3 mg/dL"], ["Albumin", "3.5–5.5 g/dL"],
    ["Total protein", "6.0–7.8 g/dL"], ["Amylase", "25–125 U/L"],
  ]],
  ["Hematology", [
    ["Hemoglobin", "♂ 13.5–17.5 · ♀ 12.0–16.0 g/dL"], ["Hematocrit", "♂ 41–53% · ♀ 36–46%"],
    ["WBC", "4,500–11,000 /mm³"], ["Platelets", "150,000–400,000 /mm³"], ["MCV", "80–100 fL"],
    ["Reticulocytes", "0.5–1.5%"], ["ESR", "♂ 0–15 · ♀ 0–20 mm/h"],
  ]],
  ["Coagulation", [["PT", "11–15 s"], ["aPTT", "25–40 s"], ["INR", "≈ 1.0"], ["Bleeding time", "2–7 min"]]],
  ["Arterial blood gas", [["pH", "7.35–7.45"], ["PaCO₂", "35–45 mmHg"], ["PaO₂", "75–105 mmHg"], ["HCO₃⁻", "22–28 mEq/L"]]],
  ["Lipids & endocrine", [
    ["Total cholesterol", "< 200 mg/dL"], ["LDL", "< 130 mg/dL (optimal < 100)"], ["HDL", "40–60 mg/dL"],
    ["Triglycerides", "< 150 mg/dL"], ["HbA1c", "< 5.7%"], ["TSH", "0.4–4.0 μU/mL"], ["Free T4", "0.9–1.7 ng/dL"],
  ]],
  ["CSF & urine", [
    ["CSF pressure", "70–180 mm H₂O"], ["CSF protein", "< 40 mg/dL"], ["CSF glucose", "40–70 mg/dL"], ["CSF cells", "0–5 /mm³"],
    ["Urine specific gravity", "1.002–1.030"], ["Urine osmolality", "50–1200 mOsm/kg H₂O"],
  ]],
];

export function openLabs() {
  const DATA = isSchool ? SCHOOL_REFS : isPhysio ? PHYSIO_REFS : LABS;
  const body = `<input class="input" id="labq" placeholder="${isSchool ? "Search (e.g. Ohm, moles, pH)" : isPhysio ? "Search (e.g. hip flexion, MMT, reflex)" : "Search (e.g. potassium, ALT, pH)"}" style="margin-bottom:16px">
    <div id="labs">${DATA.map(
      ([sec, rows]) => `<section data-sec style="margin-bottom:18px"><div class="eyebrow" style="margin-bottom:8px">${esc(sec)}</div>
      <table class="table">${rows.map(([n, v]) => `<tr data-row="${esc((n + " " + sec).toLowerCase())}"><td>${esc(n)}</td><td class="tabular" style="text-align:right;font-weight:600">${esc(v)}</td></tr>`).join("")}</table></section>`
    ).join("")}</div>
    <p class="xs faint">${isSchool ? "Values as commonly used in Egyptian secondary-school books. Use the values your teacher gives in the exam." : isPhysio ? "Normal values (AAOS) vary slightly between textbooks. In exams, use the values your faculty teaches." : "Reference ranges vary slightly between labs. In exams, use the sheet your faculty provides."}</p>`;
  modal({
    title: isSchool ? "Formulas & constants" : isPhysio ? "Physio norms" : "Lab values",
    body,
    wide: true,
    onMount(root) {
      const q = root.querySelector("#labq");
      q.oninput = () => {
        const t = q.value.trim().toLowerCase();
        root.querySelectorAll("[data-row]").forEach((r) => (r.hidden = t && !r.dataset.row.includes(t)));
        root.querySelectorAll("[data-sec]").forEach((s) => (s.hidden = ![...s.querySelectorAll("[data-row]")].some((r) => !r.hidden)));
      };
    },
  });
}
