// Everything that talks to Supabase: sign-in, the teacher's data, students' progress.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./cloud-config.js";
import { key, ME_KEY } from "./profile.js";

export const cloudReady = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
const ME = ME_KEY; // cached { role, ... } so the app opens offline (shared by demo and app storage)

let sb;
export async function supa() {
  if (!cloudReady) throw new Error("The server isn't connected yet.");
  if (sb) return sb;
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm");
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: key("auth") } });
  return sb;
}

const must = ({ data, error }) => {
  if (error) throw new Error(friendly(error.message));
  return data;
};
function friendly(m = "") {
  if (/Invalid login/i.test(m)) return "Wrong email or password.";
  if (/already registered/i.test(m)) return "This email already has an account. Sign in instead.";
  if (/wrong code/i.test(m)) return "This code isn't right. Check it with your teacher.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "No internet connection.";
  return m;
}

// ───────── who am I ─────────
export function me() {
  try {
    return JSON.parse(localStorage.getItem(ME) || "null");
  } catch {
    return null;
  }
}
function setMe(v) {
  if (v) localStorage.setItem(ME, JSON.stringify(v));
  else localStorage.removeItem(ME);
}
export const role = () => me()?.role || null;

export async function accessToken() {
  const s = await (await supa()).auth.getSession();
  return s.data.session?.access_token || null;
}

// ───────── teacher accounts ─────────
export async function teacherSignUp({ name, subject, phone, email, password }) {
  const c = await supa();
  const { session, user } = must(await c.auth.signUp({ email, password, options: { data: { name } } }));
  if (!session) return { confirm: true }; // project requires email confirmation
  must(await c.from("teachers").insert({ id: user.id, name, subject, phone }));
  setMe({ role: "teacher", id: user.id, name, subject, phone, email });
  return { ok: true };
}

export async function teacherSignIn({ email, password }) {
  const c = await supa();
  const { user } = must(await c.auth.signInWithPassword({ email, password }));
  let t = must(await c.from("teachers").select("*").eq("id", user.id).maybeSingle());
  if (!t) {
    // first sign-in after confirming the email
    const name = user.user_metadata?.name || email.split("@")[0];
    t = must(await c.from("teachers").insert({ id: user.id, name }).select().single());
  }
  setMe({ role: "teacher", id: t.id, name: t.name, subject: t.subject, phone: t.phone, brand_color: t.brand_color, email });
  return t;
}

export async function updateTeacher(patch) {
  const c = await supa();
  const t = must(await c.from("teachers").update(patch).eq("id", me().id).select().single());
  setMe({ ...me(), ...t });
  return t;
}

// ───────── students join with a code ─────────
export async function redeem(code) {
  const c = await supa();
  const s = await c.auth.getSession();
  if (!s.data.session) must(await c.auth.signInAnonymously());
  const r = must(await c.rpc("redeem_code", { p_code: code }));
  setMe({ role: "student", ...r });
  return r;
}

export async function signOut() {
  try {
    await (await supa()).auth.signOut();
  } catch {}
  setMe(null);
}

// ───────── teacher data ─────────
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const s = [...r].map((b) => CODE_ABC[b % CODE_ABC.length]).join("");
  return s.slice(0, 4) + "-" + s.slice(4);
}

