import {OCR_SRC} from './extra.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,writeBatch as rawBatch,increment as rawInc,deleteField} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import {makeHistory,initExtras} from './extra.js';
import {initClaims} from './claims.js';
import {initUnits} from './units.js';
import {initPro} from './pro.js';
import {initReports} from './reports.js';
import {norm,parseCode,fefo,r3,addMonths,parseDate} from './lib.js';
const DEF={apiKey:"AIzaSyBmxQ47lufyZTeFErm0Nw2idTCUwOfvUHQ",authDomain:"tajer-smart-b2009.firebaseapp.com",projectId:"tajer-smart-b2009",storageBucket:"tajer-smart-b2009.firebasestorage.app",messagingSenderId:"910835184007",appId:"1:910835184007:web:afe60e2a7df0be69eae322"};
let conf=DEF;try{conf=JSON.parse(localStorage.fbcfg)}catch{}
const app=initializeApp(conf);
const auth=getAuth(app),fs=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
const $=id=>document.getElementById(id),COLS=['items','batches','customers','sales','ledger','settings','purchases'];
const db=Object.fromEntries(COLS.map(c=>[c,[]]));
let uid,cart=[],unsub=[],scanner,audio,last='',lastAt=0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const money=n=>(+n||0).toLocaleString('ar-EG',{maximumFractionDigits:2})+' '+(cfg().currency||'ج.م');
const today=()=>new Date().toLocaleDateString('en-CA');
const ref=(c,id)=>doc(fs,'shops',uid,c,id),newId=()=>crypto.randomUUID(),key=c=>encodeURIComponent(c);
let extras;
const hist=makeHistory({raw:()=>rawBatch(fs),rawInc,delField:deleteField,ref,db,fail:e=>alert('تعذر الحفظ: '+e.code),changed:()=>{}}),writeBatch=()=>hist.batch(),increment=hist.inc;
const commit=b=>b.commit();
const cfg=()=>({expiryDays:[90,60,30],debtWarn:80,lowStock:5,...db.settings[0],...(localStorage.licName&&{name:localStorage.licName})});
const rows=(a,n,e)=>a.join('')||`<tr><td colspan="${n}" class="empty">${e}</td></tr>`;
const tr=c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`;

function alerts(){const s=cfg(),a=[],max=Math.max(0,...s.expiryDays);
 for(const b of db.batches){if(!b.expiry||b.qty<=0)continue;const d=Math.round((Date.parse(b.expiry)-Date.parse(today()))/864e5),n=db.items.find(i=>i.id===b.itemId)?.name||'صنف';
  if(d<=max)a.push({bad:d<=30,t:`${n} (تشغيلة ${b.lot||'—'}، كمية ${b.qty}): ${d<0?'منتهي الصلاحية':'متبقٍ '+d+' يومًا'}`})}
 for(const c of db.customers)if(c.limit>0&&c.balance>=c.limit*s.debtWarn/100)a.push({bad:c.balance>=c.limit,t:`${c.name}: رصيده ${money(c.balance)} من سقف ${money(c.limit)}`});
 for(const i of db.items){const q=r3(db.batches.filter(b=>b.itemId===i.id&&(!b.expiry||b.expiry>=today())).reduce((n,b)=>n+b.qty,0));if(q<=s.lowStock)a.push({bad:q<=0,t:`${i.name}: ${q<=0?'نفد':'قارب على النفاد ('+q+')'}`})}
 if(s.zakatDue&&(Date.parse(s.zakatDue)-Date.parse(today()))/864e5<=30)a.push({bad:s.zakatDue<=today(),t:'موعد زكاة التجارة: '+s.zakatDue})
 return a}
function render(){const a=alerts(),html=a.map(x=>`<div class="alert ${x.bad?'bad':''}">${esc(x.t)}</div>`).join('')||'<div class="empty">لا توجد تنبيهات.</div>';
 $('dashAlerts').innerHTML=$('allAlerts').innerHTML=html;
 reports.dashboard(a);
 const q=$('itemSearch').value.toLowerCase();
 $('itemsTable').innerHTML=rows(db.items.filter(i=>(i.name+i.barcode).toLowerCase().includes(q)).map(i=>{const b=db.batches.filter(x=>x.itemId===i.id);return tr([esc(i.name)+(i.category?`<br><small class="muted">${esc(i.category)}</small>`:''),esc(i.barcode),r3(b.reduce((s,x)=>s+x.qty,0))+' '+esc(i.unit||''),b.length,b.filter(x=>x.qty>0&&x.expiry).map(x=>x.expiry).sort()[0]||'—','<button class="btn danger" data-rm="items:${esc(i.id)}">🗑️ حذف</button>'.replace('${esc(i.id)}',esc(i.id))])}),6,'لا توجد أصناف.');
 $('batchesTable').innerHTML=rows(db.batches.map(b=>tr([esc(db.items.find(i=>i.id===b.itemId)?.name),esc(b.lot||'—'),esc(b.production||'—'),esc(b.expiry||'—'),b.qty+' '+esc(db.items.find(i=>i.id===b.itemId)?.unit||''),b.expiry&&b.expiry<today()?'<span class="badge bad">منتهي</span>':'<span class="badge">ساري</span>',`<button class="btn danger" data-rm="batches:${esc(b.id)}">🗑️ حذف</button>`])),7,'لا توجد دفعات.');
 $('customersTable').innerHTML=rows(db.customers.map(c=>tr([esc(c.name),esc(c.phone||'—'),money(c.balance),c.limit?money(c.limit):'غير محدد',c.limit?Math.round(c.balance/c.limit*100)+'%':'—',c.limit&&c.balance>=c.limit?'<span class="badge bad">بلغ السقف</span>':'<span class="badge">طبيعي</span>',claims.buttons(c)+` <button class="btn danger" data-rm="customers:${esc(c.id)}">🗑️ حذف</button><br><small class="muted">${claims.last(c.id)}</small>`])),7,'لا يوجد عملاء.');
 for(const id of ['saleCustomer','payCustomer']){const el=$(id),v=el.value;el.innerHTML='<option value="">اختر العميل</option>'+db.customers.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');el.value=v}
 statement();drawCart();reports.draw();pro.draw();units.draw();claims.draw()}
function statement(){const id=$('payCustomer').value,c=db.customers.find(x=>x.id===id);$('payBalance').textContent=c?'الرصيد المستحق: '+money(c.balance):'';
 const kind={sale:'بيع آجل',pay:'سداد',open:'رصيد افتتاحي'};
 $('statement').innerHTML=rows(db.ledger.filter(l=>l.cid===id).sort((a,b)=>b.at.localeCompare(a.at)).map(l=>tr([new Date(l.at).toLocaleString('ar-EG'),kind[l.type],money(l.amount)])),3,'لا توجد حركات.')}
function drawCart(){$('cart').innerHTML=rows(cart.map((l,i)=>tr([esc(l.name),`<div class="qtybox"><button class="btn step" data-i="${i}" data-step="1">+</button><input type="number" min="0.001" step="any" value="${l.qty}" data-i="${i}" data-k="qty"><button class="btn secondary step" data-i="${i}" data-step="-1">−</button></div>${unitPick(l,i)}`,`<input type="number" min="0" step="any" value="${l.price}" data-i="${i}" data-k="price">`,`<button class="btn danger" data-del="${i}">حذف</button>`])),4,'السلة فارغة.');$('total').textContent=money(total());change();bar()}
function unitPick(l,i){const it=db.items.find(x=>x.id===l.id);return it?.bigUnit&&it.bigQty>1?`<select data-u="${i}"><option value="">${esc(it.unit||units.KG)}</option><option value="1" ${l.f>1?'selected':''}>${esc(it.bigUnit)} (${it.bigQty})</option></select>`:`<small class="muted">${esc(l.unit||'')}</small>`}
function bar(){const s=total(),got=+$('paid').value||0;$('barSum').textContent=`${cart.length} صنف | ${money(s)}`;$('creditBtn').textContent=got>0&&got<s?`📝 تسجيل آجل: ${money(got)} نقدًا + ${money(s-got)} على الحساب`:'📝 تسجيل آجل'}
const disc=()=>Math.max(0,+$('discount').value||0);
function change(){const p=+$('paid').value;$('change').textContent=p?(p>=total()?'الباقي للعميل: '+money(p-total()):'المتبقي على العميل: '+money(total()-p)):''}
const total=()=>Math.round(Math.max(0,cart.reduce((s,l)=>s+l.qty*l.price,0)-disc())*100)/100;
$('cart').onchange=e=>{const {i,k,u}=e.target.dataset;if(u!==undefined){const l=cart[u],it=db.items.find(x=>x.id===l.id),big=!!e.target.value;l.f=big?it.bigQty:1;l.unit=big?it.bigUnit:it.unit||'';l.price=big?it.bigPrice||it.price*it.bigQty:it.price||0;return drawCart()}cart[i][k]=Math.max(0,+e.target.value);drawCart()};
$('discount').oninput=drawCart;$('paid').oninput=()=>{change();bar()};
const held=()=>{try{return JSON.parse(localStorage.held)}catch{return []}},HF=['discount','paid','saleCustomer','cashName','payVia'];
function drawHeld(){$('heldList').innerHTML=held().map((x,i)=>`<button class="btn secondary" data-h="${i}">▶️ ${esc(x.label)}</button>`).join(' ')}
$('hold').onclick=()=>{if(!cart.length)return alert('السلة فارغة.');localStorage.held=JSON.stringify([...held(),{cart,f:HF.map(k=>$(k).value),label:`${new Date().toLocaleTimeString('ar-EG')} (${money(total())})`}]);cart=[];HF.forEach(k=>$(k).value='');drawCart();drawHeld()};
$('heldList').onclick=e=>{const i=e.target.dataset.h;if(i===undefined)return;if(cart.length)return alert('علّق السلة الحالية أو أتمّها أولًا.');const l=held(),x=l.splice(i,1)[0];localStorage.held=JSON.stringify(l);cart=x.cart;HF.forEach((k,j)=>$(k).value=x.f[j]);drawCart();drawHeld()};
$('approve').onclick=()=>{const got=+$('paid').value||0;$(got>0&&got<total()?'creditBtn':'cashBtn').click()};
drawHeld();
$('cart').onclick=async e=>{const {step,i:n}=e.target.dataset;if(step){const kg=cart[n].unit===units.KG;cart[n].qty=Math.max(kg?.25:1,r3(cart[n].qty+step*(kg?.25:1)));return drawCart()}const i=e.target.dataset.del;if(i!==undefined&&await ask(`حذف «${cart[i].name}» من السلة؟`)){cart.splice(i,1);drawCart()}};
function addToCart(raw){const p=parseCode(raw),i=db.items.find(x=>norm(x.barcode)===p.code);
 if(!i)return $('saleStatus').textContent='صنف غير مسجل: '+p.code;
 $('receipt').classList.add('hidden');
 if(units.isKg(i))return units.open(i);
 const l=cart.find(x=>x.id===i.id&&!(x.f>1));if(l)l.qty=r3(l.qty+1);else cart.push({id:i.id,name:i.name,qty:1,price:i.price||0,unit:i.unit||''});
 $('saleStatus').textContent='أضيف: '+i.name;drawCart()}
function fill(raw){const p=parseCode(raw),i=db.items.find(x=>norm(x.barcode)===p.code);
 $('barcode').value=p.code;$('itemName').value=i?.name||'';$('price').value=i?.price??'';units.setUnit(i?.unit);$('bigUnit').value=i?.bigUnit||'';$('bigQty').value=i?.bigQty||'';$('bigPrice').value=i?.bigPrice||'';$('category').value=i?.category||'';
 for(const k of ['lot','expiry','production'])$(k).value=p[k]||'';
 $('scanStatus').textContent=i?'صنف مسجل.':'باركود جديد: أدخل اسم الصنف.'}
$('barcode').onchange=e=>fill(e.target.value);
const find=q=>db.items.filter(i=>i.name.toLowerCase().includes(q.toLowerCase())||i.barcode.includes(q)).slice(0,8);
const pick=code=>{addToCart(code);$('saleCode').value='';$('results').innerHTML=''};
$('saleCode').oninput=e=>{const q=e.target.value.trim();$('results').innerHTML=q.length>1?find(q).map(i=>`<button class="btn secondary" data-code="${esc(i.barcode)}">${esc(i.name)} | ${money(i.price)} | المتاح: ${r3(db.batches.filter(b=>b.itemId===i.id&&(!b.expiry||b.expiry>=today())).reduce((n,b)=>n+b.qty,0))} ${esc(i.unit||'')}</button>`).join(''):''};
$('saleCode').onkeydown=e=>{const q=e.target.value.trim();if(e.key!=='Enter'||!q)return;const exact=db.items.some(i=>norm(i.barcode)===parseCode(q).code),m=find(q);pick(!exact&&m.length===1?m[0].barcode:q)};
$('results').onclick=e=>{const c=e.target.dataset.code;if(c)pick(c)};

function beep(){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=1200;g.gain.value=.15;o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.12);navigator.vibrate?.(80)}
async function stop(){const s=scanner;scanner=null;if(s){try{await s.stop();s.clear()}catch{}}$('reader').classList.add('hidden')}
async function scan(sale){audio??=new AudioContext();audio.resume();await stop();
 $(sale?'saleSlot':'recvSlot').append($('reader'));$('reader').classList.remove('hidden');const F=Html5QrcodeSupportedFormats;scanner=new Html5Qrcode('reader',{formatsToSupport:[F.CODE_128,F.CODE_39,F.CODE_93,F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.ITF,F.CODABAR,F.DATA_MATRIX,F.QR_CODE],experimentalFeatures:{useBarCodeDetectorIfSupported:true}});
 try{await scanner.start({facingMode:'environment'},{fps:10,qrbox:(w,h)=>({width:Math.floor(w*.96),height:Math.floor(h*.55)}),videoConstraints:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}},text=>{
  const seen=text===last&&Date.now()-lastAt<2000;last=text;lastAt=Date.now();if(seen)return;
  beep();if(sale)addToCart(text);else{fill(text);stop()}})}
 catch{await stop();alert('تعذر تشغيل الكاميرا. تحقق من الإذن واتصال HTTPS.')}}
$('scanBtn').onclick=()=>scan(false);$('saleScan').onclick=()=>scan(true);$('stopBtn').onclick=$('saleStop').onclick=stop;

$('saveBatch').onclick=()=>{const code=parseCode($('barcode').value).code||(units.unit()===units.KG?'W'+Date.now():''),name=$('itemName').value.trim(),qty=+$('qty').value;
 if(!code||!name||!(qty>0))return alert('أدخل الباركود والاسم والكمية.');
 const at=new Date().toISOString(),old=db.items.find(x=>norm(x.barcode)===code),id=old?.id||key(code),b=writeBatch(fs);
 b.set(ref('items',id),{barcode:code,name,price:+$('price').value||old?.price||0,unit:units.unit(),category:$('category').value.trim(),bigUnit:$('bigUnit').value,bigQty:+$('bigQty').value||0,bigPrice:+$('bigPrice').value||0},{merge:true});
 b.set(ref('batches',newId()),{itemId:id,qty,lot:$('lot').value,production:$('production').value,expiry:$('expiry').value,cost:+$('cost').value||0,created:at});
 const supplier=$('supName').value.trim(),type=$('supPay').value,cost=+$('cost').value||0;
 if(supplier)b.set(ref('purchases',newId()),{at,supplier,type,via:$('supVia').value.trim(),paid:type==='cash',total:qty*cost,lines:[{name,qty,cost,unit:units.unit()}]});
 commit(b);clearFields();$('scanStatus').textContent='حُفظت الدفعة.'};
const clearFields=()=>{for(const k of ['barcode','itemName','price','cost','lot','production','expiry'])$(k).value='';$('qty').value=1;$('category').value=$('bigUnit').value=$('bigQty').value=$('bigPrice').value='';units.setUnit();$('ocrStatus').textContent=''};
$('clearBatch').onclick=async()=>{if(await ask(`مسح حقول «${$('itemName').value||'الصنف'}»؟`))clearFields()};

$('checkout').onclick=async()=>{if(!cart.length||cart.some(l=>!(l.qty>0)))return alert('راجع السلة والكميات.');
 let credit=$('payType').value==='credit';const c=db.customers.find(x=>x.id===$('saleCustomer').value),sum=total();
 const got=+$('paid').value||0;
 if(!credit&&got&&got<sum){if(!c)return alert('المدفوع أقل من الإجمالي. اختر العميل لتسجيل الباقي آجلًا.');if(!await ask(`تسجيل ${money(sum-got)} آجلًا على «${c.name}» وقبض ${money(got)} نقدًا؟`))return;credit=true}
 if(credit&&got>=sum)return alert('المدفوع يغطي الإجمالي. اختر «إتمام نقدي».');
 const part=credit?got:0,due=Math.round((sum-part)*100)/100;
 if(credit){if(!c)return alert('اختر العميل.');const after=c.balance+due;
  if(c.limit>0&&after>=c.limit*cfg().debtWarn/100&&!await ask(`${after>c.limit?'تنبيه: تجاوز سقف الدين':'تنبيه: اقتراب من سقف الدين'}\nالرصيد بعد البيع ${money(after)} من ${money(c.limit)}. متابعة؟`))return}
 const b=writeBatch(fs),at=new Date().toISOString(),used=[];
 const need=new Map();for(const l of cart)need.set(l.id,(need.get(l.id)||0)+l.qty*(l.f||1));
 for(const [iid,q] of need){const take=fefo(db.batches,iid,Math.round(q*1e4)/1e4,today());if(!take)return alert('الكمية الصالحة غير كافية: '+cart.find(l=>l.id===iid).name);
  for(const t of take){b.update(ref('batches',t.id),{qty:increment(-t.qty)});used.push(t)}}
 const id=newId();b.set(ref('sales',id),{at,total:sum,discount:disc(),cost:used.reduce((s,t)=>s+t.qty*(db.batches.find(x=>x.id===t.id)?.cost||0),0),type:credit?'credit':'cash',cid:credit?c.id:'',cname:c?.name||(credit?'':$('cashName').value.trim()),via:credit?'':$('payVia').value.trim(),paid:credit?part:got||sum,lines:cart,used});
 if(credit){b.update(ref('customers',c.id),{balance:increment(due)});b.set(ref('ledger',id),{cid:c.id,type:'sale',amount:due,at})}
 pro.sold({id,cname:c?.name||(credit?'':$('cashName').value.trim()),via:credit?'':$('payVia').value.trim(),type:credit?'credit':'cash',at,total:sum,discount:disc(),credit,lines:cart,paid:credit?part:got,phone:c?.phone,name:c?.name});$('receipt').classList.remove('hidden');
 cart=[];$('cashName').value=$('payVia').value='';$('discount').value=$('paid').value='';commit(b);drawCart();$('saleStatus').textContent='تمت الفاتورة: '+money(sum)};

$('saveCustomer').onclick=()=>{const name=$('customerName').value.trim(),bal=+$('balance').value||0;if(!name)return alert('أدخل اسم العميل.');
 const id=newId(),b=writeBatch(fs);b.set(ref('customers',id),{name,phone:$('customerPhone').value,limit:+$('creditLimit').value||0,balance:bal});
 if(bal)b.set(ref('ledger',newId()),{cid:id,type:'open',amount:bal,at:new Date().toISOString()});
 commit(b);$('customerName').value=$('customerPhone').value='';$('balance').value=0};
$('payCustomer').onchange=statement;
$('payBtn').onclick=()=>{const c=db.customers.find(x=>x.id===$('payCustomer').value),v=+$('payAmount').value;
 if(!c||!(v>0)||v>c.balance)return alert('اختر العميل وأدخل مبلغًا لا يتجاوز رصيده.');
 const b=writeBatch(fs);b.update(ref('customers',c.id),{balance:increment(-v)});b.set(ref('ledger',newId()),{cid:c.id,type:'pay',amount:v,at:new Date().toISOString()});commit(b);$('payAmount').value=''};

$('saveSettings').onclick=()=>{const b=writeBatch(fs);b.set(ref('settings','main'),{lowStock:Math.max(0,+$('lowStock').value||0),expiryDays:$('expiryDays').value.split(/[,،]/).map(Number).filter(x=>x>0),debtWarn:Math.min(100,Math.max(1,+$('debtWarn').value||80))},{merge:true});commit(b);alert('حُفظت الإعدادات')};
$('exportData').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download=`tajer-backup-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('importFile').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.items))throw 0;
 if(d.settings&&!Array.isArray(d.settings))d.settings=[{id:'main',...d.settings}];
 const all=COLS.flatMap(c=>(d[c]||[]).map(x=>[c,x]));
 for(let i=0;i<all.length;i+=400){const b=writeBatch(fs);for(const [c,{id,...x}] of all.slice(i,i+400))b.set(ref(c,id),x);commit(b)}
 alert('تم الاستيراد')}catch{alert('ملف غير صالح')}e.target.value=''};
