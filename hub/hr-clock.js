'use strict';
const attendanceKey='oonjai.hr.clock.receipt';
let capture=null;

function clockStatus(row){
 const key={'Not yet clocked in':'notClocked','Currently clocked in':'clockedIn','Clocked out':'clockedOut','Incomplete attendance':'incomplete'}[row?.status];
 return key?tr(key):(row?.status||'—');
}
function clockTime(value){
 if(!value)return '—';
 return new Intl.DateTimeFormat(language==='lo'?'lo-LA':'en-GB',{timeZone:'Asia/Vientiane',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(value));
}
function elapsed(seconds){
 if(seconds==null)return '—';
 const whole=Math.floor(seconds);
 return [Math.floor(whole/3600),Math.floor(whole/60)%60,whole%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function clockFields(row){
 return [['clockIn',clockTime(row.clockIn)],['clockOut',clockTime(row.clockOut)],['duration',elapsed(row.durationSeconds)],['status',clockStatus(row)]];
}
function clearReceipt(){sessionStorage.removeItem(attendanceKey)}
function readReceipt(id){
 try{const item=JSON.parse(sessionStorage.getItem(attendanceKey));if(item?.employee===id)return item;}catch{}
 clearReceipt();return null;
}
function activeClock(c){return capture===c&&c.token===saved()&&c.epoch===generation}
function stopCamera(c){
 c.stream?.getTracks().forEach(track=>track.stop());c.stream=null;
 if(c.video)c.video.srcObject=null;
}
function discardEvidence(c){
 if(c.watch!=null)navigator.geolocation.clearWatch(c.watch);
 c.watch=null;stopCamera(c);
 if(c.previewUrl)URL.revokeObjectURL(c.previewUrl);
 c.previewUrl=null;c.blob=null;c.gps=null;
}
function stopClock(){
 const c=capture;if(!c)return;
 capture=null;discardEvidence(c);c.abort?.abort();
 if(c.ticket&&!c.sent)call('clockCancel',c.token,{data:{submission:c.submission}}).catch(()=>{});
}
function clockError(c,err){
 if(!activeClock(c))return;
 if(err.status===401||err.status===403){clearReceipt();localStorage.removeItem(key);login(failure(err));return;}
 const type=c.type;
 resetView('clockError');element('h2',tr(type==='clock-in'?'clockIn':'clockOut'));
 notice.textContent=failure(err);
 action('retry',()=>clockStart(type));action('cancel',()=>openPage('dashboard'));
}
function clockStart(type){
 if(!employee||saved()!==sessionToken)return restore();
 resetView('capture');
 const c=capture={type,epoch:generation,token:sessionToken,submission:crypto.randomUUID(),watch:null};
 const title=type==='clock-in'?'clockIn':'clockOut';
 label(element('h2',''),title);element('p',employee.name);
 label(element('p',''),'captureNotice');
 const next=action('continue',async()=>{
   if(next.disabled)return;
   next.disabled=true;
   try{
     notice.textContent=tr('loading');
     const ticket=await call('clockBegin',c.token,{data:{submission:c.submission,type:c.type}});
     if(!activeClock(c)){call('clockCancel',c.token,{data:{submission:c.submission}}).catch(()=>{});return;}
     if(ticket.submission!==c.submission||ticket.type!==c.type||!ticket.eventId)throw Error(tr('registrationFailed'));
     c.ticket=ticket;view.replaceChildren();notice.replaceChildren();
     label(element('h2',''),title);element('p',employee.name);
     const gpsLine=label(element('p',''),'gpsSearching');action('cancel',()=>openPage('dashboard'));
     c.gps=await clockLocation(c);
     if(!activeClock(c))return;
     label(gpsLine,'gpsRecorded');
     await cameraPanel(c);
   }catch(err){clockError(c,err)}
 });
 action('cancel',()=>openPage('dashboard'));
}
function clockLocation(c){
 return new Promise((resolve,reject)=>{
   if(!isSecureContext || !navigator.geolocation)return reject(Error(tr('gpsUnavailable')));
   c.watch=navigator.geolocation.watchPosition(position=>{
     if(!activeClock(c))return;
     navigator.geolocation.clearWatch(c.watch);c.watch=null;
     const {latitude:lat,longitude:lon,accuracy}=position.coords;
     if(![lat,lon,accuracy,position.timestamp].every(Number.isFinite)||accuracy<0)return reject(Error(tr('gpsUnavailable')));
     resolve({lat,lon,accuracy,acquired:new Date(position.timestamp).toISOString()});
   },err=>{
     if(c.watch!=null)navigator.geolocation.clearWatch(c.watch);c.watch=null;
     reject(Error(tr(err.code===1?'gpsDenied':'gpsUnavailable')));
   },{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 });
}
async function frontCamera(c){
 const media=navigator.mediaDevices;
 if(!media?.getSupportedConstraints?.().facingMode||!media.getUserMedia)throw Error(tr('frontUnavailable'));
 let stream;
 try{stream=await media.getUserMedia({audio:false,video:{facingMode:{exact:'user'},width:{ideal:720},height:{ideal:720}}});}
 catch(err){throw Error(tr(err.name==='NotAllowedError'||err.name==='SecurityError'?'cameraDenied':'frontUnavailable'))}
 const track=stream.getVideoTracks()[0],direction=track?.getSettings?.().facingMode;
 if(!activeClock(c)||!track||(direction&&direction!=='user')){
   stream.getTracks().forEach(t=>t.stop());throw Error(tr('frontUnavailable'));
 }
 c.stream=stream;c.video.srcObject=stream;await c.video.play();
}
async function compressSelfie(video){
 const size=Math.min(video.videoWidth,video.videoHeight);
 if(!size)throw Error(tr('compressionFailed'));
 const canvas=document.createElement('canvas');canvas.width=canvas.height=480;
 try{
   const ctx=canvas.getContext('2d');
   ctx.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,480,480);
   const encode=(type,quality)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
   for(const type of ['image/webp','image/jpeg']){
     let blob=await encode(type,0.78);
     if(!blob||blob.type!==type)continue;
     if(blob.size>50*1024){
       const smaller=await encode(type,0.75);
       if(smaller?.type===type&&smaller.size<blob.size)blob=smaller;
     }
     if(blob.size>0&&blob.size<=96*1024)return blob;
   }
   throw Error();
 }catch{throw Error(tr('compressionFailed'))}
 finally{canvas.width=canvas.height=0}
}
async function cameraPanel(c){
 view.replaceChildren();label(element('h2',''),c.type==='clock-in'?'clockIn':'clockOut');element('p',employee.name);
 label(element('p',''),'gpsRecorded');
 const frame=element('div','');frame.className='selfie-frame';
 c.video=element('video','',frame);c.video.playsInline=true;c.video.muted=true;c.video.autoplay=true;
 const photo=element('img','',frame);photo.alt=tr('previewPhoto');photo.hidden=true;
 const buttons=element('div','');buttons.className='hr-actions';
 const take=action('capture',async()=>{
   if(take.disabled)return;take.disabled=true;
   try{
     const blob=await compressSelfie(c.video);if(!activeClock(c))return;
     c.blob=blob;c.previewUrl=URL.createObjectURL(blob);photo.src=c.previewUrl;photo.hidden=false;
     stopCamera(c);c.video.hidden=true;take.hidden=true;retake.hidden=confirm.hidden=false;
   }catch(err){clockError(c,err)}
 },buttons);
 const retake=action('retake',async()=>{
   if(retake.disabled)return;retake.disabled=true;
   confirm.hidden=retake.hidden=true;take.hidden=false;take.disabled=true;photo.hidden=true;photo.removeAttribute('src');
   URL.revokeObjectURL(c.previewUrl);c.previewUrl=null;c.blob=null;c.video.hidden=false;
   try{await frontCamera(c);if(activeClock(c))take.disabled=false}catch(err){clockError(c,err)}
   retake.disabled=false;
 },buttons);
 const confirm=action('confirmAttendance',()=>clockSubmit(c,buttons),buttons);
 action('cancel',()=>openPage('dashboard'),buttons);
 retake.hidden=confirm.hidden=true;take.disabled=true;
 await frontCamera(c);if(activeClock(c))take.disabled=false;
}
async function clockSubmit(c,buttons){
 if(c.sent||!c.gps||!c.blob||!activeClock(c))return;
 c.sent=true;buttons.querySelectorAll('button').forEach(b=>b.disabled=true);
 c.abort=new AbortController();
 sessionStorage.setItem(attendanceKey,JSON.stringify({employee:employee.id,submission:c.submission,type:c.type}));
 notice.textContent=tr('sending');
 try{
   const meta={submission:c.submission,eventId:c.ticket.eventId,...c.gps};
   const request=fetch(endpoint+'?action=clockSubmit',{method:'POST',credentials:'omit',cache:'no-store',signal:c.abort.signal,
     headers:{Authorization:'Bearer '+c.token,'Content-Type':c.blob.type,'X-Attendance':JSON.stringify(meta)},body:c.blob});
   discardEvidence(c);
   const response=await request;
   const result=await response.json();
   if(!response.ok)throw Object.assign(Error(result.error||tr('registrationFailed')),{status:response.status});
   if(!activeClock(c))return;
   await showClockReceipt(result,c.submission);
 }catch(err){
   if(!activeClock(c))return;
   if(err.status===401||err.status===403)return clockError(c,err);
   const pending=readReceipt(employee.id);
   resetView('clockRecovery');
   notice.textContent=failure(err)+' '+tr('verifyBeforeRetry');
   action('retry',()=>recoverClock(pending));action('dashboard',()=>openPage('dashboard'));
 }
}
async function recoverClock(item){
 if(!item||item.employee!==employee?.id||sessionToken!==saved())return restore();
 const token=sessionToken;
 resetView('clockRecovery');const epoch=generation;notice.textContent=tr('checking');
 try{
   const result=await call('clockReceipt',token,{data:{submission:item.submission}});
   if(epoch!==generation||token!==saved())return;
   if(result.registered)return await showClockReceipt(result,item.submission);
   const cancelled=await call('clockCancel',token,{data:{submission:item.submission}});
   if(epoch!==generation||token!==saved())return;
   if(cancelled.registered)return await showClockReceipt(cancelled,item.submission);
   clearReceipt();clockStart(item.type);
 }catch(err){
   if(epoch!==generation||token!==saved())return;
   if(err.status===401||err.status===403){clearReceipt();localStorage.removeItem(key);login(failure(err));return;}
   retry(err,()=>recoverClock(item));
 }
}
async function showClockReceipt(result,submission){
 if(result?.registered!==true||result.submission!==submission||!result.clockIn)throw Error(tr('registrationFailed'));
 clearReceipt();const token=saved(),issuer=employee?.id;
 await openPage('dashboard');
 if(saved()!==token||employee?.id!==issuer||page!=='dashboard')return;
 const box=document.createElement('section');box.className='clock-confirmed';view.prepend(box);
 label(element('h2','',box),'attendanceSaved');element('strong',result.name,box);
 pairs([['date',date(result.date)],...clockFields(result).filter(([k])=>result.clockOut||!['clockOut','duration'].includes(k))],box);
 label(element('p','',box),'evidenceSaved');
}

const attendanceText=(en,lo)=>language==='lo'?lo:en;
async function locationClockIn(){
 const tappedAt=new Date().toISOString();
 if(!employee||saved()!==sessionToken)return restore();
 resetView('location');
 const c=capture={type:'clock-in',epoch:generation,token:saved(),watch:null};
 notice.textContent=tr('gpsSearching');
 const receiptKey='oonjai.hr.location.'+employee.id;
 try{
  const previous=sessionStorage.getItem(receiptKey);
  let attempt=previous?.startsWith('{')?JSON.parse(previous):null;
  if(!attempt){
   const gps=await clockLocation(c);
   if(!activeClock(c))return;
   attempt={kind:'clock-in',submission:previous||crypto.randomUUID(),tappedAt,...gps};
   sessionStorage.setItem(receiptKey,JSON.stringify(attempt));
  }
  notice.textContent=tr('sending');
  const result=await call('locationClock',c.token,{data:attempt});
  if(!activeClock(c))return;
  sessionStorage.removeItem(receiptKey);
  const token=c.token;
  await openPage('dashboard');
  if(saved()===token&&page==='dashboard')notice.textContent=result.status==='approved'?tr('clockedIn'):attendanceText('Outside the 500 m radius · Pending approval','ຢູ່ນອກລັດສະໝີ 500 ແມັດ · ລໍຖ້າອະນຸມັດ');
 }catch(err){
  if(!activeClock(c))return;
  if(err.status===409)sessionStorage.removeItem(receiptKey);
  notice.textContent=failure(err);action('retry',locationClockIn);action('dashboard',()=>openPage('dashboard'));
 }
}
function missedClockRequest(){
 resetView('correction');const epoch=generation,token=saved(),id=crypto.randomUUID();
 element('h2',attendanceText('Request a clock-in correction','ຂໍແກ້ໄຂເວລາເຂົ້າວຽກ'));
 const form=element('form',''),labelTime=element('label',attendanceText('Actual arrival (Laos time)','ເວລາມາຮອດ (ເວລາລາວ)'),form);
 const when=element('input','',labelTime);when.type='datetime-local';when.required=true;
 const reason=element('textarea','',element('label',attendanceText('Reason','ເຫດຜົນ'),form));reason.required=true;reason.maxLength=500;
 const submit=element('button',attendanceText('Submit for approval','ສົ່ງເພື່ອຂໍອະນຸມັດ'),form);submit.type='submit';
 action('cancel',()=>openPage('dashboard'));
 form.onsubmit=async e=>{e.preventDefault();if(submit.disabled||pending)return;submit.disabled=true;pending=true;
  try{await call('locationClock',token,{data:{kind:'correction',submission:id,requested:when.value+':00+07:00',reason:reason.value.trim()}});
   if(epoch!==generation||saved()!==token)return;
   await openPage('dashboard');if(saved()===token&&page==='dashboard')notice.textContent=attendanceText('Correction pending approval','ລໍຖ້າອະນຸມັດການແກ້ໄຂ');
  }catch(err){if(epoch===generation){submit.disabled=false;notice.textContent=failure(err)}}finally{if(epoch===generation)pending=false}
 };
}