export const T = {
  async classes() {
    return must(await (await supa()).from("classes").select("*").order("created_at"));
  },
  async addClass(name) {
    return must(await (await supa()).from("classes").insert({ name, teacher_id: me().id }).select().single());
  },
  async renameClass(id, name) {
    return must(await (await supa()).from("classes").update({ name }).eq("id", id));
  },
  async deleteClass(id) {
    return must(await (await supa()).from("classes").delete().eq("id", id));
  },
  async students() {
    return must(await (await supa()).from("students").select("*").order("name"));
  },
  async addStudents(rows) {
    const c = await supa();
    const withCodes = rows.map((r) => ({ ...r, teacher_id: me().id, code: newCode() }));
    return must(await c.from("students").insert(withCodes).select());
  },
  async updateStudent(id, patch) {
    return must(await (await supa()).from("students").update(patch).eq("id", id));
  },
  async deleteStudent(id) {
    return must(await (await supa()).from("students").delete().eq("id", id));
  },
  async lessons() {
    return must(await (await supa()).from("lessons").select("*").order("created_at", { ascending: false }));
  },
  async lesson(id) {
    return must(await (await supa()).from("lessons").select("*").eq("id", id).single());
  },
  async addLesson(row) {
    return must(await (await supa()).from("lessons").insert({ ...row, teacher_id: me().id }).select().single());
  },
  async updateLesson(id, patch) {
    return must(await (await supa()).from("lessons").update(patch).eq("id", id));
  },
  async deleteLesson(id) {
    return must(await (await supa()).from("lessons").delete().eq("id", id));
  },
  async items(lessonId) {
    return must(await (await supa()).from("items").select("*").eq("lesson_id", lessonId).order("created_at"));
  },
  async itemsByIds(ids) {
    if (!ids.length) return [];
    return must(await (await supa()).from("items").select("*").in("id", ids));
  },
  async allItems() {
    return must(await (await supa()).from("items").select("id,lesson_id,kind,data,approved"));
  },
  async addItems(lessonId, list) {
    const rows = list.map(({ kind, data }) => ({ lesson_id: lessonId, teacher_id: me().id, kind, data, approved: false }));
    return rows.length ? must(await (await supa()).from("items").insert(rows).select()) : [];
  },
  async updateItem(id, patch) {
    return must(await (await supa()).from("items").update(patch).eq("id", id));
  },
  async approveAll(lessonId, approved = true) {
    return must(await (await supa()).from("items").update({ approved }).eq("lesson_id", lessonId));
  },
  async deleteItem(id) {
    return must(await (await supa()).from("items").delete().eq("id", id));
  },
  async attempts(sinceDays = 30) {
    const since = new Date(Date.now() - sinceDays * 864e5).toISOString();
    return must(await (await supa()).from("attempts").select("student_id,lesson_id,item_id,kind,correct,seconds,created_at").gte("created_at", since).limit(20000));
  },
  async exams() {
    return must(await (await supa()).from("exams").select("*").order("created_at", { ascending: false }));
  },
  async addExam(row) {
    return must(await (await supa()).from("exams").insert({ ...row, teacher_id: me().id }).select().single());
  },
  async updateExam(id, patch) {
    return must(await (await supa()).from("exams").update(patch).eq("id", id));
  },
  async deleteExam(id) {
    return must(await (await supa()).from("exams").delete().eq("id", id));
  },
  async results() {
    return must(await (await supa()).from("exam_results").select("*"));
  },
  async leaderboard(classId = null) {
    return must(await (await supa()).rpc("leaderboard", { p_class: classId }));
  },
};

// ───────── student side ─────────
export const S = {
  async touch() {
    try {
      await (await supa()).rpc("touch_student");
    } catch {}
  },
  async lessons() {
    return must(await (await supa()).from("lessons").select("*").eq("published", true).order("created_at"));
  },
  async items() {
    return must(await (await supa()).from("items").select("id,lesson_id,kind,data").eq("approved", true));
  },
  async exams() {
    return must(await (await supa()).from("exams").select("*").eq("published", true).order("created_at", { ascending: false }));
  },
  async myResults() {
    return must(await (await supa()).from("exam_results").select("*"));
  },
  async submitExam(row) {
    const m = me();
    return must(await (await supa()).from("exam_results").insert({ ...row, student_id: m.student_id, teacher_id: m.teacher_id }));
  },
  async leaderboard() {
    return must(await (await supa()).rpc("leaderboard", { p_class: null }));
  },
};

// Attempts are queued locally and sent in batches, so answering works offline.
const QUEUE = key("outbox");
export function recordAttempt(a) {
  const m = me();
  if (m?.role !== "student" || !a.item_id) return;
  const q = JSON.parse(localStorage.getItem(QUEUE) || "[]");
  q.push({ ...a, student_id: m.student_id, teacher_id: m.teacher_id, created_at: new Date().toISOString() });
  localStorage.setItem(QUEUE, JSON.stringify(q.slice(-2000)));
  clearTimeout(recordAttempt.t);
  recordAttempt.t = setTimeout(flushAttempts, 4000);
}
export async function flushAttempts() {
  const q = JSON.parse(localStorage.getItem(QUEUE) || "[]");
  if (!q.length || !cloudReady || !navigator.onLine) return;
  try {
    const { error } = await (await supa()).from("attempts").insert(q);
    if (!error) localStorage.setItem(QUEUE, JSON.stringify(JSON.parse(localStorage.getItem(QUEUE) || "[]").slice(q.length)));
  } catch {}
}
addEventListener("online", flushAttempts);
