'use strict';
const words={
portal:["Employee HR Portal", "ປະຕູບໍລິການພະນັກງານ"],
dashboard:["Dashboard", "ໜ້າຫຼັກ HR"],
email:["Email address", "ອີເມວ"],
password:["Password", "ລະຫັດຜ່ານ"],
show:["Show password", "ສະແດງລະຫັດຜ່ານ"],
hide:["Hide password", "ເຊື່ອງລະຫັດຜ່ານ"],
forgot:["Need an account or a new password? Contact your HR administrator.", "ຕ້ອງການບັນຊີ ຫຼື ລະຫັດຜ່ານໃໝ່? ຕິດຕໍ່ຝ່າຍບຸກຄະລາກອນ."],
signIn:["Sign In", "ເຂົ້າລະບົບ"],
signOut:["Sign Out", "ອອກຈາກລະບົບ"],
switchAccount:["Switch Account", "ປ່ຽນບັນຊີ"],
position:["Position", "ຕຳແໜ່ງ"],
today:["Current date", "ວັນທີປັດຈຸບັນ"],
attendanceStatus:["Attendance today", "ການເຂົ້າວຽກມື້ນີ້"],
notRecorded:["No finalized record", "ຍັງບໍ່ມີບັນທຶກຢືນຢັນ"],
clockIn:["Clock In", "ລົງເວລາເຂົ້າ"],
clockOut:["Clock Out", "ລົງເວລາອອກ"],
phase3:["Attendance registration opens in Phase 3.", "ການລົງເວລາຈະເປີດໃນໄລຍະທີ 3."],
requestLeave:["Leave Request", "ຂໍລາພັກ"],
attendance:["My Attendance", "ການເຂົ້າວຽກຂອງຂ້ອຍ"],
leaveHistory:["My Leave History", "ປະຫວັດລາພັກຂອງຂ້ອຍ"],
balances:["Available leave (days)", "ວັນລາພັກທີ່ໃຊ້ໄດ້"],
month:["Payroll month", "ເດືອນເງິນເດືອນ"],
empty:["No records for this selection.", "ບໍ່ມີຂໍ້ມູນ."],
retry:["Retry", "ລອງໃໝ່"],
loading:["Loading…", "ກຳລັງໂຫຼດ…"],
sending:["Submitting…", "ກຳລັງສົ່ງ…"],
confirmed:["Submitted for HR review.", "ສົ່ງໃຫ້ຝ່າຍບຸກຄະລາກອນພິຈາລະນາແລ້ວ."],
probation:["Probationary employment. HR reviews paid leave eligibility.", "ຢູ່ໃນໄລຍະທົດລອງງານ. ຝ່າຍບຸກຄະລາກອນຈະພິຈາລະນາສິດລາພັກ."],
submitted:["Submitted", "ວັນທີສົ່ງ"],
staffServices:["Employee services", "ບໍລິການພະນັກງານ"],

 formTitle:['Leave Request Form','ແບບຟອມຂໍລາພັກ'],unpaid:['Time without pay','ລາພັກໂດຍບໍ່ຮັບເງິນເດືອນ'],timeOff:['Time off accrued / used (optional)','ວັນພັກສະສົມ / ໃຊ້ແລ້ວ (ຖ້າມີ)'],coverage:['I have checked with my supervisor and there is sufficient coverage for my absence.','ຂ້າພະເຈົ້າໄດ້ປຶກສາກັບຫົວໜ້າ ແລະ ມີຜູ້ປະຕິບັດວຽກແທນແລ້ວ.'],enoughTime:['I have enough time for the time I have requested.','ຂ້າພະເຈົ້າມີວັນພັກພຽງພໍສຳລັບການຂໍລາພັກນີ້.'],choose:['Choose an answer','ເລືອກຄຳຕອບ'],yes:['Yes','ແມ່ນ'],no:['No','ບໍ່'],employeeDate:['Employee signature date (optional)','ວັນທີລົງລາຍເຊັນ (ຖ້າມີ)'],signing:['Employee and supervisor signatures are completed on the printed form.','ພະນັກງານ ແລະ ຫົວໜ້າລົງລາຍເຊັນໃນແບບຟອມທີ່ພິມ.'],
 hr:['HR','ຝ່າຍບຸກຄະລາກອນ'],apk:['Download Android app','ດາວໂຫຼດແອັບ Android'],install:['Install web Hub','ຕິດຕັ້ງເວັບຮັບ'],loadingApp:['Preparing Android download…','ກຳລັງກະກຽມດາວໂຫຼດ…'],saveApp:['Save Oon Jai 1.2 APK','ບັນທຶກ Oon Jai 1.2 APK'],downloadError:['Download interrupted. Tap to retry.','ການດາວໂຫຼດຂັດຂ້ອງ. ກົດເພື່ອລອງໃໝ່.'],share:['Share Hub link','ແບ່ງປັນລິ້ງ'],hello:['Sabaidee','ສະບາຍດີ'],welcome:['Welcome to Oon Jai','ຍິນດີຕ້ອນຮັບສູ່ອຸ່ນໃຈ'],customer:['Customer Website','ເວັບໄຊສຳລັບລູກຄ້າ'],team:['Team workspaces','ພື້ນທີ່ເຮັດວຽກ'],restaurant:['Restaurant','ຮ້ານອາຫານ'],pos:['Point of sale and inventory','ການຂາຍ ແລະ ສາງ'],wellness:['Wellness','ສຸຂະພາບ'],programs:['Community programs','ໂຄງການຊຸມຊົນ'],accounting:['Accounting','ບັນຊີ'],journals:['Journals and reports','ປຶ້ມບັນຊີ ແລະ ບົດລາຍງານ'],
 back:['Back to Hub','ກັບໜ້າຫຼັກ'],leave:['Request leave','ຂໍລາພັກ'],intro:['Enter your employee ID as it appears in your HR record. HR will review your request.','ກະລຸນາໃສ່ລະຫັດພະນັກງານຕາມທີ່ຝ່າຍບຸກຄະລາກອນບັນທຶກໄວ້. ຝ່າຍບຸກຄະລາກອນຈະພິຈາລະນາຄຳຂໍຂອງທ່ານ.'],code:['Employee ID','ລະຫັດພະນັກງານ'],name:['Full name','ຊື່ ແລະ ນາມສະກຸນ'],kind:['Leave type','ປະເພດການລາພັກ'],vacation:['Annual vacation','ພັກປະຈຳປີ'],sick:['Sick leave','ພັກປ່ວຍ'],minorSick:['Minor sick leave','ພັກປ່ວຍເລັກນ້ອຍ'],personal:['Personal leave','ພັກວຽກສ່ວນຕົວ'],bereavement:['Bereavement leave','ພັກເນື່ອງຈາກຄົນໃນຄອບຄົວເສຍຊີວິດ'],other:['Other','ອື່ນໆ'],from:['First day','ວັນທີເລີ່ມພັກ'],to:['Last day','ວັນທີສຸດທ້າຍ'],count:['Days requested','ຈຳນວນວັນທີ່ຂໍລາ'],reason:['Reason for leave','ເຫດຜົນໃນການລາພັກ'],send:['Submit request','ສົ່ງຄຳຂໍ'],sent:['Submitted for employee matching and HR review.','ໄດ້ສົ່ງຄຳຂໍເພື່ອກວດສອບລະຫັດພະນັກງານ ແລະ ໃຫ້ຝ່າຍບຸກຄະລາກອນພິຈາລະນາແລ້ວ.'],invalid:['The last day must be on or after the first day.','ວັນສຸດທ້າຍຕ້ອງກົງກັບ ຫຼື ຫຼັງວັນທຳອິດ.'],error:['Could not confirm. Check your connection and retry.','ຍັງຢືນຢັນບໍ່ໄດ້. ກະລຸນາກວດກາອິນເຕີເນັດ ແລະ ລອງໃໝ່.'],checking:['Calculating…','ກຳລັງຄິດໄລ່…'],copied:['Link copied','ສຳເນົາລິ້ງແລ້ວ'],menu:['Hub menu','ເມນູ'],hint:['HR and payroll count leave after approval in Accounting.','ຝ່າຍບຸກຄະລາກອນ ແລະ ຝ່າຍເງິນເດືອນຈະນັບວັນລາຫຼັງຈາກອະນຸມັດໃນລະບົບບັນຊີ.']};
