import { AccessToken } from "npm:livekit-server-sdk@2.21.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    let apiKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (keys) {
      const parsed = JSON.parse(keys);
      apiKey = typeof parsed === "string" ? parsed : (parsed.default ?? Object.values(parsed)[0] as string);
    }
    if (!supabaseUrl || !apiKey) return reply({ error: "Supabase configuration missing" }, 500);

    const headers = { apikey: apiKey, Authorization: authorization };
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers });
    if (!authRes.ok) return reply({ error: "Invalid or expired session" }, 401);
    const authUser = await authRes.json();
    if (!authUser?.id) return reply({ error: "User identity unavailable" }, 401);

    const body = await req.json();
    const conversationId = body?.conversation_id ?? body?.room;
    if (!isUuid(conversationId)) return reply({ error: "A valid conversation_id is required" }, 400);

    const conversationUrl = new URL(`${supabaseUrl}/rest/v1/conversations`);
    conversationUrl.searchParams.set("select", "id,user_one,user_two");
    conversationUrl.searchParams.set("id", `eq.${conversationId}`);
    conversationUrl.searchParams.set("or", `(user_one.eq.${authUser.id},user_two.eq.${authUser.id})`);
    const conversationRes = await fetch(conversationUrl, { headers });
    if (!conversationRes.ok) {
      console.error("Conversation authorization query failed", conversationRes.status, await conversationRes.text());
      return reply({ error: "Could not verify conversation membership" }, 500);
    }
    const conversations = await conversationRes.json();
    if (!Array.isArray(conversations) || conversations.length !== 1) {
      return reply({ error: "You are not a participant in this conversation" }, 403);
    }
    const conversation = conversations[0];
    if (!conversation.user_one || !conversation.user_two || conversation.user_one === conversation.user_two) {
      return reply({ error: "Conversation participants are invalid" }, 400);
    }

    const configuredLivekitUrl = Deno.env.get("LIVEKIT_URL")?.trim();
    const livekitKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET");
    const missing: string[] = [];
    if (!configuredLivekitUrl) missing.push("LIVEKIT_URL");
    if (!livekitKey?.trim()) missing.push("LIVEKIT_API_KEY");
    if (!livekitSecret?.trim()) missing.push("LIVEKIT_API_SECRET");
    if (missing.length) {
      console.error("LiveKit configuration incomplete; missing:", missing.join(", "));
      return reply({
        error: "تنظیمات LiveKit کامل نیست. متغیرهای مشخص‌شده را در Supabase Edge Function Secrets ثبت کنید.",
        code: "LIVEKIT_CONFIG_MISSING",
        missing,
      }, 503);
    }

    // LiveKit clients require a WebSocket URL; normalize dashboard https/http values.
    let livekitEndpoint: URL;
    try {
      livekitEndpoint = new URL(configuredLivekitUrl);
      if (livekitEndpoint.protocol === "https:") livekitEndpoint.protocol = "wss:";
      if (livekitEndpoint.protocol === "http:") livekitEndpoint.protocol = "ws:";
      if (livekitEndpoint.protocol !== "wss:" && livekitEndpoint.protocol !== "ws:") {
        return reply({ error: "LIVEKIT_URL باید آدرس WebSocket معتبر باشد؛ https:// و http:// به‌صورت خودکار تبدیل می‌شوند.", code: "LIVEKIT_URL_PROTOCOL_INVALID" }, 503);
      }
      if (livekitEndpoint.username || livekitEndpoint.password) {
        return reply({ error: "LIVEKIT_URL نباید شامل نام کاربری یا رمز عبور داخل آدرس باشد.", code: "LIVEKIT_URL_CREDENTIALS_INVALID" }, 503);
      }
      livekitEndpoint.hash = "";
    } catch {
      return reply({ error: "LIVEKIT_URL آدرس معتبر نیست؛ نشانی سرور LiveKit را بررسی کنید.", code: "LIVEKIT_URL_INVALID" }, 503);
    }

    const token = new AccessToken(livekitKey, livekitSecret, {
      identity: authUser.id,
      ttl: "15m",
    });
    token.addGrant({
      roomJoin: true,
      room: conversationId,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    return reply({ token: await token.toJwt(), url: livekitEndpoint.toString().replace(/\/$/, ""), room: conversationId });
  } catch (error) {
    console.error("livekit-token error", error instanceof Error ? error.stack : String(error));
    return reply({ error: "Unable to create call token" }, 500);
  }
});