$('itemSearch').oninput=render;
for(const [id,t] of [['cashBtn','cash'],['creditBtn','credit']])$(id).onclick=()=>{$('payType').value=t;$('checkout').onclick()};
let logo;$('sLogo').onchange=async e=>{const f=e.target.files[0];if(!f)return;const img=await createImageBitmap(f),k=Math.min(1,200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);logo=c.toDataURL('image/png')};
$('saveStore').onclick=()=>{const b=writeBatch(fs);b.set(ref('settings','main'),{name:$('sName').value.trim(),phone:$('sPhone').value.trim(),address:$('sAddr').value.trim(),currency:$('sCur').value.trim(),hijri:+$('sHij').value,...(logo&&{logo})},{merge:true});commit(b);alert('حُفظت بيانات المتجر')};
const reports=initReports({db,$,esc,money,today,cfg,alerts});
const saveDocs=(ops)=>{const b=writeBatch(fs);for(const [c,id,v] of ops)c==='+'?b.update(ref(id[0],id[1]),v):b.set(ref(c,id),v,{merge:true});commit(b)};
const claims=initClaims({db,$,esc,money,cfg,reports,saveDocs});
const units=initUnits({db,$,esc,money,stop,put:(i,w)=>{const l=cart.find(x=>x.id===i.id&&!(x.f>1));if(l)l.qty=Math.round((l.qty+w)*1e4)/1e4;else cart.push({id:i.id,name:i.name,qty:w,price:i.price||0,unit:i.unit});$('receipt').classList.add('hidden');$('saleStatus').textContent='أضيف: '+i.name;drawCart()}});
units.setUnit();
const pro=initPro({db,$,esc,money,today,cfg,reports,saveDocs,newId,increment,stop});
document.querySelectorAll('.nav button[data-page]').forEach(n=>n.onclick=()=>{stop();document.querySelectorAll('.nav button,.page').forEach(x=>x.classList.remove('active'));n.classList.add('active');$(n.dataset.page).classList.add('active')});
extras=initExtras({db,$,hist,batch:()=>hist.batch(),ref,DEF,conf,money,goPage:p=>document.querySelector(`.nav [data-page="${p}"]`).click()});
$('loginBtn').onclick=()=>signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value).catch(()=>alert('تعذر الدخول. تحقق من البيانات والاتصال.'));
$('logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,u=>{extras.license(u);extras.lock(u);hist.clear();unsub.forEach(f=>f());unsub=[];cart=[];uid=u?.uid;$('login').classList.toggle('hidden',!!u);$('app').classList.toggle('hidden',!u);
 for(const c of COLS)db[c]=[];
 if(u)unsub=COLS.map(c=>onSnapshot(collection(fs,'shops',uid,c),s=>{db[c]=s.docs.map(d=>({...d.data(),id:d.id}));if(c==='settings'){$('expiryDays').value=cfg().expiryDays.join(',');$('debtWarn').value=cfg().debtWarn;$('lowStock').value=cfg().lowStock;for(const [i,k] of [['sName','name'],['sPhone','phone'],['sAddr','address'],['sCur','currency']])$(i).value=cfg()[k]||'';$('sHij').value=cfg().hijri||0}render()}))});
