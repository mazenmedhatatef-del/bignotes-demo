# تشغيل السيرفر (Supabase) — مرة واحدة بس

## 1. المشروع
1. ادخل https://supabase.com واعمل حساب، وبعدين **New project** (اسمه `bignotes`، المنطقة Frankfurt).
2. من **Project Settings → API** خد:
   - **Project URL**
   - **anon public key**
   وحطهم في `js/cloud-config.js` (أو ابعتهم لـ Claude). **متحطش ولا تبعت الـ service_role key أبدًا.**

## 2. الجداول والصلاحيات
**SQL Editor → New query**، الصق كل اللي في `supabase/schema.sql` ودوس **Run**.

## 3. دخول الطلبة بالكود
**Authentication → Sign In / Providers**:
- شغّل **Allow anonymous sign-ins** (الطالب بيدخل بالكود من غير إيميل).
- في **Email**: اقفل **Confirm email** لو عايز المدرس يدخل على طول من غير إيميل تأكيد.

## 4. الذكاء الاصطناعي على السيرفر
1. **Edge Functions → Deploy a new function → Via editor**، اسمها `ai`، والصق كل اللي في `supabase/functions/ai/index.ts`، ودوس **Deploy**.
2. **Edge Functions → Secrets**: ضيف `GEMINI_API_KEY` = مفتاح Gemini **مدفوع** (من Google AI Studio بعد ما تفعّل الـ billing). المفتاح ده عمره ما بيوصل لجهاز أي حد.

## 5. حدود الاستخدام
في `supabase/functions/ai/index.ts`:
`DAILY = { teacher: 400, student: 40 }` — عدد طلبات الذكاء الاصطناعي لكل شخص في اليوم.
