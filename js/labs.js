// Normal lab values (conventional units), USMLE-style reference sheet.
import { modal, esc } from "./ui.js";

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
  const body = `<input class="input" id="labq" placeholder="Search (e.g. potassium, ALT, pH)" style="margin-bottom:16px">
    <div id="labs">${LABS.map(
      ([sec, rows]) => `<section data-sec style="margin-bottom:18px"><div class="eyebrow" style="margin-bottom:8px">${esc(sec)}</div>
      <table class="table">${rows.map(([n, v]) => `<tr data-row="${esc((n + " " + sec).toLowerCase())}"><td>${esc(n)}</td><td class="tabular" style="text-align:right;font-weight:600">${esc(v)}</td></tr>`).join("")}</table></section>`
    ).join("")}</div>
    <p class="xs faint">Reference ranges vary slightly between labs. In exams, use the sheet your faculty provides.</p>`;
  modal({
    title: "Lab values",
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
