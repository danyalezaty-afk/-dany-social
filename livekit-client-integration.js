// Use after login. `db` is the existing Supabase client and `user` is auth user.
// Invite the other participant by their profile UUID. Share the returned room UUID with them.
async function createLiveKitCallRoom(inviteeUserId) {
  const { data: room, error: roomError } = await db
    .from('call_rooms').insert({ created_by: user.id }).select('id').single();
  if (roomError) throw roomError;
  const { error: membersError } = await db.from('call_room_members').insert([
    { room_id: room.id, user_id: user.id },
    { room_id: room.id, user_id: inviteeUserId }
  ]);
  if (membersError) throw membersError;
  return room.id;
}

async function joinLiveKitCall(roomId, videoEnabled = true) {
  const { data, error } = await db.functions.invoke('livekit-token', {
    body: { room: roomId }
  });
  if (error) throw error;
  if (!data?.token || !data?.url) throw new Error(data?.error || 'LiveKit token response missing');
  const { Room, createLocalTracks } = await import('https://esm.sh/livekit-client@2.15.6');
  const room = new Room();
  await room.connect(data.url, data.token);
  const tracks = await createLocalTracks({ audio: true, video: videoEnabled });
  for (const track of tracks) await room.localParticipant.publishTrack(track);
  return room; // Keep this reference and call `await room.disconnect()` to leave.
}
