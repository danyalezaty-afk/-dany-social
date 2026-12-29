/* Dany Social: native peer-to-peer calls with Supabase Realtime signaling.
   No third-party call provider, API key, token function, or paid SFU is used.
   Public STUN only; restrictive networks may require a separately hosted TURN relay. */
(function(){
 "use strict";
 const state=window.__danyRtcState||(window.__danyRtcState={peers:Object.create(null),streams:Object.create(null),remoteStreams:Object.create(null),pending:Object.create(null),remoteCandidates:Object.create(null),starting:Object.create(null),localVideo:null});
 state.remoteStreams=state.remoteStreams||Object.create(null);state.starting=state.starting||Object.create(null);state.speakerEnabled=!!state.speakerEnabled;state.audioOutputDeviceId=state.audioOutputDeviceId||null;
 const rtcConfig={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]};
 const el=id=>document.getElementById(id);
 const signal=(channel,event,payload={})=>{
  if(!channel)throw new Error("کانال امن تماس آماده نیست.");
  return channel.send({type:"broadcast",event,payload:{...payload,from:user?.id}});
 };
 function status(message,type){if(typeof say==="function")say("callStatus",message,type);}

 async function setCallSpeaker(enabled,announce=true){
  const nativeRoute=window.Capacitor?.Plugins?.AudioRoute;
  if(nativeRoute?.setSpeakerphone){
   const result=await nativeRoute.setSpeakerphone({enabled:!!enabled});
   if(result?.supported===false)throw Error("تغییر خروجی صدا در این دستگاه پشتیبانی نمی‌شود.");
   state.speakerEnabled=!!enabled;state.audioOutputDeviceId=null;
   if(announce)status(enabled?"بلندگو روشن شد.":"صدای گوشی فعال شد.","success");
   syncCallControls();return true;
  }
  if(!navigator.mediaDevices?.enumerateDevices||typeof HTMLMediaElement==="undefined"||typeof HTMLMediaElement.prototype.setSinkId!=="function")
   throw Error("تغییر خروجی صدا در این مرورگر پشتیبانی نمی‌شود؛ از تنظیمات صدای دستگاه استفاده کنید.");
  const outputs=(await navigator.mediaDevices.enumerateDevices()).filter(device=>device.kind==="audiooutput");
  const pattern=enabled?/(speaker|loudspeaker|بلندگو)/i:/(earpiece|receiver|گوشی|سماعه)/i;
  const target=outputs.find(device=>pattern.test(device.label||""));
  if(!target)throw Error("خروجی موردنظر در این مرورگر شناسایی نشد.");
  const nodes=[...document.querySelectorAll("#callVideoGrid audio,#callVideoGrid video")];
  await Promise.all(nodes.map(node=>node.setSinkId(target.deviceId)));
  state.audioOutputDeviceId=target.deviceId;state.speakerEnabled=!!enabled;
  if(announce)status(enabled?"بلندگو روشن شد.":"صدای گوشی فعال شد.","success");
  syncCallControls();return true;
 }
 async function resetCallSpeaker(){
  state.speakerEnabled=false;state.audioOutputDeviceId=null;
  const nativeRoute=window.Capacitor?.Plugins?.AudioRoute;
  if(nativeRoute?.resetAudioRoute)try{await nativeRoute.resetAudioRoute();}catch(error){console.warn("Audio route reset failed",error);}
  else if(typeof HTMLMediaElement!=="undefined"&&typeof HTMLMediaElement.prototype.setSinkId==="function"){
   const nodes=[...document.querySelectorAll("#callVideoGrid audio,#callVideoGrid video")];
   await Promise.all(nodes.map(node=>node.setSinkId("default").catch(()=>{})));
  }
 }
 function channelFor(id){return callSignalChannels[id]||subscribeCallChannel(id);}
 function appendRemote(id,track,sourceStream){
  const grid=el("callVideoGrid");if(!grid||!track)return;
  let stream=state.remoteStreams[id];
  if(!stream){stream=new MediaStream();state.remoteStreams[id]=stream;}
  const incoming=[...(sourceStream?.getTracks?.()||[]),track];
  for(const item of incoming){
   if(item.readyState==="ended")continue;
   if(!stream.getTracks().some(existing=>existing.id===item.id)){
    try{stream.addTrack(item);}catch(error){console.warn("Remote track attach failed",error);}
   }
  }
  let node=grid.querySelector("[data-remote-stream='1']");
  const wantsVideo=stream.getVideoTracks().some(item=>item.readyState!=="ended");
  const wantedTag=wantsVideo?"VIDEO":"AUDIO";
  if(!node||node.tagName!==wantedTag){
   const replacement=document.createElement(wantsVideo?"video":"audio");
   replacement.autoplay=true;replacement.muted=false;replacement.srcObject=stream;
   replacement.dataset.participant="مخاطب";replacement.dataset.remoteStream="1";
   if(wantsVideo){replacement.playsInline=true;replacement.setAttribute("playsinline","");}
   replacement.className="dany-webrtc-remote-media";
   if(node)node.replaceWith(replacement);else grid.append(replacement);
   node=replacement;
  }else if(node.srcObject!==stream)node.srcObject=stream;
  if(state.audioOutputDeviceId&&typeof node.setSinkId==="function")node.setSinkId(state.audioOutputDeviceId).catch(error=>console.warn("Audio output selection failed",error));
  const playRemote=()=>{const result=node.play();if(result?.catch)result.catch(()=>status("برای نمایش تصویر یا پخش صدا، صفحه تماس را لمس کنید.","error"));};
  track.addEventListener?.("unmute",playRemote,{once:true});
  playRemote();
  if(wantsVideo)status("تصویر مخاطب دریافت شد.","success");
 }
 async function sendIce(id,candidate){await signal(channelFor(id),"rtc-ice",{candidate});}
 async function applyQueuedIce(id,pc){
  const waiting=state.remoteCandidates[id]||[];delete state.remoteCandidates[id];
  for(const candidate of waiting){try{await pc.addIceCandidate(new RTCIceCandidate(candidate));}catch(error){console.warn("Invalid queued ICE candidate",error);}}
 }
 async function processQueuedOffer(id,pc){
  const queue=state.pending[id]||[];
  const index=queue.findIndex(x=>x.event==="rtc-offer");
  if(index<0)return false;
  const offer=queue.splice(index,1)[0];
  for(const item of queue){if(item.event==="rtc-ice"&&item.payload?.candidate)(state.remoteCandidates[id]||(state.remoteCandidates[id]=[])).push(item.payload.candidate);}
  state.pending[id]=[];
  await pc.setRemoteDescription(new RTCSessionDescription(offer.payload.description));
  await applyQueuedIce(id,pc);
  const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
  await signal(channelFor(id),"rtc-answer",{description:pc.localDescription});
  status("پاسخ تماس ارسال شد؛ رسانه در حال اتصال است.","success");return true;
 }
 async function receiveSignal(id,event,payload){
  if(payload?.from===user?.id)return;
  const pc=state.peers[id];
  if(!pc){(state.pending[id]||(state.pending[id]=[])).push({event,payload});return;}
  if(event==="rtc-offer"){
   if(pc.signalingState!=="stable")return;
   await pc.setRemoteDescription(new RTCSessionDescription(payload.description));
   await applyQueuedIce(id,pc);
   const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
   await signal(channelFor(id),"rtc-answer",{description:pc.localDescription});
   status("پاسخ تماس ارسال شد؛ رسانه در حال اتصال است.","success");
  }else if(event==="rtc-answer"){
   if(pc.signalingState==="have-local-offer"){
    await pc.setRemoteDescription(new RTCSessionDescription(payload.description));
    await applyQueuedIce(id,pc);
   }
  }else if(event==="rtc-ice"&&payload?.candidate){
   if(pc.remoteDescription)await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
   else(state.remoteCandidates[id]||(state.remoteCandidates[id]=[])).push(payload.candidate);
  }
 }
 function removePeer(id){
  if(!id)return;
  if(typeof resetCallSpeaker==="function")resetCallSpeaker().catch(error=>console.warn("Audio route cleanup failed",error));
  const pc=state.peers[id];
  if(pc){pc.ontrack=null;pc.onicecandidate=null;pc.onconnectionstatechange=null;pc.close();}
  delete state.peers[id];
  const stream=state.streams[id];if(stream)stream.getTracks().forEach(track=>track.stop());
  delete state.streams[id];delete state.remoteStreams[id];delete state.pending[id];delete state.remoteCandidates[id];
  if(activeCallRoom===pc)activeCallRoom=null;
  state.speakerEnabled=false;
  if(state.localVideo){state.localVideo.remove();state.localVideo=null;}
 }
 window.subscribeCallChannel=function(id){
  if(callSignalChannels[id])return callSignalChannels[id];
  const channel=db.channel("call:"+id,{config:{private:true}});callSignalChannels[id]=channel;
  callSignalReady[id]=new Promise((resolve,reject)=>{
   let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(channel);};
   const timer=setTimeout(()=>finish(Error("اتصال به کانال خصوصی تماس برقرار نشد.")),12000);
   channel.on("broadcast",{event:"invite"},async({payload})=>{
    if(payload?.from===user?.id)return;
    if(activeCallRoom){await signal(channel,"busy",{});return;}
    activeCallConversationId=id;callSignalChannel=channel;
    await showIncomingCall(id,payload?.mode==="video"?"video":"audio",payload?.from,channel);
   }).on("broadcast",{event:"accept"},({payload})=>{
    if(payload?.from!==user?.id&&activeCallConversationId===id){stopDanyRingtone();status("مخاطب تماس را پذیرفت؛ در حال اتصال…","success");}
   }).on("broadcast",{event:"decline"},({payload})=>{
    if(payload?.from!==user?.id&&activeCallConversationId===id){stopDanyRingtone();removePeer(id);danyCallMicEnabled=false;danyCallCameraEnabled=false;if(el("callVideoGrid"))el("callVideoGrid").innerHTML="";syncCallControls();status("مخاطب تماس را رد کرد.","error");}
   }).on("broadcast",{event:"busy"},({payload})=>{
    if(payload?.from!==user?.id&&activeCallConversationId===id){removePeer(id);danyCallMicEnabled=false;danyCallCameraEnabled=false;if(el("callVideoGrid"))el("callVideoGrid").innerHTML="";syncCallControls();status("مخاطب اکنون در تماس دیگری است.","error");}
   }).on("broadcast",{event:"end"},({payload})=>{
    if(payload?.from!==user?.id&&activeCallConversationId===id){removePeer(id);stopDanyRingtone();danyCallMicEnabled=false;danyCallCameraEnabled=false;if(el("callVideoGrid"))el("callVideoGrid").innerHTML="";syncCallControls();status("تماس توسط مخاطب پایان یافت.");}
   }).on("broadcast",{event:"rtc-offer"},({payload})=>receiveSignal(id,"rtc-offer",payload).catch(e=>status("دریافت اطلاعات تماس ناموفق بود: "+e.message,"error")))
    .on("broadcast",{event:"rtc-answer"},({payload})=>receiveSignal(id,"rtc-answer",payload).catch(e=>status("دریافت پاسخ تماس ناموفق بود: "+e.message,"error")))
    .on("broadcast",{event:"rtc-ice"},({payload})=>receiveSignal(id,"rtc-ice",payload).catch(e=>console.warn("ICE candidate error",e)));
   channel.subscribe((s,error)=>{if(s==="SUBSCRIBED")finish();else if(["CHANNEL_ERROR","TIMED_OUT","CLOSED"].includes(s))finish(Error("خطای Supabase Realtime تماس: "+s+(error?.message?" — "+error.message:"")));});
  });
  callSignalReady[id].catch(async()=>{if(callSignalChannels[id]===channel){delete callSignalChannels[id];delete callSignalReady[id];try{await db.removeChannel(channel);}catch(error){console.warn("Call channel cleanup failed",error);}}});
  return channel;
 };
 window.joinCall=async function(mode,id=activeChatId,isCaller=true){
  if(!id)throw Error("گفتگوی تماس مشخص نیست.");
  if(activeCallRoom)throw Error("تماس دیگری فعال است.");
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error("برای تماس باید HTTPS و دسترسی Microphone/Camera فعال باشد.");
  await prepareCallRealtimeAuth();const channel=channelFor(id);await callSignalReady[id];
  callSignalChannel=channel;activeCallConversationId=id;status("در حال دریافت دسترسی میکروفون…");
  const videoConstraints=mode==="video"?{facingMode:{ideal:"user"},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}:false;
  const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:videoConstraints});
  const pc=new RTCPeerConnection(rtcConfig);
  state.peers[id]=pc;state.streams[id]=stream;activeCallRoom=pc;
  danyCallMicEnabled=true;danyCallCameraEnabled=mode==="video";
  try{await setCallSpeaker(true,false);}catch(error){state.speakerEnabled=false;console.info("Speaker route is unavailable; using device default:",error.message);}
  stream.getTracks().forEach(track=>pc.addTrack(track,stream));
  if(mode==="video"){
   const local=document.createElement("video");local.autoplay=true;local.muted=true;local.playsInline=true;local.setAttribute("playsinline","");local.srcObject=stream;local.dataset.participant="شما";local.className="dany-webrtc-local-media";
   el("callVideoGrid")?.append(local);state.localVideo=local;local.addEventListener("loadedmetadata",()=>local.play().catch(()=>{}),{once:true});local.play().catch(()=>{});
  }
  pc.onicecandidate=e=>{if(e.candidate)sendIce(id,e.candidate.toJSON()).catch(error=>console.warn("ICE signaling failed",error));};
  pc.ontrack=e=>appendRemote(id,e.track,e.streams?.[0]||null);
  pc.onconnectionstatechange=()=>{
   if(pc.connectionState==="connected")status("تماس برقرار شد؛ صدا و تصویر در حال انتقال است.","success");
   else if(pc.connectionState==="failed")status("اتصال مستقیم برقرار نشد؛ کیفیت اتصال این شبکه برای تماس مستقیم کافی نیست؛ اتصال اینترنت را بررسی کنید.","error");
   else if(pc.connectionState==="disconnected")status("اتصال شبکه قطع شد؛ در حال تلاش برای بازیابی…","error");
  };
  if(isCaller){
   const offer=await pc.createOffer();await pc.setLocalDescription(offer);
   await signal(channel,"rtc-offer",{description:pc.localDescription});
   status("دعوت ارسال شد؛ منتظر پاسخ تماس…","success");
  }else if(!await processQueuedOffer(id,pc))status("تماس پذیرفته شد؛ منتظر برقراری تماس از طرف مخاطب…");
  syncCallControls();
 };
 window.startCall=async function(mode){
  const id=activeChatId;
  if(!id)return say("messageStatus","برای تماس، ابتدا گفتگوی همان کاربر را باز کنید.","error");
  if(activeCallRoom||state.starting[id])return;
  const run=(async()=>{
   activeCallConversationId=id;
   el("chatCallPanel")?.classList.remove("hidden");
   el("chatCallPanel")?.classList.add("dany-call-fullscreen");
   if(el("callVideoGrid"))el("callVideoGrid").innerHTML='<div class="dany-call-placeholder"><div class="dany-call-avatar">DS</div><h2>در حال آماده‌سازی تماس…</h2></div>';
   status("در حال آماده‌سازی تماس…");
   try{
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error("برای تماس باید HTTPS و دسترسی Microphone/Camera فعال باشد.");
    await prepareCallRealtimeAuth();
    const channel=channelFor(id);
    await callSignalReady[id];
    callSignalChannel=channel;
    const sent=await signal(channel,"invite",{mode:mode==="video"?"video":"audio"});
    if(sent!=="ok"&&sent?.status!=="ok")throw Error("دعوت تماس ارسال نشد.");
    startDanyTone("outgoing");
    // Push is a best-effort background notification. It must never block the live Realtime call.
    Promise.resolve().then(()=>db.functions.invoke("send-call-push",{body:{conversation_id:id,mode}}))
     .then(result=>{if(result?.error)console.warn("Call push unavailable; Realtime invite remains active:",result.error.message);})
     .catch(error=>console.warn("Call push unavailable; Realtime invite remains active:",error));
    await joinCall(mode,id,true);
   }catch(error){
    removePeer(id);syncCallControls();
    const message=error?.name==="NotAllowedError"?"اجازه Microphone یا Camera داده نشده است.":error?.message||String(error);
    if(el("callVideoGrid"))el("callVideoGrid").textContent="تماس آغاز نشد: "+message;
    status("شروع تماس ناموفق بود: "+message,"error");
   }
  })();
  state.starting[id]=run;
  try{await run;}finally{if(state.starting[id]===run)delete state.starting[id];}
 };
 window.acceptIncomingCall=async function(){
  const pending=danyPendingIncomingCall;if(!pending)return;
  stopDanyRingtone();clearTimeout(pending.timeout);el("danyIncomingCall")?.classList.add("hidden");danyPendingIncomingCall=null;
  try{
   const peer=pending.peer||{id:pending.from,display_name:"گفتگو"};
   page("messages");await openChat(pending.conversationId,peer);
   el("chatCallPanel")?.classList.remove("hidden");
   el("chatCallPanel")?.classList.add("dany-call-fullscreen");
   if(el("callVideoGrid"))el("callVideoGrid").innerHTML='<div class="dany-call-placeholder"><div class="dany-call-avatar">DS</div><h2>در حال اتصال به تماس ورودی…</h2></div>';
   activeCallConversationId=pending.conversationId;callSignalChannel=callSignalChannels[pending.conversationId]||pending.channel;
   await signal(callSignalChannel,"accept",{mode:pending.mode});
   await joinCall(pending.mode,pending.conversationId,false);
  }catch(error){
   removePeer(pending.conversationId);
   danyCallMicEnabled=false;danyCallCameraEnabled=false;
   if(el("callVideoGrid"))el("callVideoGrid").innerHTML="";
   syncCallControls();
   status("پاسخ به تماس ناموفق بود: "+(error?.message||String(error)),"error");
  }
 };
 window.declineIncomingCall=async function(missed=false){
  const pending=danyPendingIncomingCall;if(!pending)return;
  stopDanyRingtone();clearTimeout(pending.timeout);el("danyIncomingCall")?.classList.add("hidden");danyPendingIncomingCall=null;
  try{await signal(pending.channel,"decline",{missed});}catch(error){console.warn("Decline signal failed",error);}
 };
 window.syncCallControls=function(){
  const mic=el("callMicToggle"),camera=el("callCameraToggle"),speaker=el("callSpeakerToggle"),stream=state.streams[activeCallConversationId];
  if(mic){mic.disabled=!stream;mic.querySelector("span").textContent=danyCallMicEnabled?"🎙️":"🔇";mic.querySelector("small").textContent=danyCallMicEnabled?"میکروفون روشن":"میکروفون خاموش";mic.setAttribute("aria-pressed",String(danyCallMicEnabled));}
  if(camera){camera.disabled=!stream?.getVideoTracks().length;camera.querySelector("span").textContent=danyCallCameraEnabled?"📹":"🚫";camera.querySelector("small").textContent=danyCallCameraEnabled?"دوربین روشن":"دوربین خاموش";camera.setAttribute("aria-pressed",String(danyCallCameraEnabled));}
  if(speaker){speaker.disabled=!stream;speaker.querySelector("span").textContent=state.speakerEnabled?"🔊":"📢";speaker.querySelector("small").textContent=state.speakerEnabled?"بلندگو روشن":"بلندگو خاموش";speaker.setAttribute("aria-pressed",String(state.speakerEnabled));}
 };
 window.toggleCallMicrophone=async function(){
  const stream=state.streams[activeCallConversationId];if(!stream)return;
  danyCallMicEnabled=!danyCallMicEnabled;stream.getAudioTracks().forEach(t=>t.enabled=danyCallMicEnabled);syncCallControls();
 };
 window.toggleCallSpeaker=async function(){
  const stream=state.streams[activeCallConversationId];if(!stream)return;
  try{await setCallSpeaker(!state.speakerEnabled,true);}catch(error){status(error?.message||"تغییر خروجی صدا انجام نشد.","error");}
 };
 window.toggleCallCamera=async function(){
  const stream=state.streams[activeCallConversationId];if(!stream)return;
  danyCallCameraEnabled=!danyCallCameraEnabled;stream.getVideoTracks().forEach(t=>t.enabled=danyCallCameraEnabled);syncCallControls();
 };
 window.hangupCall=async function(notify=true){
  const id=activeCallConversationId;stopDanyRingtone();
  if(danyPendingIncomingCall){clearTimeout(danyPendingIncomingCall.timeout);danyPendingIncomingCall=null;el("danyIncomingCall")?.classList.add("hidden");}
  if(notify&&callSignalChannel)try{await signal(callSignalChannel,"end",{});}catch(error){console.warn("Call end signal failed",error);}
  removePeer(id);danyCallMicEnabled=false;danyCallCameraEnabled=false;
  if(el("callVideoGrid"))el("callVideoGrid").innerHTML="";
  syncCallControls();el("chatCallPanel")?.classList.remove("dany-call-fullscreen");el("chatCallPanel")?.classList.add("hidden");
 };
 window.addEventListener("beforeunload",()=>{if(activeCallConversationId)removePeer(activeCallConversationId);});
})();
