import { SignJWT, importPKCS8 } from "npm:jose@5.9.6";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const serviceJson = Deno.env.get("FCM_SERVICE_ACCOUNT_JSON");
    if (!service || !serviceJson) return reply({ error: "FCM server credentials are not configured" }, 503);
    const auth = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, Authorization: authorization } });
    if (!auth.ok) return reply({ error: "Invalid session" }, 401);
    const user = await auth.json();
    const body = await req.json();
    const conversationId = body?.conversation_id;
    const mode = body?.mode === "video" ? "video" : "audio";
    if (typeof conversationId !== "string" || !/^[0-9a-f-]{36}$/i.test(conversationId)) return reply({ error: "Invalid conversation_id" }, 400);
    const adminHeaders = { apikey: service, Authorization: "Bearer " + service };
    const conversationUrl = new URL(url + "/rest/v1/conversations");
    conversationUrl.searchParams.set("select", "id,user_one,user_two");
    conversationUrl.searchParams.set("id", "eq." + conversationId);
    const convRes = await fetch(conversationUrl, { headers: adminHeaders });
    if (!convRes.ok) throw new Error("Unable to load conversation");
    const conversations = await convRes.json();
    if (!Array.isArray(conversations) || conversations.length !== 1) return reply({ error: "Conversation not found" }, 404);
    const conv = conversations[0];
    if (user.id !== conv.user_one && user.id !== conv.user_two) return reply({ error: "Not a conversation member" }, 403);
    const recipient = user.id === conv.user_one ? conv.user_two : conv.user_one;
    const tokenUrl = new URL(url + "/rest/v1/device_push_tokens");
    tokenUrl.searchParams.set("select", "token");
    tokenUrl.searchParams.set("user_id", "eq." + recipient);
    const tokenRes = await fetch(tokenUrl, { headers: adminHeaders });
    if (!tokenRes.ok) throw new Error("Unable to load recipient devices");
    const devices = await tokenRes.json();
    if (!devices.length) return reply({ sent: 0, message: "Recipient has no registered push devices" });
    let account: { project_id?: string; client_email?: string; private_key?: string };
    try {
      account = JSON.parse(serviceJson);
    } catch {
      console.error("FCM_SERVICE_ACCOUNT_JSON is not raw JSON; expected Firebase service-account JSON, not JavaScript source or google-services.json.");
      return reply({
        error: "FCM server configuration is invalid. Set FCM_SERVICE_ACCOUNT_JSON to the raw Firebase Admin service-account JSON file contents.",
        code: "FCM_SERVICE_ACCOUNT_JSON_INVALID",
      }, 503);
    }
    if (!account.project_id || !account.client_email || !account.private_key) {
      return reply({ error: "Firebase service-account JSON is missing project_id, client_email, or private_key", code: "FCM_SERVICE_ACCOUNT_FIELDS_MISSING" }, 503);
    }
    if (account.project_id !== "dany-social-eeedd") return reply({ error: "Firebase service account project does not match this app" }, 400);
    const key = await importPKCS8(account.private_key, "RS256");
    const now = Math.floor(Date.now() / 1000);
    const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(account.client_email).setSubject(account.client_email)
      .setAudience("https://oauth2.googleapis.com/token")
      .setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
    const oauth = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    });
    if (!oauth.ok) throw new Error("Google OAuth token exchange failed");
    const googleToken = (await oauth.json()).access_token;
    const results = await Promise.all(devices.map(async (device: { token: string }) => {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: "Bearer " + googleToken, "Content-Type": "application/json" },
        body: JSON.stringify({ message: {
          token: device.token,
          notification: { title: "تماس ورودی Dany Social", body: mode === "video" ? "تماس تصویری ورودی" : "تماس صوتی ورودی" },
          data: { type: "incoming_call", conversation_id: conversationId, mode },
          android: { priority: "high", ttl: "30s", notification: { channel_id: "dany_calls", sound: "default" } },
        } }),
      });
      return { ok: response.ok, status: response.status };
    }));
    return reply({ sent: results.filter(x => x.ok).length, total: results.length });
  } catch (error) {
    console.error("send-call-push failed", error);
    return reply({ error: "Unable to send call notification" }, 500);
  }
});