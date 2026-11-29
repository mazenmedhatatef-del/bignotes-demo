// Supabase Edge Function "ai": the only place the Gemini key lives.
// Teachers generate lessons; students only use the small tutor features, with a lower daily cap.
// Secret to set in Supabase → Edge Functions → Secrets:  GEMINI_API_KEY
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODELS = /^gemini-[a-z0-9.-]+$/;
const DAILY = { teacher: 400, student: 40 };
const MAX_STUDENT_BYTES = 60_000; // students: tutor/explain only, no whole-PDF generation

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: { message: "POST only" } }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("Authorization") || "";
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return json({ error: { message: "Please sign in again." } }, 401);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const [{ data: t }, { data: s }] = await Promise.all([
    admin.from("teachers").select("id").eq("id", user.id).maybeSingle(),
    admin.from("students").select("id").eq("user_id", user.id).maybeSingle(),
  ]);
  const role = t ? "teacher" : s ? "student" : null;
  if (!role) return json({ error: { message: "This account isn't linked to a teacher." } }, 403);

  const raw = await req.text();
  if (role === "student" && raw.length > MAX_STUDENT_BYTES) return json({ error: { message: "Too long." } }, 413);
  let payload: { model?: string; body?: unknown };
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: { message: "Bad request" } }, 400);
  }
  const model = String(payload.model || "");
  if (!MODELS.test(model) || !payload.body) return json({ error: { message: "Bad request" } }, 400);

  // daily cap per person
  const today = new Date().toISOString().slice(0, 10);
  const { data: u } = await admin.from("ai_usage").select("calls").eq("user_id", user.id).eq("day", today).maybeSingle();
  if ((u?.calls ?? 0) >= DAILY[role]) {
    return json({ error: { message: role === "teacher" ? "Daily AI limit reached. It resets tomorrow." : "You've used today's AI help. Back tomorrow!" } }, 429);
  }
  await admin.from("ai_usage").upsert({ user_id: user.id, day: today, calls: (u?.calls ?? 0) + 1 });

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": Deno.env.get("GEMINI_API_KEY")! },
    body: JSON.stringify(payload.body),
  });
  // pass Google's answer (and its error details) straight back, so the app's model fallback keeps working
  return new Response(await r.text(), { status: r.status, headers: { ...CORS, "Content-Type": "application/json" } });
});
