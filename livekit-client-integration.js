// Call helpers for the existing one-to-one conversation flow.
// The conversation UUID is the stable LiveKit room name; do not create a second room id.
async function joinLiveKitCall(conversationId, videoEnabled = true) {
  if (!conversationId) throw new Error("A conversation is required to start a call.");

  const { data: sessionData, error: sessionError } = await db.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData?.session) throw new Error("Please sign in before starting a call.");

  const { data, error } = await db.functions.invoke("livekit-token", {
    body: { conversation_id: conversationId }
  });
  if (error) {
    const response = error.context && typeof error.context.clone === "function" ? error.context.clone() : null;
    let detail = error.message || "Token request failed";
    if (response) {
      try {
        const payload = await response.json();
        detail = payload.error || payload.message || detail;
      } catch (_) {}
    }
    throw new Error(detail);
  }
  if (!data?.token || !data?.url) {
    throw new Error(data?.error || "LiveKit token response missing.");
  }

  // Request device access only after the server confirms call authorization.
  const { Room, createLocalTracks } = await import("https://esm.sh/livekit-client@2.15.6");
  const tracks = await createLocalTracks({ audio: true, video: Boolean(videoEnabled) });
  const room = new Room();

  try {
    await room.connect(data.url, data.token);
    for (const track of tracks) {
      await room.localParticipant.publishTrack(track);
    }
    return room;
  } catch (error) {
    for (const track of tracks) track.stop();
    await room.disconnect();
    throw error;
  }
}

async function leaveLiveKitCall(room) {
  if (!room) return;
  await room.disconnect();
}
