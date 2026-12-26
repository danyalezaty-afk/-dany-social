const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function cellText(value: string): string {
  return value
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function numberFromCell(value: string): number {
  return Number(value.replace(/,/g, "").replace(/[^0-9.\-]/g, ""));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    let publicKey = Deno.env.get("SUPABASE_ANON_KEY");
    const publicKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    if (publicKeysRaw) {
      try {
        const parsed = JSON.parse(publicKeysRaw);
        publicKey = typeof parsed === "string" ? parsed : (parsed.default ?? Object.values(parsed)[0] as string);
      } catch { /* use legacy anon key */ }
    }
    let secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (secretKeysRaw) {
      try {
        const parsed = JSON.parse(secretKeysRaw);
        secretKey = typeof parsed === "string" ? parsed : (parsed.default ?? Object.values(parsed)[0] as string);
      } catch { /* use legacy service role key */ }
    }
    if (!supabaseUrl || !publicKey || !secretKey) {
      console.error("Supabase function environment is incomplete");
      return reply({ error: "Server configuration is incomplete" }, 503);
    }

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: publicKey, Authorization: authorization },
    });
    if (!authResponse.ok) return reply({ error: "Invalid or expired session" }, 401);

    const adminHeaders = { apikey: secretKey, "Content-Type": "application/json" };
    const latestUrl = new URL(`${supabaseUrl}/rest/v1/exchange_rates`);
    latestUrl.searchParams.set("select", "updated_at");
    latestUrl.searchParams.set("order", "updated_at.desc");
    latestUrl.searchParams.set("limit", "1");
    const latestResponse = await fetch(latestUrl, { headers: adminHeaders });
    if (!latestResponse.ok) {
      console.error("Could not inspect latest stored rates", await latestResponse.text());
      return reply({ error: "Could not inspect stored rates" }, 502);
    }
    const latestRows = await latestResponse.json();
    const latestTime = Array.isArray(latestRows) && latestRows[0]?.updated_at
      ? Date.parse(latestRows[0].updated_at)
      : 0;
    if (latestTime && Date.now() - latestTime < 18 * 60 * 60 * 1000) {
      return reply({ ok: true, skipped: true, message: "Stored Sarai Shahzada rates are still recent" });
    }

    const sourceResponse = await fetch(
      "https://www.oxusaf.org/public-services/exchange-rates",
      { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "DanySocial/1.0 exchange-rate reader" } },
    );
    if (!sourceResponse.ok) {
      console.error("OXUS/Sarafi.af page returned", sourceResponse.status);
      return reply({ error: "Sarafi.af source is temporarily unavailable" }, 502);
    }
    const html = await sourceResponse.text();
    const tableMatches = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)];
    if (tableMatches.length < 2) {
      console.error("Could not locate Sarai Shahzada rate table");
      return reply({ error: "Could not read the Sarai Shahzada table" }, 502);
    }

    // OXUS page order: Da Afghanistan Bank, Sarai Shahzada, Khorasan Market.
    const tableHtml = tableMatches[1][1];
    const parsedRates: Record<string, number> = {};
    for (const rowMatch of tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...rowMatch[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
        .map((cell) => cellText(cell[1]));
      if (cells.length < 3) continue;
      const currencyMatch = cells[0].match(/\b(USD|EUR|PKR|IRR)\b/i);
      if (!currencyMatch) continue;
      const code = currencyMatch[1].toUpperCase();
      const buy = numberFromCell(cells[1]);
      const sell = numberFromCell(cells[2]);
      if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) continue;
      const divisor = /per\s*1,?000/i.test(cells[0]) ? 1000 : 1;
      parsedRates[code] = ((buy + sell) / 2) / divisor;
    }

    const required = ["USD", "EUR", "PKR", "IRR"];
    if (!required.every((code) => Number.isFinite(parsedRates[code]) && parsedRates[code] > 0)) {
      console.error("Sarai Shahzada page did not contain all four valid rates", Object.keys(parsedRates));
      return reply({ error: "Sarafi.af did not provide all four required rates" }, 502);
    }

    const source = "Sarafi.af · Sarai Shahzada · buy/sell midpoint";
    const now = new Date().toISOString();
    const rows = required.map((code) => ({
      base_currency: code,
      quote_currency: "AFN",
      rate: parsedRates[code],
      source,
      updated_at: now,
    }));

    const upsertUrl = new URL(`${supabaseUrl}/rest/v1/exchange_rates`);
    upsertUrl.searchParams.set("on_conflict", "base_currency,quote_currency");
    const saveResponse = await fetch(upsertUrl, {
      method: "POST",
      headers: { ...adminHeaders, Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify(rows),
    });
    if (!saveResponse.ok) {
      console.error("Could not save Sarai Shahzada rates", await saveResponse.text());
      return reply({ error: "Could not save refreshed rates" }, 502);
    }
    const saved = await saveResponse.json();
    if (!Array.isArray(saved) || saved.length !== 4) {
      return reply({ error: "The database did not confirm all four rates" }, 502);
    }
    return reply({ ok: true, refreshed: 4, source, rates: parsedRates });
  } catch (error) {
    console.error("refresh-exchange-rates failed", error);
    return reply({ error: "Unable to refresh exchange rates right now" }, 500);
  }
});
