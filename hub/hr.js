'use strict';
const endpoint='https://nhjsesfhapnjtwlxvirm.supabase.co/functions/v1/employee-hr';
const key='oonjai.hr.session.v2';
const $=s=>document.querySelector(s), view=$('#view'), notice=$('#notice');
let sessionToken='',expiryTimer;
let generation=0, employee=null, page='', month='', requestKey='', pending=false;
function element(tag,text,parent=view){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function label(node,k){node.dataset.t=k;node.textContent=tr(k);return node}
function action(k,fn,parent=view){const b=label(element('button','',parent),k);b.type='button';b.onclick=fn;return b}
function template(id){view.append($(id).content.cloneNode(true));translate()}
function saved(){return localStorage.getItem(key)||''}
function clear(){
 stopClock();clearTimeout(expiryTimer);sessionToken='';generation++;view.querySelectorAll('form').forEach(f=>f.reset());view.replaceChildren();notice.replaceChildren();
 employee=null;pending=false;requestKey='';month='';page='';$('#account').hidden=$('#home').hidden=true;
}
function resetView(name){stopClock();generation++;view.replaceChildren();notice.replaceChildren();page=name;$('#account').hidden=!saved()||saved().startsWith('retired:');$('#home').hidden=!employee||name==='dashboard'}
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
 clearReceipt();clear();page='login';template('#login');notice.textContent=message;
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
 $('#account').hidden=false;profileHeader(data);
 element('h2',data.profileName||data.name);
 const profileButton=element('button',profileText('profile'));profileButton.type='button';profileButton.onclick=()=>openPage('profile');profileButton.dataset.profileLabel='profile';
 if(!data.profileComplete){const prompt=element('p',profileText('pleaseComplete'));prompt.dataset.profileLabel='pleaseComplete';}
 pairs([['code',data.code],['position',data.position],['today',date(data.today)],['attendanceStatus',clockStatus(data.clock)]]);
 if(data.clock?.incompleteDate)element('p',tr('incomplete')+' · '+date(data.clock.incompleteDate));
 const buttons=element('div','');buttons.className='hr-actions';
 const receipt=readReceipt(data.id);
 if(receipt)action('checkSubmission',()=>recoverClock(receipt),buttons);
 const status=data.clock?.status;
 action('clockIn',locationClockIn,buttons).disabled=!!receipt||!['Not yet clocked in','Incomplete attendance'].includes(status);
 const correction=element('button',attendanceText('Request clock-in correction','ຂໍແກ້ໄຂເວລາເຂົ້າວຽກ'),buttons);correction.onclick=missedClockRequest;
 action('clockOut',()=>clockStart('clock-out'),buttons).disabled=!!receipt||status!=='Currently clocked in';
 for(const [k,op] of [['requestLeave','leave'],['attendance','attendance'],['leaveHistory','leaveHistory']])action(k,()=>openPage(op),buttons);
 if(data.attendance)element('p',tr('manualMark')+' · '+mark(data.attendance));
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
async function openPage(name){
 if(!saved()||saved().startsWith('retired:')||(employee&&sessionToken!==saved()))return restore();
 resetView(name);pending=false;notice.textContent=tr('loading');const epoch=generation,token=saved();
 if(name==='attendance'&&!month)month=employee.today.slice(0,7);
 try{
   const data=await call(name,token,name==='attendance'?{data:{month:month+'-01'}}:{});
   if(epoch!==generation||saved()!==token)return;
   notice.textContent='';({dashboard,leave:leavePage,leaveHistory:historyPage,attendance:attendancePage,profile:profilePage})[name](data);
 }catch(err){if(epoch!==generation||saved()!==token)return;
   if(err.status===401){localStorage.removeItem(key);login(err.message)}else retry(err,()=>openPage(name))}
}
$('#home').onclick=()=>openPage('dashboard');$('#out').onclick=$('#switch').onclick=logout;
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
