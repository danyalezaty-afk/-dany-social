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
 "async function sendVoice","audio_url","async function loadChat","messages-media",
 "initializeCallListeners","id=\"danyIncomingCall\"","async function showIncomingCall",
 "function startDanyTone","pushNotificationReceived","showAvatarPreview","dany-image-viewer",
 "async function loadDanyStories","profile_visibility","device_push_tokens",
 "class=\"dany-bottom-nav\"","id=\"updates\"","id=\"communities\"","id=\"calls\"",
 "async function loadCallsPage","async function startCallFromList","تماس آغاز نشد",
 "feed-load-error","تلاش دوباره","بیش از ۸ ثانیه طول کشید"
];
for (const marker of required) if (!html.includes(marker)) throw new Error("Missing app feature marker: " + marker);
for (const marker of ["RTCPeerConnection","createOffer","createAnswer","setRemoteDescription","addIceCandidate","rtc-offer","rtc-answer","rtc-ice","stun:stun.l.google.com:19302","getUserMedia","window.startCall=async function","window.joinCall=async function",'db.channel("call:"+id']) {
 if (!rtc.includes(marker)) throw new Error("WebRTC implementation missing: " + marker);
}
if (/livekit-client|livekit-token|LIVEKIT_API_SECRET|LiveKit/i.test(html + rtc)) throw new Error("LiveKit remains in the active app or call client.");
if (!html.includes('<script src="./webrtc-calls.js"></script>')) throw new Error("WebRTC client script is not loaded.");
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
if (!serviceWorker.includes("dany-social-shell-v16") || !serviceWorker.includes("./webrtc-calls.js")) throw new Error("Mobile cache was not updated for WebRTC.");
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
if (!reference.includes("46 tables") || !reference.includes("Read-only reference")) throw new Error("Live schema reference missing or stale.");
const legacy = fs.readFileSync("supabase-schema.sql", "utf8");
if (!/DEPRECATED[\s\S]*DO NOT RUN/i.test(legacy)) throw new Error("Historical schema must warn against replay.");
if (/danyShareSheet|closeDanyShareSheet|dany-share-backdrop|dany-share-sheet/.test(html)) throw new Error("Legacy custom share sheet remains.");
if (!html.includes('navigator.share({title:"Dany Social"')) throw new Error("Native share flow is missing.");
if (!html.includes("dany-compact-ui-cleanup-v8")) throw new Error("Compact mobile UI styles are missing.");
console.log("Dany Social smoke tests passed: syntax, WebRTC signaling, private call authorization, app integrations, and mobile cache.");

const callContactsStart = html.indexOf("async function loadCallsPage()");
const callContactsEnd = html.indexOf("\\nfunction ", callContactsStart + 1);
const callContactsCode = html.slice(callContactsStart, callContactsEnd);
if (callContactsStart < 0 || callContactsEnd < 0 || callContactsCode.includes("innerHTML") || !callContactsCode.includes("row.dataset.userId=peer") || !callContactsCode.includes('audio.addEventListener("click",()=>startCallFromList')) throw new Error("Call contacts must use safe DOM nodes and retain presence identifiers.");
