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
    const apiKey = keys ? JSON.parse(keys).default : Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !apiKey) return reply({ error: "Supabase configuration missing" }, 500);

    const headers = { apikey: apiKey, Authorization: authorization };
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers });
    if (!authRes.ok) return reply({ error: "Invalid or expired session" }, 401);
    const authUser = await authRes.json();
    if (!authUser?.id) return reply({ error: "User identity unavailable" }, 401);

    // The web client passes the existing conversation UUID. Use it as the
    // stable LiveKit room UUID so both participants join the same room.
    const body = await req.json();
    const conversationId = body?.conversation_id ?? body?.room;
    if (!isUuid(conversationId)) return reply({ error: "A valid conversation_id is required" }, 400);

    const conversationUrl = new URL(`${supabaseUrl}/rest/v1/conversations`);
    conversationUrl.searchParams.set("select", "id,user_one,user_two");
    conversationUrl.searchParams.set("id", `eq.${conversationId}`);
    conversationUrl.searchParams.set("or", `(user_one.eq.${authUser.id},user_two.eq.${authUser.id})`);
    const conversationRes = await fetch(conversationUrl, { headers });
    if (!conversationRes.ok) return reply({ error: "Could not verify conversation membership" }, 500);
    const conversations = await conversationRes.json();
    if (!Array.isArray(conversations) || conversations.length !== 1) {
      return reply({ error: "You are not a participant in this conversation" }, 403);
    }
    const conversation = conversations[0];
    const participantIds = [...new Set([conversation.user_one, conversation.user_two])];
    if (participantIds.length !== 2 || participantIds.some((id) => typeof id !== "string")) {
      return reply({ error: "Conversation participants are invalid" }, 400);
    }

    // Create the stable room once. A duplicate is expected when the other
    // participant has already initialized this conversation's call room.
    const roomCreateRes = await fetch(`${supabaseUrl}/rest/v1/call_rooms`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ id: conversationId, created_by: authUser.id }),
    });
    if (!roomCreateRes.ok) return reply({ error: "Could not initialize call room" }, 500);

    const memberUrl = new URL(`${supabaseUrl}/rest/v1/call_room_members`);
    memberUrl.searchParams.set("select", "room_id");
    memberUrl.searchParams.set("room_id", `eq.${conversationId}`);
    memberUrl.searchParams.set("user_id", `eq.${authUser.id}`);
    const memberRes = await fetch(memberUrl, { headers });
    if (!memberRes.ok) return reply({ error: "Could not verify call-room membership" }, 500);
    const existingMembership = await memberRes.json();

    if (!Array.isArray(existingMembership) || existingMembership.length !== 1) {
      const membersCreateRes = await fetch(`${supabaseUrl}/rest/v1/call_room_members`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(participantIds.map((user_id) => ({ room_id: conversationId, user_id }))),
      });
      if (!membersCreateRes.ok) return reply({ error: "Could not add conversation participants to call room" }, 500);
    }

    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET");
    if (!livekitUrl || !livekitKey || !livekitSecret) {
      return reply({ error: "LiveKit secrets are not configured" }, 503);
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
    return reply({ token: await token.toJwt(), url: livekitUrl, room: conversationId });
  } catch (error) {
    console.error("livekit-token error", error);
    return reply({ error: "Unable to create call token" }, 500);
  }
});
