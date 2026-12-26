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

function firstKey(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value);
    if (typeof parsed === "string") return parsed;
    if (parsed && typeof parsed === "object") {
      return parsed.default ?? Object.values(parsed)[0] as string | undefined;
    }
  } catch {
    return value;
  }
  return undefined;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publicKey = firstKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"))
      ?? Deno.env.get("SUPABASE_ANON_KEY");
    const secretKey = firstKey(Deno.env.get("SUPABASE_SECRET_KEYS"))
      ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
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
      return reply({ ok: true, skipped: true, message: "Stored rates are still recent" });
    }

    const providerResponse = await fetch(
      "https://open-rates.currencyfreaks.com/rates?base=USD",
      { signal: AbortSignal.timeout(15000) },
    );
    if (!providerResponse.ok) {
      console.error("Exchange-rate provider returned", providerResponse.status);
      return reply({ error: "Exchange-rate provider is temporarily unavailable" }, 502);
    }

    const payload = await providerResponse.json();
    const rates = payload?.rates;
    const providerDate = typeof payload?.date === "string" ? payload.date : "date unavailable";
    const usdToAfn = Number(rates?.AFN);
    const usdToEur = Number(rates?.EUR);
    const usdToPkr = Number(rates?.PKR);
    const usdToIrr = Number(rates?.IRR);
    if (
      payload?.base !== "USD" ||
      ![usdToAfn, usdToEur, usdToPkr, usdToIrr].every(
        (value) => Number.isFinite(value) && value > 0,
      )
    ) {
      console.error("Provider response did not contain all required currencies");
      return reply({ error: "Provider did not return all four required currencies" }, 502);
    }

    const source = `CurrencyFreaks Open Rates API · daily reference · ${providerDate}`;
    const now = new Date().toISOString();
    const rows = [
      { base_currency: "USD", quote_currency: "AFN", rate: usdToAfn },
      { base_currency: "EUR", quote_currency: "AFN", rate: usdToAfn / usdToEur },
      { base_currency: "PKR", quote_currency: "AFN", rate: usdToAfn / usdToPkr },
      { base_currency: "IRR", quote_currency: "AFN", rate: usdToAfn / usdToIrr },
    ].map((row) => ({ ...row, source, updated_at: now }));

    const upsertUrl = new URL(`${supabaseUrl}/rest/v1/exchange_rates`);
    upsertUrl.searchParams.set("on_conflict", "base_currency,quote_currency");
    const saveResponse = await fetch(upsertUrl, {
      method: "POST",
      headers: { ...adminHeaders, Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify(rows),
    });
    if (!saveResponse.ok) {
      console.error("Could not save exchange rates", await saveResponse.text());
      return reply({ error: "Could not save refreshed rates" }, 502);
    }

    const saved = await saveResponse.json();
    if (!Array.isArray(saved) || saved.length !== 4) {
      return reply({ error: "The database did not confirm all four rates" }, 502);
    }
    return reply({
      ok: true,
      refreshed: 4,
      provider: "CurrencyFreaks Open Rates API",
      provider_date: providerDate,
    });
  } catch (error) {
    console.error("refresh-exchange-rates failed", error);
    return reply({ error: "Unable to refresh exchange rates right now" }, 500);
  }
});
