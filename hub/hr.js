'use strict';
const endpoint='https://nhjsesfhapnjtwlxvirm.supabase.co/functions/v1/employee-hr';
const key='oonjai.hr.session.v2';
const $=s=>document.querySelector(s), view=$('#view'), notice=$('#notice');
let sessionToken='',expiryTimer;
let generation=0, employee=null, page='', month='', requestKey='', pending=false;
const enteredWithPreviousPage=history.length>1||!!document.referrer;
const routes=new Set(['dashboard','attendance','leaveHistory','leave','profile']);
let navigationSession='', navigationId=0, navigationDepth=0, activeNavigationState=null;
const navigationViews=new Map();
function resetNavigation(){
 navigationSession=crypto.randomUUID();navigationId=0;navigationDepth=0;navigationViews.clear();
 activeNavigationState={hr:navigationSession,id:0,depth:0,route:'dashboard'};
 history.replaceState(activeNavigationState,'');
}
function rememberView(){
 const state=activeNavigationState;
 if(!routes.has(page)||state?.hr!==navigationSession)return;
 const form=view.querySelector('form');
 const fields=page==='leave'&&!pending&&form?[...form.elements].filter(f=>f.name&&!f.readOnly).map(f=>[f.name,f.value]):null;
 navigationViews.set(state.id,{month,scroll:window.scrollY,details:[...view.querySelectorAll('details')].map(d=>d.open),
   fields,requestKey:fields?requestKey:null,profile:page==='profile'&&!pending?form?.hrSnapshot?.():null});
}
function trackView(name,mode){
 if(mode==='pop'){activeNavigationState=history.state;return;}
 if(!navigationSession)resetNavigation();
 const current=history.state;
 if(current?.hr!==navigationSession)resetNavigation();
 const route=routes.has(name)?name:'dashboard';
 if(!page||page==='login'||name===page||(name==='dashboard'&&mode!=='push')||!routes.has(page)){
   if(name==='dashboard'&&page!=='dashboard')navigationViews.delete(history.state.id);
   history.replaceState({hr:navigationSession,id:history.state.id,depth:navigationDepth,route},'');
 }else{
   rememberView();
   navigationDepth++;
   history.pushState({hr:navigationSession,id:++navigationId,depth:navigationDepth,route},'');
 }
 activeNavigationState=history.state;
}
function goBack(){
 if(pending||capture?.sent)return;
 if(navigationDepth>0){rememberView();history.back();return;}
 if(page!=='dashboard'&&page!=='login'&&employee){openPage('dashboard');return;}
 // At the first HR screen, return to the page that opened the portal.
 // Direct entry has no previous screen, so provide the Hub as a fallback.
 if(window.navigation?.canGoBack??enteredWithPreviousPage)history.back();
 else location.assign('./');
}
window.addEventListener('popstate',e=>{
 const state=e.state;
 if(!saved()||saved().startsWith('retired:'))return login();
 if(!employee||state?.hr!==navigationSession){resetNavigation();return openPage('dashboard','pop');}
 rememberView();navigationDepth=state.depth;
 const previous=navigationViews.get(state.id);
 if(previous?.month)month=previous.month;
 openPage(routes.has(state.route)?state.route:'dashboard','pop',previous);
});
function updateNavigation(){
 const signed=!!employee;
 document.body.classList.toggle('hr-signed',signed);
 $('#sidebar').hidden=!signed;
 $('#account').hidden=!signed;
 for(const button of document.querySelectorAll('[data-route]')){
   const active=button.dataset.route===page;
   button.classList.toggle('active',active);
   if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 }
}
function updateBackLabel(){
 $('#back-label').textContent=language==='lo'?'ກັບຄືນ':'Back';
 const correction=view.querySelector('[data-correction-label]');
 if(correction)correction.textContent=attendanceText('Request clock-in correction','ຂໍແກ້ໄຂເວລາເຂົ້າວຽກ');
 const status=view.querySelector('[data-clock-status]');
 if(status&&employee)status.textContent=clockStatus(employee.clock);
}
window.addEventListener('translated',updateBackLabel);
function element(tag,text,parent=view){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function label(node,k){node.dataset.t=k;node.textContent=tr(k);return node}
function action(k,fn,parent=view){const b=label(element('button','',parent),k);b.type='button';b.onclick=fn;return b}
function template(id){view.append($(id).content.cloneNode(true));translate()}
function saved(){return localStorage.getItem(key)||''}
function clear(){
 stopClock();clearTimeout(expiryTimer);sessionToken='';generation++;view.querySelectorAll('form').forEach(f=>f.reset());view.replaceChildren();notice.replaceChildren();
 employee=null;pending=false;requestKey='';month='';page='';resetNavigation();updateNavigation();
}
function resetView(name,mode){trackView(name,mode);stopClock();generation++;view.replaceChildren();notice.replaceChildren();page=name;view.dataset.page=name;updateNavigation();}
async function call(op,token,params={}){
 const response=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',
   headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action:op,...params})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(data.error||'HR data could not be retrieved.'),{status:response.status});
 return data;
}
function failure(e){return e instanceof TypeError?'Connection failed. Check your internet connection and retry.':e.message}
function retry(e,fn){notice.textContent=failure(e)+' ';action('retry',fn,notice)}
function login(message=''){
 clearReceipt();clear();page='login';view.dataset.page=page;template('#login');notice.textContent=message;
 const form=view.querySelector('form'),f=form.elements;
 form.querySelector('[data-show]').onclick=e=>{const reveal=f.password.type==='password';f.password.type=reveal?'text':'password';label(e.currentTarget,reveal?'hide':'show')};
 form.onsubmit=async e=>{
   e.preventDefault();if(pending)return;pending=true;const epoch=generation;
   form.querySelector('.primary').disabled=true;notice.textContent=tr('loading');
   try{
     const result=await call('login','',{email:f.email.value.trim(),password:f.password.value});
     if(epoch!==generation||saved()){await call('logout',result.token);return}
     localStorage.setItem(key,result.token);form.reset();await openPage('dashboard');
   }catch(err){if(epoch===generation){notice.textContent=err.status===401?'Incorrect email or password, or the account is unconfigured, suspended or disabled. Contact HR if you need access.':failure(err);f.password.value='';f.password.focus()}}
   finally{if(epoch===generation){pending=false;form.querySelector('.primary').disabled=false}}
 };
}
async function logout(){
 const old=saved();clearReceipt();clear();if(!old)return login();
 const token=old.replace(/^retired:/,'');const retired='retired:'+token;
 localStorage.setItem(key,retired);notice.textContent=tr('loading');
 try{await call('logout',token);if(saved()===retired){localStorage.removeItem(key);login()}}
 catch(err){if(saved()===retired)retry(err,logout)}
}
function restore(){clear();const token=saved();if(!token)return login();if(token.startsWith('retired:'))return logout();return openPage('dashboard')}
function date(value){return value?new Intl.DateTimeFormat(language==='lo'?'lo-LA':'en-GB',{timeZone:'Asia/Vientiane',dateStyle:'medium'}).format(new Date(value.length===10?value+'T05:00:00Z':value)):'—'}
function pairs(items,parent=view){const list=element('dl','',parent);for(const [k,v] of items){label(element('dt','',list),k);element('dd',v??'—',list)}}
function mark(row){
 if(!row)return tr('notRecorded');
 const raw=(row.mark||'').trim();
 if(row.label||row.leaveType)return row.label||row.leaveType;
 if(raw && Number.isFinite(Number(raw)))return Number(raw)===0?'Present':raw+' min late';
 return raw||tr('notRecorded');
}
function dashboard(data){
 employee=data;sessionToken=saved();clearTimeout(expiryTimer);
 const remaining=Date.parse(data.expiresAt)-Date.parse(data.serverNow);
 if(remaining>0&&remaining<2147483500)expiryTimer=setTimeout(()=>{if(saved()===sessionToken)restore()},remaining+100);
 updateNavigation();
 const dashboard=element('div','');dashboard.className='hr-dashboard';
 const identity=element('section','',dashboard);identity.className='hr-identity';
 const avatar=element('div','',identity);avatar.className='hr-avatar';
 if(profileImage(data.profilePhoto)){const photo=element('img','',avatar);photo.src=data.profilePhoto;photo.alt=profileText('photo');}
 else avatar.textContent=(data.profileName||data.name||'').trim().split(/\s+/).slice(-2).map(n=>n[0]?.toUpperCase()).join('');
 const info=element('div','',identity);info.className='hr-identity-info';
 element('h2',data.profileName||data.name,info);
 pairs([['position',data.position],['code',data.code]],info);
 const profileButton=profileLabel(element('button','',identity),'profile');profileButton.type='button';profileButton.className='hr-profile-link';profileButton.onclick=()=>openPage('profile');
 if(!data.profileComplete){const prompt=profileLabel(element('p','',identity),'pleaseComplete');prompt.className='hr-profile-prompt';}
 const today=element('section','',dashboard);today.className='hr-today';
 const overview=element('div','',today);overview.className='hr-today-overview';
 const dateBox=element('div','',overview);label(element('h2','',dateBox),'today');element('p',date(data.today),dateBox).className='hr-date';
 const state=element('div','',overview);state.className='hr-status';label(element('span','',state),'attendanceStatus');element('strong',clockStatus(data.clock),state).dataset.clockStatus='';
 if(data.clock?.incompleteDate)element('p',tr('incomplete')+' · '+date(data.clock.incompleteDate),today);
 const buttons=element('div','',today);buttons.className='hr-actions hr-clock-actions';
 const receipt=readReceipt(data.id);
 if(receipt)action('checkSubmission',()=>recoverClock(receipt),buttons).classList.add('hr-receipt');
 const status=data.clock?.status;
 const clockIn=action('clockIn',locationClockIn,buttons);clockIn.classList.add('hr-clock-primary');clockIn.disabled=!!receipt||!['Not yet clocked in','Incomplete attendance'].includes(status);
 action('clockOut',()=>clockStart('clock-out'),buttons).disabled=!!receipt||status!=='Currently clocked in';
 const correction=element('button',attendanceText('Request clock-in correction','ຂໍແກ້ໄຂເວລາເຂົ້າວຽກ'),buttons);correction.type='button';correction.dataset.correctionLabel='';correction.onclick=missedClockRequest;
 action('requestLeave',()=>openPage('leave'),buttons);
 if(data.attendance)element('p',tr('manualMark')+' · '+mark(data.attendance),today);
 const mobile=element('nav','',dashboard);mobile.className='hr-mobile-links';
 action('attendance',()=>openPage('attendance'),mobile);action('leaveHistory',()=>openPage('leaveHistory'),mobile);
}
function balances(data){
 const box=element('details','');box.open=true;label(element('summary','',box),'balances');
 pairs(Object.entries(data.balances),box);if(data.probationary)label(element('p','',box),'probation');
}
function historyPage(data){
 label(element('h2',''),'leaveHistory');balances(data);
 if(!data.history.length)label(element('p',''),'empty');
 for(const row of data.history){const box=element('article','');box.className='record';
   element('strong',(words[row.kind]?tr(row.kind):row.kind)+' · '+row.status,box);
   element('p',date(row.from)+' – '+date(row.to),box);pairs([['count',row.days],['submitted',date(row.submitted)]],box);
   if(row.comments)element('p',row.comments,box);
 }
}
function attendancePage(rows){
 label(element('h2',''),'attendance');const l=element('label','');label(element('span','',l),'month');
 const input=element('input','',l);input.type='month';input.value=month;input.onchange=()=>{if(input.value){month=input.value;openPage('attendance')}};
 if(!rows.length)label(element('p',''),'empty');
 for(const row of rows){
   const box=element('article','');box.className='record';element('strong',date(row.date),box);
   if(row.clockIn||row.clockOut)pairs(clockFields(row),box);
   if(row.mark!=null||row.label||row.leaveType)element('p',tr('manualMark')+' · '+mark(row),box);
 }
}
function leavePage(data){
 label(element('h2',''),'requestLeave');balances(data);template('#request');
 const form=$('#leave'),f=form.elements;f.namedItem('name').value=employee.name;f.code.value=employee.code||'';
 requestKey=crypto.randomUUID();
 form.oninput=()=>{requestKey=crypto.randomUUID();notice.textContent='';f.to.min=f.from.value;
   $('#days').textContent=f.from.value&&f.to.value&&f.to.value>=f.from.value?String(1+(Date.parse(f.to.value)-Date.parse(f.from.value))/86400000):'—'};
 form.onsubmit=async e=>{
   e.preventDefault();if(sessionToken!==saved())return restore();if(pending)return;pending=true;
   const epoch=generation,token=sessionToken,id=requestKey;
   const data={key:id,kind:f.kind.value,from:f.from.value,to:f.to.value,reason:f.reason.value.trim(),
     details:{timeOff459:f.timeOff.value.trim(),coverage459:f.coverage.value,enoughTime459:f.enoughTime.value,employeeDate459:f.employeeDate.value}};
   Array.from(f).forEach(el=>el.disabled=true);notice.textContent=tr('sending');
   try{
     const reply=await call('submit',token,{data});
     if(epoch!==generation||saved()!==token)return;
     if(reply.receipt!==id)throw Error('HR could not confirm this request. Retry to check it.');
     await openPage('dashboard');if(saved()===token&&page==='dashboard')notice.textContent=tr('confirmed');
   }catch(err){if(epoch===generation&&saved()===token){if(err.status===401){localStorage.removeItem(key);login(err.message)}else notice.textContent=failure(err)+' '+tr('error')}}
   finally{if(epoch===generation){pending=false;Array.from(f).forEach(el=>el.disabled=false)}}
 };
}
async function openPage(name,mode,previous){
 if(!saved()||saved().startsWith('retired:')||(employee&&sessionToken!==saved()))return restore();
 resetView(name,mode);pending=false;notice.textContent=tr('loading');const epoch=generation,token=saved();
 if(name==='attendance'&&!month)month=employee.today.slice(0,7);
 try{
   const data=await call(name,token,name==='attendance'?{data:{month:month+'-01'}}:{});
   if(epoch!==generation||saved()!==token)return;
   notice.textContent='';({dashboard,leave:leavePage,leaveHistory:historyPage,attendance:attendancePage,profile:profilePage})[name](data);
   if(previous){
     const form=view.querySelector('form');
     if(name==='leave'&&previous.fields&&form){
       for(const [field,value] of previous.fields){const input=form.elements.namedItem(field);if(input)input.value=value;}
       form.oninput();
       requestKey=previous.requestKey||requestKey;
     }
     if(name==='profile'&&previous.profile)form?.hrRestore?.(previous.profile);
     view.querySelectorAll('details').forEach((d,i)=>{if(previous.details[i]!==undefined)d.open=previous.details[i]});
     window.scrollTo(0,previous.scroll);
   }else window.scrollTo(0,0);
 }catch(err){if(epoch!==generation||saved()!==token)return;
   if(err.status===401){localStorage.removeItem(key);login(err.message)}else retry(err,()=>openPage(name))}
}
$('#back').onclick=goBack;$('#out').onclick=$('#switch').onclick=logout;
document.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{if(!pending&&b.dataset.route!==page)openPage(b.dataset.route,'push')});
updateBackLabel();
window.addEventListener('storage',e=>{if(e.key===key||e.key===null){clearReceipt();restore()}});
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',restore);
document.addEventListener('visibilitychange',()=>{
 document.body.classList.toggle('private-hidden',document.hidden);
 if(document.hidden&&capture){resetView('captureInterrupted');return;}
 if(!document.hidden&&page==='captureInterrupted'){openPage('dashboard');return;}
 if(!document.hidden&&employee){
   const epoch=generation,token=saved();document.body.classList.add('private-hidden');
   call('me',token).then(data=>{if(epoch===generation&&saved()===token&&data.id!==employee?.id)restore()})
     .catch(err=>{if(epoch===generation){if(err.status===401&&saved()===token)localStorage.removeItem(key);restore()}})
     .finally(()=>{if(!document.hidden)document.body.classList.remove('private-hidden')});
 }
});
