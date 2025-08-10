// hooks/useCountries.ts
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type DbCountry = {
  id: number;
  name_en: string;
  name_local?: string;
  iso2: string;       // TR
  dial_code: string;  // +90
  flag_emoji?: string;
  priority?: number | null;
};

export function useCountries(q: string, enabled: boolean) {
  const [data, setData] = useState<DbCountry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dq, setDq] = useState(q); // debounce

  useEffect(() => { const t = setTimeout(() => setDq(q), 200); return () => clearTimeout(t); }, [q]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      setLoading(true); setError(null);
      const base = supabase
        .from("countries")
        .select("id,name_en,name_local,iso2,dial_code,flag_emoji,priority")
        .order("priority", { ascending: true, nullsFirst: true })
        .order("name_en");

      const qtrim = dq.trim();
      const res = qtrim
        ? await base.or([
            `name_en.ilike.%${qtrim}%`,
            `name_local.ilike.%${qtrim}%`,
            `iso2.ilike.%${qtrim}%`,
            `dial_code.ilike.%${qtrim.replace("+","")}%`,
            `dial_code.ilike.%+${qtrim.replace("+","")}%`,
          ].join(","))
        : await base;

      if (!alive) return;
      if (res.error) setError(res.error.message);
      else setData(res.data ?? []);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [dq, enabled]);

  return { data, loading, error };
}