let language=new URLSearchParams(location.search).get('lang')||localStorage.getItem('oonjaiLanguage')||new URLSearchParams(location.search).get('initial')||(navigator.language.startsWith('lo')?'lo':'en');
function tr(k){return words[k][language==='lo'?1:0]}
function translate(){document.documentElement.lang=language;document.querySelectorAll('[data-t]').forEach(n=>n.textContent=tr(n.dataset.t));const toggle=document.querySelector('#lang');if(!toggle.firstElementChild){const en=document.createElement('span'),lo=document.createElement('span');en.lang='en';lo.lang='lo';en.textContent='EN';lo.textContent='ລາວ';toggle.append(en,lo);}toggle.firstElementChild.classList.toggle('selected',language==='en');toggle.lastElementChild.classList.toggle('selected',language==='lo');toggle.setAttribute('aria-label',language==='lo'?'Switch to English':'ປ່ຽນເປັນພາສາລາວ');toggle.title=toggle.getAttribute('aria-label');const hr=document.querySelector('a[data-hr-link]');if(hr)hr.href='hr.html?lang='+language;document.querySelector('#more summary')?.setAttribute('aria-label',tr('menu'));window.dispatchEvent(new Event('translated'))}
document.querySelector('#lang').onclick=()=>{language=language==='lo'?'en':'lo';localStorage.setItem('oonjaiLanguage',language);translate()};translate();
