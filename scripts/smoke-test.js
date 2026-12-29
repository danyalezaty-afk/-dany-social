"use strict";
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("index.html", "utf8");
const rtc = fs.readFileSync("webrtc-calls.js", "utf8");
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => !/\bsrc\s*=/.test(m[1]))
  .map(m => m[2]).filter(s => s.trim());
if (!scripts.length) throw new Error("No inline application scripts found.");
scripts.forEach((s, i) => new vm.Script(s, { filename: "index-inline-" + i + ".js" }));
new vm.Script(rtc, { filename: "webrtc-calls.js" });
if (!html.includes("dany-profile-pro-v1") || !html.includes('id="profileUsername"') || !html.includes("previewProfileAvatar(this)") || !html.includes("async function saveProfile") || !html.includes("profile_visibility") || !html.includes("public-profile-posts") || !html.includes("profile-post-grid")) throw new Error("Enhanced profile editor, privacy, public profile, or post layout is incomplete.");
if (!html.includes("updateProfileBioCount()") || !html.includes("unique constraint") || !html.includes("profiles_username_key")) throw new Error("Profile validation, live bio counter, or username uniqueness handling is missing.");
if (!html.includes("profileUsername") || !html.includes('toLocaleString("fa-AF")') || !html.includes("loadOwnStats") || !html.includes("loadMyPosts")) throw new Error("Profile statistics and content loading are incomplete.");
const required = [
 "createClient","flowType:\"pkce\"","persistSession:true","autoRefreshToken:true",
 "async function publish","posts-media","avatars","media_url","async function loadFeed",
 "async function saveProfile","async function loadNotifications","async function startVoice",
 "async function sendVoice","audio_url","async function loadChat","messages-media","mark_audio_message_played","first_played_at","delete_after",
 "initializeCallListeners","id=\"danyIncomingCall\"","async function showIncomingCall",
 "function startDanyTone","pushNotificationReceived","showAvatarPreview","dany-image-viewer",
 "async function loadDanyStories","profile_visibility","device_push_tokens",
 "class=\"dany-bottom-nav\"","id=\"updates\"","id=\"communities\"","id=\"calls\"",
 "async function loadCallsPage","async function startCallFromList","تماس آغاز نشد",
 "feed-load-error","تلاش دوباره","بیش از ۸ ثانیه طول کشید"
];
const postMediaInput = html.match(/<input id="media"[^>]*>/)?.[0] || "";
if (!postMediaInput.includes("video/mp4") || !postMediaInput.includes("video/webm") || !html.includes('"video/webm":"webm"')) throw new Error("Post media picker must expose every supported video MIME type.");
for (const marker of required) if (!html.includes(marker)) throw new Error("Missing app feature marker: " + marker);
for (const marker of ["RTCPeerConnection","createOffer","createAnswer","setRemoteDescription","addIceCandidate","rtc-offer","rtc-answer","rtc-ice","stun:stun.l.google.com:19302","getUserMedia","window.startCall=async function","window.joinCall=async function",'db.channel("call:"+id']) {
 if (!rtc.includes(marker)) throw new Error("WebRTC implementation missing: " + marker);
}
if (/livekit-client|livekit-token|LIVEKIT_API_SECRET|LiveKit/i.test(html + rtc)) throw new Error("LiveKit remains in the active app or call client.");
if (!html.includes('<script src="./webrtc-calls.js"></script>')) throw new Error("WebRTC client script is not loaded.");
if (!html.includes('<script src="./dany-presence.js"></script>') || !html.includes('<script src="./dany-governance.js"></script>') || !html.includes('<script src="./dany-owner.js"></script>')) throw new Error("Presence, governance and owner clients are not loaded.");
if (/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(html + rtc)) throw new Error("Server-only Supabase credential found in browser code.");
if (html.includes('confirm("تماس "')) throw new Error("Blocking confirm() cannot be used for incoming calls.");
if (!html.includes('id="danyIncomingCall"') || !html.includes('onclick="acceptIncomingCall()"') || !html.includes('onclick="declineIncomingCall()"')) throw new Error("Incoming call answer/reject UI is incomplete.");
if (!html.includes("function startDanyTone") || !html.includes("AudioContext")) throw new Error("Incoming/outgoing call ringtone is missing.");
if (!html.includes("pushNotificationReceived")) throw new Error("Foreground incoming call push handler is missing.");
if (!rtc.includes("state.remoteStreams[id]") || !rtc.includes("stream.addTrack(item)") || !rtc.includes("appendRemote(id,e.track,e.streams?.[0]||null)") || !rtc.includes("replacement.playsInline=true") || !rtc.includes("node.play()")) throw new Error("WebRTC remote audio/video track aggregation or playback is missing.");
if (!rtc.includes("facingMode:{ideal:\"user\"}") || !rtc.includes("frameRate:{ideal:24,max:30}")) throw new Error("Mobile camera constraints are missing.");
if (!rtc.includes("state.starting[id]") || !rtc.includes("Call push unavailable; Realtime invite remains active:") || !rtc.includes("await callSignalReady[id]")) throw new Error("First-tap call startup guard or non-blocking push flow is missing.");
if (!html.includes('callButtons.forEach(button=>{button.disabled=true;button.dataset.callReady="0";button.setAttribute("aria-busy","true");})') || !html.includes("await callSignalReady[chatId]") || !html.includes('button.dataset.callReady="1"')) throw new Error("Chat call buttons must wait for private Realtime readiness before accepting the first tap.");
if (!rtc.includes('classList.add("dany-call-fullscreen")') || !rtc.includes('classList.remove("dany-call-fullscreen")')) throw new Error("Active calls must open full-screen and clean up the full-screen state on hangup.");
if (!html.includes("dany-call-fullscreen-v1") || !html.includes("<h3>گفتگوها</h3>") || !html.includes("<small>گفتگو</small>") || html.includes("<small>پیام‌ها</small>")) throw new Error("Conversation label or full-screen call UI is missing.");
const chatStart = html.indexOf('<section id="chatPanel"');
const chatEnd = html.indexOf("</section>", chatStart);
const profileStart = html.indexOf('<div id="profile"');
const profileEnd = html.indexOf('<div id="search"', profileStart);
if (chatStart < 0 || chatEnd < 0 || !html.slice(chatStart, chatEnd).includes("chat-call-actions")) throw new Error("Call controls must remain inside private chat.");
if (profileStart < 0 || profileEnd < 0 || /startCall|تماس صوتی|تماس تصویری/.test(html.slice(profileStart, profileEnd))) throw new Error("Call controls must not appear on the profile page.");
const serviceWorker = fs.readFileSync("sw.js", "utf8");
if (!serviceWorker.includes("dany-social-shell-v24") || !serviceWorker.includes("./webrtc-calls.js") || !serviceWorker.includes("./dany-presence.js") || !serviceWorker.includes("./dany-owner.js")) throw new Error("Mobile cache was not updated for WebRTC, presence and owner panel.");
const privacyStart = html.indexOf('<section id="privacyPolicy"');
const privacyEnd = html.indexOf("</section>", privacyStart);
const privacyText = html.slice(privacyStart, privacyEnd);
for (const marker of ["نظارت مالک و مدیریت ایمنی","پنل ویژه مالک","محتوای پیام‌های خصوصی در فهرست نظارت مالک نمایش داده نمی‌شود","does not display private message contents"]) if (!privacyText.includes(marker)) throw new Error("Owner moderation privacy disclosure missing: " + marker);
const owner = fs.readFileSync("dany-owner.js", "utf8");
new vm.Script(owner, { filename: "dany-owner.js" });
for (const marker of ["is_dany_owner","danyOwnerEntry","پنل مالک",'window.page("admin")']) if (!owner.includes(marker)) throw new Error("Owner-only entry point missing: " + marker);
const governance = fs.readFileSync("dany-governance.js", "utf8");
new vm.Script(governance, { filename: "dany-governance.js" });
for (const marker of ["شرایط استفاده و معیارهای جامعه","درآمدزایی آینده مالک","پرداخت، کمیسیون، کیف پول و برداشت وجه غیرفعال است","danyMarketplaceRoadmap","danyTermsModal","danyTechnicalSettings","بررسی فنی برنامه"]) if (!governance.includes(marker)) throw new Error("Governance or marketplace roadmap missing: " + marker);
if (!html.includes('window.addEventListener("popstate"') || !html.includes("history.state?.danyRoot") || !html.includes("showInbox(true)") || !html.includes("danyChat:true")) throw new Error("Android/browser back navigation must return from chat/story/page without exiting the app.");
if (!html.includes('history.pushState({danyPage:"home",danyRoot:true}')) throw new Error("A root history sentinel must keep Android hardware Back inside the app.");
for (const marker of ['class="dany-chat-toolbar"','data-call-mode="audio"','data-call-mode="video"','aria-label="تماس صوتی"','aria-label="تماس تصویری"','dany-chat-back','dany-story-close','dany-story-owner-name','dany-navigation-call-story-fix']) if (!html.includes(marker)) throw new Error("Chat, call, or story controls missing: " + marker);
if (!html.includes('function showInbox(fromPop=false)') || !html.includes('if(danyCurrentPage!=="messages")page("messages")')) throw new Error("Chat history must return to the inbox correctly.");
if (!html.includes('function openDanyStory(id)') || !html.includes('dany-story-viewer-card') || !html.includes('closeDanyStoryViewer(true)')) throw new Error("Story viewer close/back behavior is missing.");
if (!html.includes('function publishDanyStory(input)') || !html.includes('expires_at:new Date(Date.now()+24*60*60*1000)')) throw new Error("Story publishing and 24-hour expiry are missing.");
if (!html.includes("b.dataset.userId=other")) throw new Error("Inbox user rows are not connected to online presence.");
if (!html.includes("owner-report-body") || !html.includes("متن گزارش") || !html.includes("toLocaleString(\"fa-AF\")") || !html.includes("white-space:pre-wrap")) throw new Error("Owner report text must be readable, RTL, line-preserving, and localized.");
for (const marker of ["let adminUsersOffset=0","async function loadAdminUsers(recent=false,direction=0)","loadAdminUsers(true,-1)","loadAdminUsers(true,1)","db.rpc(\"admin_list_users\"","async function adminAllowed(){const r=await db.rpc(\"is_dany_owner\")","id=\"adminUsers\"","id=\"adminPosts\""]) if (!html.includes(marker)) throw new Error("Owner dashboard feature missing: " + marker);
const ownerMigration = fs.readFileSync("supabase/migrations/20261229110000_owner_admin_directory.sql", "utf8");
for (const marker of ["admin_users_role_check","role = 'owner'","admin_users_read_own_role","is_dany_owner","private.admin_list_users","OWNER_ACCESS_REQUIRED","security invoker","revoke all on function public.admin_list_users","grant execute on function public.admin_list_users(text, integer, integer) to authenticated"]) if (!ownerMigration.includes(marker)) throw new Error("Owner-only database access control missing: " + marker);
const presence = fs.readFileSync("dany-presence.js", "utf8");
new vm.Script(presence, { filename: "dany-presence.js" });
if (presence.includes("Math.random") || !presence.includes("api.getRandomValues")) throw new Error("Presence session IDs must use cryptographically secure randomness.");
for (const marker of ["user_presence_sessions","HEARTBEAT_MS = 45000","ONLINE_WINDOW_MS = 120000","is_visible","getDanyPresenceStatuses","visibilitychange","pagehide","const key = STORAGE_KEY + \":\" + id","startPromise","queueMicrotask"]) if (!presence.includes(marker)) throw new Error("Online presence feature missing: " + marker);
const presenceMigration = fs.readFileSync("supabase/migrations/20261229100000_add_user_presence_sessions.sql", "utf8");
for (const marker of ["user_presence_sessions","enable row level security","(select auth.uid()) = user_id","presence_read_authenticated","supabase_realtime"]) if (!presenceMigration.includes(marker)) throw new Error("Presence migration security or realtime setup missing: " + marker);
if (/nova/i.test(html)) throw new Error("Legacy Nova-prefixed code remains in the application.");
const migration = fs.readFileSync("supabase/migrations/20261228130000_enforce_profile_visibility.sql", "utf8");
for (const marker of ["posts_public_read","comments_public_read","comments_insert_own","likes_public_read","likes_insert_own","Stories visible to permitted profile viewers","Users add own interactions to visible stories","profile_visibility","begin;","commit;"]) {
 if (!migration.toLowerCase().includes(marker.toLowerCase())) throw new Error("Privacy migration missing: " + marker);
}
const callMigration = fs.readFileSync("supabase/migrations/20261227151636_secure_call_realtime_broadcasts.sql", "utf8");
for (const marker of ["call participants can receive broadcasts","call participants can send broadcasts","realtime.topic() = 'call:'","auth.uid()","c.user_one","c.user_two"]) {
 if (!callMigration.includes(marker)) throw new Error("Call authorization migration missing: " + marker);
}
const reference = fs.readFileSync("supabase/SCHEMA_REFERENCE.md", "utf8");
if (!reference.includes("47 tables") || !reference.includes("Read-only reference")) throw new Error("Live schema reference missing or stale.");
const legacy = fs.readFileSync("supabase-schema.sql", "utf8");
if (!/DEPRECATED[\s\S]*DO NOT RUN/i.test(legacy)) throw new Error("Historical schema must warn against replay.");
if (/danyShareSheet|closeDanyShareSheet|dany-share-backdrop|dany-share-sheet/.test(html)) throw new Error("Legacy custom share sheet remains.");
if (!html.includes('navigator.share({title:"Dany Social"')) throw new Error("Native share flow is missing.");
if (!html.includes("dany-compact-ui-cleanup-v8")) throw new Error("Compact mobile UI styles are missing.");

