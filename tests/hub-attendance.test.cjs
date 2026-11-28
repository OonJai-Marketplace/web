const assert = require('node:assert/strict');
const {test,before,after} = require('node:test');
const {chromium} = require('playwright');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');

let browser;
before(async()=>{browser=await chromium.launch(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
after(async()=>browser?.close());

async function fixture(t,options={}){
  const page=await browser.newPage({viewport:options.viewport||{width:390,height:844}});
  t.after(()=>page.close());page.setDefaultTimeout(4500);
  if(options.skewClock)await page.clock.setFixedTime(new Date('2033-01-01T22:20:00Z'));
  const image=process.env.ATTENDANCE_TEST_PORTRAIT?'data:image/jpeg;base64,'+(await readFile(process.env.ATTENDANCE_TEST_PORTRAIT)).toString('base64'):null;
  await page.addInitScript(({image,mode,brightness,forceJpeg})=>{
    const sensors=window.sensors={mode,cameras:[],tracks:[],gps:[],cleared:[]};
    Object.defineProperty(navigator,'geolocation',{value:{
      watchPosition(ok,fail,options){
        const id=sensors.gps.push(options);
        setTimeout(()=>{
          if(sensors.cleared.includes(id)||sensors.mode==='holdGPS')return;
          if(sensors.mode==='gpsDenied')return fail({code:1});
          if(sensors.mode==='gpsUnavailable')return fail({code:2});
          ok({coords:{latitude:-36.8485,longitude:174.7633,accuracy:2500},timestamp:Date.now()});
        },5);
        return id;
      },
      clearWatch(id){sensors.cleared.push(id)}
    }});
    Object.defineProperty(navigator,'mediaDevices',{value:{
      getSupportedConstraints(){return {facingMode:true}},
      async getUserMedia(constraints){
        sensors.cameras.push(constraints);
        if(sensors.mode==='cameraDenied')throw new DOMException('denied','NotAllowedError');
        if(sensors.mode==='noCamera')throw new DOMException('unavailable','OverconstrainedError');
        const canvas=document.createElement('canvas');canvas.width=720;canvas.height=540;
        const ctx=canvas.getContext('2d'),photo=new Image();
        if(image){photo.src=image;await photo.decode()}
        function frame(){
          ctx.fillStyle='#789';ctx.fillRect(0,0,720,540);
          if(image){
            const scale=Math.min(720/photo.width,540/photo.height),w=photo.width*scale,h=photo.height*scale;
            ctx.filter='brightness('+brightness+')';ctx.drawImage(photo,(720-w)/2,(540-h)/2,w,h);ctx.filter='none';
          }else{ctx.fillStyle='#cd9';ctx.fillRect(180,50,360,360)}
        }
        frame();const stream=canvas.captureStream(15),track=stream.getVideoTracks()[0];
        track.getSettings=()=>({facingMode:sensors.mode==='rear'?'environment':'user'});
        sensors.tracks.push(track);
        const timer=setInterval(()=>track.readyState==='ended'?clearInterval(timer):frame(),60);
        return stream;
      }
    }});
    const encode=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(cb,type,q){
      if(sensors.mode==='noCompression')return cb(null);
      return encode.call(this,cb,forceJpeg&&type==='image/webp'?'image/png':type,q);
    };
  },{image,mode:options.mode,brightness:options.brightness||1,forceJpeg:options.forceJpeg});
  const requests=[],uploads=[],states=new Map(),receipts=new Map();
  await page.route('https://attendance.test/**',async route=>{
    const name=path.basename(new URL(route.request().url()).pathname);
    const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript'}[path.extname(name)];
    if(!mime)return route.fulfill({status:404,body:''});
    await route.fulfill({contentType:mime,body:await readFile(path.join(__dirname,'../hub',name))});
  });
  await page.route('**/functions/v1/employee-hr*',async route=>{
    const req=route.request(),headers=req.headers(),binary=headers['content-type']?.startsWith('image/');
    const body=binary?{}:req.postDataJSON(),op=binary?'clockSubmit':body.action,data=body.data||{};
    const json=payload=>route.fulfill({json:payload});
    requests.push(op);
    if(op==='login'){
      const name=body.email.startsWith('second')?'Second Employee':'First Employee';
      const staff={name,id:name,code:name.charAt(0),today:'2026-11-27',serverNow:'2026-11-27T04:00:00Z',expiresAt:'2026-11-27T12:00:00Z'};
      states.set(name,{staff,clock:{status:'Not yet clocked in',incompleteDate:'2026-11-25'}});
      return json({employee:staff,token:name});
    }
    const token=headers.authorization?.slice(7),state=states.get(token);
    assert.ok(state,op+' needs valid account');const {staff}=state;
    if(op==='me')return json(staff);
    if(op==='dashboard')return json({...staff,clock:state.clock});
    if(op==='attendance')return json([{...state.clock,date:staff.today,mark:'0'}]);
    if(op==='logout'){states.delete(token);return json({signedOut:true})}
    if(op==='clockBegin'){
      if(options.revoked)return route.fulfill({status:401,json:{error:'Your HR access ended. Contact HR.'}});
      state.ticket={...data,eventId:randomUUID(),date:staff.today};return json(state.ticket);
    }
    if(op==='clockReceipt')return json(receipts.get(data.submission)||{registered:false});
    if(op==='clockCancel')return json(receipts.get(data.submission)||{cancelled:true});
    assert.equal(op,'clockSubmit');const meta=JSON.parse(headers['x-attendance']);
    assert.equal(meta.submission,state.ticket.submission);assert.equal(meta.eventId,state.ticket.eventId);
    assert.deepEqual([meta.lat,meta.lon,meta.accuracy],[-36.8485,174.7633,2500]);
    assert.equal(new URL(req.url()).search,'?action=clockSubmit');
    uploads.push({meta,owner:staff.name,contentType:headers['content-type'],image:req.postDataBuffer()});
    if(options.failUpload&&uploads.length===1)return route.fulfill({status:503,json:{error:'Upload failed. Check and retry.'}});
    const out=state.ticket.type==='clock-out';
    state.clock={date:staff.today,clockIn:'2026-11-27T04:00:00Z',clockOut:out?'2026-11-27T10:01:02Z':null,
      durationSeconds:out?21662:null,status:out?'Clocked out':'Currently clocked in'};
    const receipt={...state.clock,registered:true,name:staff.name,type:state.ticket.type,submission:meta.submission};
    receipts.set(meta.submission,receipt);
    if(options.loseReply&&uploads.length===1)return route.abort();
    return json(receipt);
  });
  const button=name=>page.getByRole('button',{name,exact:true});
  async function login(email='first@example.test'){
    await page.locator('[name=email]').fill(email);await page.locator('[name=password]').fill('eightabc');
    await button('Sign In').click();await button('Clock In').waitFor();
  }
  async function begin(name='Clock In'){await button(name).click();await button('Continue').click()}
  async function submit(){await button('Capture').click();await button('Confirm Attendance').click()}
  await page.goto('https://attendance.test/hr.html?lang=en');await login();
  return {page,button,begin,login,submit,uploads,requests};
}
test('shared phone, retake, double click, clock out and attendance history',async t=>{
  const {page,button,begin,login,uploads,requests}=await fixture(t,{skewClock:true});
  assert.equal(await page.evaluate(()=>sensors.gps.length+sensors.cameras.length),0);
  await begin();await button('Capture').click();await button('Retake').click();await button('Capture').click();
  await button('Switch Account').click();await page.locator('[name=email]').waitFor();
  assert.equal(await page.locator('video,img[src^="blob:"],input[type=file]').count(),0);
  assert.equal(uploads.length,0);assert.ok(!(await page.locator('body').innerText()).includes('First Employee'));
  await login('second@example.test');await begin();await button('Capture').click();
  await button('Confirm Attendance').evaluate(b=>{b.click();b.click()});await button('Clock Out').waitFor();
  assert.equal(uploads[0].owner,'Second Employee');assert.equal(uploads.length,1);
  assert.match(uploads[0].meta.acquired,/^2033-/);
  await begin('Clock Out');await button('Capture').click();await button('Confirm Attendance').click();
  await page.getByText('06:01:02',{exact:true}).waitFor();
  await button('My Attendance').click();await page.getByText('06:01:02',{exact:true}).waitFor();
  assert.ok((await page.locator('body').innerText()).includes('11:00:00'));
  assert.equal(requests.filter(k=>k==='clockSubmit').length,2);
  assert.notEqual(uploads[0].meta.submission,uploads[1].meta.submission);
  assert.deepEqual(await page.evaluate(()=>sensors.gps.map(v=>v.maximumAge)),[0,0,0]);
  assert.ok(await page.evaluate(()=>sensors.cameras.every(v=>v.video.facingMode.exact==='user'&&v.audio===false)));
  assert.ok(await page.evaluate(()=>sensors.tracks.every(v=>v.readyState==='ended')&&sensors.cleared.length===3));
});
for(const [mode,msg] of [['gpsDenied',/location permission/i],['gpsUnavailable',/location unavailable/i],
  ['cameraDenied',/camera permission/i],['noCamera',/front-facing camera/i],['rear',/front-facing camera/i],['noCompression',/compress the selfie/i]]){
  test(mode+' blocks submission and allows a fresh capture',async t=>{
    const {page,button,begin,uploads}=await fixture(t,{mode});await begin();
    if(mode==='noCompression')await button('Capture').click();
    await button('Retry').waitFor();assert.match(await page.locator('body').innerText(),msg);
    assert.equal(uploads.length,0);assert.ok(await page.evaluate(()=>sensors.tracks.every(v=>v.readyState==='ended')));
    await page.evaluate(()=>{sensors.mode=''});await button('Retry').click();await button('Continue').click();
    await button('Capture').click();await button('Cancel').click();await button('Clock In').waitFor();
    assert.equal(uploads.length,0);
  });
}
test('recover saved receipt after dropped connection and page refresh without uploading again',async t=>{
  const {page,button,begin,submit,uploads}=await fixture(t,{loseReply:true});
  await begin();await submit();await button('Retry').waitFor();
  await page.reload();await button('Check pending attendance').click();
  await page.getByText('Attendance registered',{exact:true}).waitFor();
  assert.equal(uploads.length,1);
});
test('unsaved failed upload requires new GPS, selfie and submission',async t=>{
  const {page,begin,submit,button,uploads}=await fixture(t,{failUpload:true});
  await begin();await submit();await button('Retry').click();await button('Continue').click();
  await submit();await page.getByText('Attendance registered',{exact:true}).waitFor();
  assert.equal(uploads.length,2);assert.notEqual(uploads[0].meta.submission,uploads[1].meta.submission);
  assert.deepEqual(await page.evaluate(()=>[sensors.gps.length,sensors.cameras.length]),[2,2]);
});
test('revoked session before capture clears login and sensors stay inactive',async t=>{
  const {page,begin,uploads}=await fixture(t,{revoked:true});
  await begin();await page.locator('[name=email]').waitFor();
  assert.equal(uploads.length,0);assert.equal(await page.evaluate(()=>sensors.gps.length+sensors.cameras.length),0);
});
for(const brightness of [0.5,1,1.5]){
  test('480px square capture at brightness '+brightness,async t=>{
    const widths={0.5:390,1:768,1.5:1366};
    const {page,begin,submit,uploads}=await fixture(t,{brightness,forceJpeg:brightness===1.5,viewport:{width:widths[brightness],height:844}});
    await begin();await page.locator('video').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await submit();await page.getByText('Attendance registered',{exact:true}).waitFor();
    const shot=uploads[0];assert.equal(shot.contentType,brightness===1.5?'image/jpeg':'image/webp');
    const dimensions=await page.evaluate(async uri=>{const img=new Image();img.src=uri;await img.decode();return [img.width,img.height]},
      'data:'+shot.contentType+';base64,'+shot.image.toString('base64'));
    assert.deepEqual(dimensions,[480,480]);assert.ok(shot.image.length>0&&shot.image.length<=98304);
    t.diagnostic([process.env.ATTENDANCE_TEST_PORTRAIT?'Photo':'Fixture',shot.contentType,shot.image.length+' bytes'].join(', '));
  });
}
