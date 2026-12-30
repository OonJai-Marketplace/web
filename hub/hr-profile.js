'use strict';
const profileWords={profile:['My profile','ໂປຣໄຟລ໌ຂອງຂ້ອຍ'],pleaseComplete:['Please complete your employee profile.','ກະລຸນາຕື່ມຂໍ້ມູນພະນັກງານຂອງທ່ານ'],personal:['Personal information','ຂໍ້ມູນສ່ວນຕົວ'],nameEnglish:['Full name (English)','ຊື່ເຕັມ (ພາສາອັງກິດ)'],nameLao:['Full name (Lao)','ຊື່ເຕັມ (ພາສາລາວ)'],birthday:['Date of birth','ວັນເດືອນປີເກີດ'],age:['Age','ອາຍຸ'],nationality:['Nationality','ສັນຊາດ'],address:['Home address','ທີ່ຢູ່ບ້ານ'],email:['Personal email','ອີເມວສ່ວນຕົວ'],phone:['Phone number','ເບີໂທລະສັບ'],emergency:['Emergency contact','ຜູ້ຕິດຕໍ່ສຸກເສີນ'],emergencyName:['Contact name','ຊື່ຜູ້ຕິດຕໍ່'],emergencyPhone:['Contact phone','ເບີໂທຜູ້ຕິດຕໍ່'],emergencyRelationship:['Relationship','ຄວາມສຳພັນ'],bank:['Salary payment details','ຂໍ້ມູນຮັບເງິນເດືອນ'],bankName:['Bank name','ຊື່ທະນາຄານ'],bankAccountName:['Account holder name','ຊື່ເຈົ້າຂອງບັນຊີ'],bankAccountNumber:['Account number','ເລກບັນຊີ'],bankCurrency:['Account currency','ສະກຸນເງິນ'],photo:['Profile picture','ຮູບໂປຣໄຟລ໌'],salaryQr:['Salary payment QR image','ຮູບ QR ຮັບເງິນເດືອນ'],remove:['Remove image','ລຶບຮູບ'],save:['Save profile','ບັນທຶກໂປຣໄຟລ໌'],done:['Profile saved.','ບັນທຶກແລ້ວ'],privacy:['Your profile is visible only to you and authorized HR administrators. Your login email and payroll settings do not change.','ຂໍ້ມູນນີ້ເຫັນໄດ້ສະເພາະທ່ານ ແລະ ຜູ້ບໍລິຫານ HR ທີ່ມີສິດ. ອີເມວເຂົ້າລະບົບ ແລະ ການຕັ້ງຄ່າເງິນເດືອນບໍ່ປ່ຽນ.'],invalidImage:['Choose a JPG, PNG or WebP under 8 MB.','ເລືອກຮູບ JPG, PNG ຫຼື WebP ຕ່ຳກວ່າ 8 MB.']};
Object.assign(profileWords,{
 addAccount:['Add bank account','ເພີ່ມບັນຊີທະນາຄານ'],
 removeAccount:['Remove account','ລຶບບັນຊີ'],
 account:['Bank account','ບັນຊີທະນາຄານ'],
 selectCurrency:['Select currency','ເລືອກສະກຸນເງິນ'],
 currencyNeeded:['Choose the currency for each bank account.','ກະລຸນາເລືອກສະກຸນເງິນສຳລັບແຕ່ລະບັນຊີ.']
});
function profileText(k){return profileWords[k][language==='lo'?1:0]}
function profileLabel(node,k){node.dataset.profileLabel=k;node.textContent=profileText(k);return node}
function profileTranslate(){document.querySelectorAll('[data-profile-label]').forEach(n=>n.textContent=profileText(n.dataset.profileLabel))}
document.addEventListener('DOMContentLoaded',()=>{document.querySelector('#lang').addEventListener('click',()=>queueMicrotask(profileTranslate))});
function profileImage(v){return typeof v==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v)}
function profileHeader(d){if(profileImage(d.profilePhoto)){const img=element('img','');img.src=d.profilePhoto;img.alt=profileText('photo');img.style.cssText='width:80px;height:80px;object-fit:cover;border-radius:50%;display:block;margin:0 auto 10px';}}
async function encodeProfileImage(file,size){if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error(profileText('invalidImage'));const bitmap=await createImageBitmap(file);try{const canvas=document.createElement('canvas'),scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);for(const quality of [.94,.87,.78,.65]){const image=canvas.toDataURL('image/jpeg',quality);if(image.length<=210000)return image;}throw Error(profileText('invalidImage'));}finally{bitmap.close()}}
function profilePage(record){
 profileLabel(element('h2',''),'profile');profileLabel(element('p',''),'privacy');
 const form=element('form','');form.autocomplete='off';const fields={},imageChanges={},imagePreviews={};let imagePending=0;
 const groups=[['personal',['nameEnglish','nameLao','birthday','age','nationality','address','email','phone','photo']],['emergency',['emergencyName','emergencyRelationship','emergencyPhone']]];
 const d=record.data||{};const today=employee.today;
 for(const [group,keys] of groups){const section=element('fieldset','',form);section.style.cssText='border:1px solid #c4d6cc;border-radius:8px;padding:12px;min-width:0';profileLabel(element('legend','',section),group);
 for(const k of keys){const label=element('label','',section);profileLabel(element('span','',label),k);
 if(k==='photo'||k==='salaryQr'){const img=element('img','',label);img.style.cssText=k==='photo'?'width:90px;height:90px;object-fit:cover;border-radius:50%':'width:min(100%,240px);height:auto';img.alt=profileText(k);function preview(v){img.hidden=!profileImage(v);if(!img.hidden)img.src=v;else img.removeAttribute('src')}preview(d[k]);imagePreviews[k]=preview;const input=element('input','',label);input.type='file';input.accept='image/png,image/jpeg,image/webp';const remove=profileLabel(element('button','',label),'remove');remove.type='button';remove.onclick=()=>{imageChanges[k]='';input.value='';preview('')};input.onchange=async()=>{const file=input.files[0];if(!file)return;imagePending++;input.disabled=remove.disabled=true;try{const value=await encodeProfileImage(file,k==='photo'?320:800);if(!form.isConnected)return;imageChanges[k]=value;preview(value);notice.textContent=''}catch(e){if(form.isConnected)notice.textContent=e.message}finally{imagePending--;input.disabled=remove.disabled=false}};continue;}
 const input=element(k==='address'?'textarea':'input','',label);if(k==='birthday'){input.type='date';input.max=today;input.min='1900-01-01'}else if(k==='email')input.type='email';else if(k==='phone'||k==='emergencyPhone')input.type='tel';else if(k!=='address')input.type='text';input.maxLength=k==='address'?1200:254;input.value=d[k]||'';fields[k]=input;if(k==='nameEnglish')input.required=true;if(k==='age')input.readOnly=true;
 }}
 const bankKeys=['bankName','bankAccountName','bankAccountNumber','bankCurrency','salaryQr'];
 const newBank=()=>Object.fromEntries(bankKeys.map(k=>[k,'']));
 const legacy=Object.fromEntries(bankKeys.map(k=>[k,d[k]||'']));
 const existing=Array.isArray(d.bankAccounts)?d.bankAccounts:Object.values(legacy).some(Boolean)?[legacy]:[];
 let accounts=existing.map(a=>({...newBank(),...a}));
 if(!accounts.length)accounts.push(newBank());
 const bankSection=element('fieldset','',form);bankSection.className='hr-bank-section';
 profileLabel(element('legend','',bankSection),'bank');
 const bankList=element('div','',bankSection);bankList.className='hr-bank-list';
 const addAccount=profileLabel(element('button','',bankSection),'addAccount');
 addAccount.type='button';
 addAccount.onclick=()=>{if(accounts.length>=5||imagePending)return;accounts.push(newBank());renderAccounts();};
 function renderAccounts(){
   bankList.replaceChildren();
   accounts.forEach((account,index)=>{
     const card=element('section','',bankList);card.className='hr-bank-account';
     const header=element('div','',card);header.className='hr-bank-heading';
     const heading=element('h3','',header);
     profileLabel(element('span','',heading),'account');element('span',' '+(index+1),heading);
     const remove=profileLabel(element('button','',header),'removeAccount');remove.type='button';
     remove.onclick=()=>{if(imagePending)return;accounts.splice(index,1);renderAccounts();};
     for(const k of bankKeys.slice(0,4)){
       const label=element('label','',card);profileLabel(element('span','',label),k);
       const input=element(k==='bankCurrency'?'select':'input','',label);
       if(k==='bankCurrency'){
         const placeholder=profileLabel(element('option','',input),'selectCurrency');placeholder.value='';
         const currencies=['LAK','USD','THB','EUR','CNY','VND','PHP','AUD'];
         if(account[k]&&!currencies.includes(account[k]))currencies.push(account[k]);
         for(const currency of currencies){const option=element('option',currency,input);option.value=currency;}
       }else{input.type='text';input.maxLength=254;}
       input.value=account[k]||'';
       input.oninput=()=>{account[k]=input.value;};
       input.onchange=input.oninput;
     }
     const qrLabel=element('label','',card);profileLabel(element('span','',qrLabel),'salaryQr');
     const image=element('img','',qrLabel);image.alt=profileText('salaryQr');image.className='hr-bank-qr';
     function preview(){image.hidden=!profileImage(account.salaryQr);if(image.hidden)image.removeAttribute('src');else image.src=account.salaryQr;}
     preview();
     const upload=element('input','',qrLabel);upload.type='file';upload.accept='image/png,image/jpeg,image/webp';
     const removeQr=profileLabel(element('button','',qrLabel),'remove');removeQr.type='button';
     removeQr.onclick=()=>{account.salaryQr='';upload.value='';preview();};
     upload.onchange=async()=>{
       const file=upload.files[0];if(!file)return;
       imagePending++;upload.disabled=remove.disabled=removeQr.disabled=true;
       try{
         const value=await encodeProfileImage(file,800);
         if(!form.isConnected||!accounts.includes(account))return;
         account.salaryQr=value;preview();notice.textContent='';
       }catch(e){if(form.isConnected)notice.textContent=e.message;}
       finally{imagePending--;upload.disabled=remove.disabled=removeQr.disabled=false;}
     };
   });
   addAccount.disabled=accounts.length>=5;
 }
 renderAccounts();
 function collectAccounts(){
   return accounts.map(a=>Object.fromEntries(bankKeys.map(k=>[k,String(a[k]||'').trim()]))).filter(a=>Object.values(a).some(Boolean));
 }
 function age(){const birth=fields.birthday.value;fields.age.value=birth?Number(today.slice(0,4))-Number(birth.slice(0,4))-(today.slice(5)<birth.slice(5)?1:0):''}fields.birthday.oninput=age;age();
 // Keep an in-memory draft only while navigating within the same authenticated HR session.
 form.hrSnapshot=()=>({revision:record.revision,fields:Object.fromEntries(Object.entries(fields).filter(([k])=>k!=='age').map(([k,input])=>[k,input.value])),images:{...imageChanges},bankAccounts:accounts.map(a=>({...a}))});
 form.hrRestore=draft=>{
   if(draft.revision!==record.revision)return;
   for(const [k,value] of Object.entries(draft.fields)){if(fields[k])fields[k].value=value;}
   for(const [k,value] of Object.entries(draft.images)){if(imagePreviews[k]){imageChanges[k]=value;imagePreviews[k](value);}}
   if(Array.isArray(draft.bankAccounts)){accounts=draft.bankAccounts.map(a=>({...newBank(),...a}));renderAccounts();}
   age();
 };
 const save=profileLabel(element('button','',form),'save');save.className='primary';save.type='submit';form.onsubmit=async e=>{e.preventDefault();if(pending||imagePending)return;const bankAccounts=collectAccounts();if(bankAccounts.some(a=>!a.bankCurrency)){notice.textContent=profileText('currencyNeeded');return;}if(saved()!==sessionToken)return restore();pending=true;save.disabled=true;const epoch=generation,token=sessionToken;const data={...imageChanges,bankAccounts};for(const [k,input] of Object.entries(fields))if(k!=='age')data[k]=input.value.trim();notice.textContent=tr('sending');try{const reply=await call('profileSave',token,{data,revision:record.revision});if(epoch!==generation||saved()!==token)return;if(!reply.revision)throw Error('No save confirmation.');await openPage('dashboard');if(saved()===token&&page==='dashboard')notice.textContent=profileText('done')}catch(err){if(epoch===generation&&saved()===token){if(err.status===401){localStorage.removeItem(key);login(err.message)}else notice.textContent=failure(err)}}finally{if(epoch===generation){pending=false;save.disabled=false}}};
}