document.querySelectorAll('[data-months]').forEach(x=>x.onclick=()=>$('expiry').value=addMonths(today(),+x.dataset.months));
let ocr;const local=p=>new URL(p,location.href).href;
function loadOcr(){return ocr??=(async()=>{if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=OCR_SRC;s.onload=ok;s.onerror=no;document.head.append(s)});
 const w=await Tesseract.createWorker('eng',1);
 await w.setParameters({tessedit_char_whitelist:'0123456789/.- ',tessedit_pageseg_mode:'11'});return w})().catch(e=>{ocr=null;throw e})}
let checking=false;
$('checkExp').onclick=async()=>{checking=true;await stop();$('saleStatus').textContent='صوّر تاريخ الانتهاء.';$('ocrFile').click()};
$('ocrBtn').onclick=async()=>{checking=false;await stop();$('ocrFile').click()};
$('ocrFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;$('ocrStatus').textContent='جارٍ قراءة التاريخ…';
 try{const img=await createImageBitmap(file),k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;
  const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.6)';x.drawImage(img,0,0,c.width,c.height);
  const date=parseDate((await(await loadOcr()).recognize(c)).data.text);
  if(checking){$('saleStatus').textContent=date?`${date}: ${date<today()?'⛔ منتهي الصلاحية':'✅ ساري'} — طابقه بالعبوة.`:'لم يُقرأ التاريخ.';return}
  if(date)$('expiry').value=date;$('ocrStatus').textContent=date?'قُرئ: '+date+' — راجعه قبل الحفظ.':'لم يُقرأ التاريخ. قرّب الكاميرا منه أو أدخله يدويًا.'}
 catch{$(checking?'saleStatus':'ocrStatus').textContent='تعذرت القراءة. يلزم الإنترنت في أول استخدام.'}};