const brandStyle = html.slice(html.indexOf('id="dany-brand-unified-theme-v1"'));
for (const marker of ["--dany-brand:#06b6d4","--dany-card:var(--dany-bg)","--dany-input:var(--dany-bg)","background:var(--dany-brand)!important","color:var(--dany-brand)"]) {
 if (!brandStyle.includes(marker)) throw new Error("Unified Dany brand theme missing: " + marker);
}
if (!html.includes('<meta name="theme-color" content="#0f172a">')) throw new Error("PWA browser theme color is not synchronized with Dany Social background.");
if (!serviceWorker.includes("dany-social-shell-v24")) throw new Error("Service-worker cache was not bumped for the unified brand theme.");


if (!html.includes('id="dany-branded-splash"') || !html.includes('dany-social-icon.svg') || !html.includes('dany-branded-splash-controller')) throw new Error("Branded first-launch splash screen is missing.");
if (!html.includes("dany-splash-enter") || !html.includes("prefers-reduced-motion:reduce") || !html.includes("setTimeout(hide,2200)")) throw new Error("Splash animation must be lightweight, respect reduced motion, and never block startup.");
const capacitorConfig = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8"));
if (!capacitorConfig.plugins?.SplashScreen || capacitorConfig.plugins.SplashScreen.launchAutoHide !== true || capacitorConfig.plugins.SplashScreen.launchShowDuration !== 1100 || capacitorConfig.plugins.SplashScreen.showSpinner !== false) throw new Error("Native Capacitor splash screen is not configured for automatic, spinner-free startup.");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
if (!packageJson.dependencies?.["@capacitor/splash-screen"]) throw new Error("Native branded splash-screen plugin dependency is missing.");

