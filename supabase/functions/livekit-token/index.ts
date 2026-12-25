import { AccessToken } from "npm:livekit-server-sdk@2.21.0";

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
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    const apiKey = keys ? JSON.parse(keys).default : Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !apiKey) return reply({ error: "Supabase configuration missing" }, 500);
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: apiKey, Authorization: authorization },
    });
    if (!authRes.ok) return reply({ error: "Invalid or expired session" }, 401);
    const authUser = await authRes.json();
    if (!authUser?.id) return reply({ error: "User identity unavailable" }, 401);
    const { room } = await req.json();
    if (typeof room !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(room))
      return reply({ error: "A valid call room UUID is required" }, 400);
    const memberUrl = new URL(`${supabaseUrl}/rest/v1/call_room_members`);
    memberUrl.searchParams.set("select", "room_id");
    memberUrl.searchParams.set("room_id", `eq.${room}`);
    memberUrl.searchParams.set("user_id", `eq.${authUser.id}`);
    const memberRes = await fetch(memberUrl, { headers: { apikey: apiKey, Authorization: authorization } });
    if (!memberRes.ok) return reply({ error: "Could not verify call-room membership" }, 500);
    const members = await memberRes.json();
    if (!Array.isArray(members) || members.length !== 1) return reply({ error: "You are not a member of this call" }, 403);
    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET");
    if (!livekitUrl || !livekitKey || !livekitSecret) return reply({ error: "LiveKit secrets are not configured" }, 503);
    const token = new AccessToken(livekitKey, livekitSecret, { identity: authUser.id, ttl: "15m" });
    token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true });
    return reply({ token: await token.toJwt(), url: livekitUrl, room });
  } catch (error) {
    console.error("livekit-token error", error);
    return reply({ error: "Unable to create call token" }, 500);
  }
});
