import { createClient } from '@supabase/supabase-js';
// يصحّح الرابط تلقائياً: يزيل المسافات وأي مسار زائد مثل /rest/v1 أو / في الآخر
const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
let url = raw; try { url = new URL(raw).origin; } catch {}
const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON || '').trim();
export const supabase = createClient(url, key);