console.log("Dany Social smoke tests passed: syntax, WebRTC signaling, private call authorization, app integrations, and mobile cache.");

const voiceExpiry = fs.readFileSync("supabase/migrations/20261229120000_voice_message_auto_expiry.sql", "utf8");
if (!html.includes("markingPlayback=true") || !html.includes("audio.pause()") || !html.includes("scheduleAudioExpiry") || !html.includes("مهلت پخش این پیام صوتی پایان یافته")) throw new Error("Voice playback must register the five-minute expiry before playback and stop at expiry.");
if (!html.includes("first_played_at,delete_after")) throw new Error("Chat must load voice first-play and expiry timestamps.");
for (const marker of ["first_played_at", "delete_after", "interval '5 minutes'", "mark_audio_message_played", "cron.schedule", "cleanup-expired-voice-messages"]) {
  if (!voiceExpiry.includes(marker)) throw new Error("Voice-message expiry migration missing: " + marker);
}
const voiceCleanup = fs.readFileSync("supabase/functions/cleanup-expired-voice-messages/index.ts", "utf8");
for (const marker of ['from("messages")', 'from("messages-media")', '.lte("delete_after"', '.remove([message.attachment_path])', '.delete()']) {
  if (!voiceCleanup.includes(marker)) throw new Error("Voice cleanup worker missing: " + marker);
}

