import { createClient } from "@supabase/supabase-js";
import { demoRequired } from "./demo";
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
export const demo =
  process.env.ASALVEST_SERVER_READY !== "yes" || demoRequired(url, key);
export const db = demo ? null : createClient(url, key);