const callContactsStart = html.indexOf("async function loadCallsPage()");
const callContactsEnd = html.indexOf("\nfunction ", callContactsStart + 1);
const callContactsCode = html.slice(callContactsStart, callContactsEnd);
if (callContactsStart < 0 || callContactsEnd < 0 || callContactsCode.includes("innerHTML") || !callContactsCode.includes("row.dataset.userId=peer") || !callContactsCode.includes('audio.addEventListener("click",()=>startCallFromList')) throw new Error("Call contacts must use safe DOM nodes and retain presence identifiers.");

const voiceRpcMigration = fs.readFileSync("supabase/migrations/20261229130000_secure_voice_playback_rpc.sql", "utf8");
for (const marker of ["private.mark_audio_message_played", "security invoker", "revoke all on function public.mark_audio_message_played", "grant execute on function public.mark_audio_message_played"]) if (!voiceRpcMigration.toLowerCase().includes(marker.toLowerCase())) throw new Error("Voice playback RPC must keep the SECURITY DEFINER implementation in private schema.");


const audioPlugin = fs.readFileSync("native/AudioRoutePlugin.java", "utf8");
for (const marker of ["@CapacitorPlugin(name = \"AudioRoute\")", "setCommunicationDevice", "TYPE_BUILTIN_SPEAKER", "TYPE_BUILTIN_EARPIECE", "resetAudioRoute"]) {
  if (!audioPlugin.includes(marker)) throw new Error("Android audio route plugin missing: " + marker);
}
if (!rtc.includes("window.toggleCallSpeaker") || !rtc.includes("setCallSpeaker(true,false)") || !rtc.includes("resetCallSpeaker") || !html.includes('id="callSpeakerToggle"')) {
  throw new Error("Speaker control, automatic speaker routing, or route cleanup is missing.");
}
if (rtc.includes("WebRTC") || html.includes("داده‌های ارتباطی WebRTC")) throw new Error("Internal call technology must not be exposed in user-facing text.");
const androidWorkflow = fs.readFileSync(".github/workflows/main.yml", "utf8");
for (const marker of ["native/AudioRoutePlugin.java", "registerPlugin(AudioRoutePlugin.class)", "feat/dany-brand-theme"]) {
  if (!androidWorkflow.includes(marker)) throw new Error("Android audio route build integration missing: " + marker);
}
if (!html.includes("dany-layout-stability-v1")) throw new Error("Responsive layout stability rules are missing.");

const communityPhase = fs.readFileSync("supabase/migrations/20261229200000_community_realtime_invites_media.sql", "utf8");
for (const item of ["social_community_invites", "private.invite_social_community_member", "public.invite_social_community_member", "social_community_invite_accept_member", "alter publication supabase_realtime add table public.social_community_messages", "alter publication supabase_realtime add table public.social_channel_posts"]) {
 if (!communityPhase.includes(item)) throw new Error("Community invitation/realtime migration missing: " + item);
}
for (const item of ["community-realtime-invites-media-v1", "subscribeCommunityRealtime", "loadCommunityInvites", "respondCommunityInvite", "inviteCommunityMember", "uploadCommunityMedia", "communityMessageMedia", "communityChannelMedia", "social_community_invites"]) {
 if (!html.includes(item)) throw new Error("Community realtime/invite/media UI missing: " + item);
}
if (!html.includes('from("posts-media").upload(path,file')) throw new Error("Community media must use the existing secured posts-media bucket.");


const callPush = fs.readFileSync("supabase/functions/send-call-push/index.ts", "utf8");
for (const marker of ['notification: { title: "تماس ورودی Dany Social"', 'type: "incoming_call"', 'conversation_id: conversationId', 'priority: "high"', 'ttl: "30s"', 'channel_id: "dany_calls"', 'sound: "default"', 'FCM_SERVICE_ACCOUNT_JSON_INVALID']) {
  if (!callPush.includes(marker)) throw new Error("Background incoming-call FCM notification configuration missing: " + marker);
}
