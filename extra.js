export const OCR_SRC='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
export function makeHistory({raw,rawInc,del,delField,ref,db,fail,changed}){
let undo=[],redo=[];
const inc=n=>({__inc:n});
const run=ops=>{const b=raw();for(const o of ops){const r=ref(o.c,o.id);if(o.t==='del'){b.delete(r);continue}const v=Object.fromEntries(Object.entries(o.v).map(([k,x])=>[k,x?.__inc!==undefined?rawInc(x.__inc):x?.__gone?delField():x]));o.t==='update'?b.update(r,v):o.merge?b.set(r,v,{merge:true}):b.set(r,v)}return b.commit().catch(e=>fail(e))};
const invert=ops=>ops.map(o=>{const d=db[o.c].find(x=>x.id===o.id);if(!d)return {t:'del',c:o.c,id:o.id};const {id,...p}=d;
 if(o.t==='del'||(o.t==='set'&&!o.merge))return {t:'set',c:o.c,id:o.id,v:structuredClone(p)};
 return {t:'update',c:o.c,id:o.id,v:Object.fromEntries(Object.entries(o.v).map(([k,x])=>[k,x?.__inc!==undefined?inc(-x.__inc):k in p?structuredClone(p[k]):{__gone:1}]))}}).reverse();
const batch=()=>{const ops=[],at=r=>({c:r.parent.id,id:r.id});return {set:(r,v,o)=>ops.push({t:'set',...at(r),v:structuredClone(v),merge:!!o?.merge}),update:(r,v)=>ops.push({t:'update',...at(r),v:structuredClone(v)}),delete:r=>ops.push({t:'del',...at(r),v:{}}),commit:()=>{if(ops.some(o=>o.c!=='settings')){undo.push({ops,back:invert(ops)});undo=undo.slice(-30);redo=[]}changed();return run(ops)}}};
const move=(from,to,k)=>{const h=from.pop();if(!h)return;to.push(h);changed();run(h[k])};
return {batch,inc,undo:()=>move(undo,redo,'back'),redo:()=>move(redo,undo,'ops'),clear:()=>{undo=[];redo=[]}}}

export function initExtras({db,$,hist,batch,ref,DEF,conf,money,goPage}){
let queue=Promise.resolve();
const modal=(msg,info)=>new Promise(ok=>{const d=document.createElement('dialog');d.className='ask';d.innerHTML='<h3>التاجر الذكي</h3><p></p><div class="actions"><button class="btn" value="1">موافق</button><button class="btn secondary" value="">إلغاء</button></div>';d.querySelector('p').textContent=msg;const [y,n]=d.querySelectorAll('button');if(info)n.remove();d.onclick=e=>{if(e.target.tagName==='BUTTON')d.close(e.target.value)};d.onclose=()=>{d.remove();ok(!!d.returnValue)};document.body.append(d);d.showModal();(info?y:n).focus()});
window.ask=(m,info)=>queue=queue.then(()=>modal(m,info));
window.alert=m=>{ask(m,true)};
const V='v14',toast=(m,ok=true)=>{const d=document.createElement('div');d.className='toast';d.style.background=ok?'#15803D':'#991B1B';d.textContent=m;document.body.append(d);setTimeout(()=>d.remove(),3000)};
const find=(c,id)=>db[c].find(x=>x.id===id),name=id=>find('items',id)?.name||'صنف';
document.addEventListener('click',async e=>{const t=e.target.closest('[data-rm]');if(!t)return;const [c,id]=t.dataset.rm.split(/:(.*)/s),d=find(c,id);if(!d)return;
 const label={items:()=>`الصنف «${d.name}» وكل دفعاته`,batches:()=>`دفعة «${name(d.itemId)}» (${d.lot||'بلا تشغيلة'}، كمية ${d.qty})`,customers:()=>`العميل «${d.name}» وكشف حسابه (رصيده ${money(d.balance)})`,sales:()=>`فاتورة البيع بقيمة ${money(d.total)} وإرجاع كمياتها`,purchases:()=>`فاتورة المورد «${d.supplier}» ودفعاتها`}[c]();
 if(!await ask('حذف '+label+'؟'))return;const b=batch(),rm=(c,i)=>b.delete(ref(c,i));
 if(c==='items')db.batches.filter(x=>x.itemId===id).forEach(x=>rm('batches',x.id));
 if(c==='customers')db.ledger.filter(x=>x.cid===id).forEach(x=>rm('ledger',x.id));
 if(c==='sales'){for(const u of d.used||[])if(find('batches',u.id))b.update(ref('batches',u.id),{qty:hist.inc(u.qty)});if(d.type==='credit'&&find('customers',d.cid)){b.update(ref('customers',d.cid),{balance:hist.inc(-(d.total-(d.paid||0)))});rm('ledger',id)}}
 if(c==='purchases'){const own=db.batches.filter(x=>x.created===d.at),sold=db.sales.some(s=>s.used?.some(u=>own.some(x=>x.id===u.id)));if(sold)return alert('لا يمكن الحذف: بيع من بضاعة هذه الفاتورة.');own.forEach(x=>rm('batches',x.id))}
 rm(c,id);b.commit();toast('تم الحذف. يمكنك التراجع.')});
$('undoBtn').onclick=hist.undo;$('redoBtn').onclick=hist.redo;
document.addEventListener('keydown',e=>{const typing=e.target.matches('input,textarea'),k=e.code;
 if((e.ctrlKey||e.metaKey)&&!typing&&(k==='KeyZ'||k==='KeyY')){e.preventDefault();return k==='KeyY'||e.shiftKey?hist.redo():hist.undo()}
 if(e.key!=='Enter'||e.repeat||e.isComposing||e.target.matches('textarea,button,summary,select,#saleCode'))return;
 const id=e.target.id;if(id==='barcode'){e.preventDefault();e.target.blur();return $('itemName').focus()}
 const by={email:'loginBtn',password:'loginBtn',discount:'cashBtn',paid:'cashBtn',payAmount:'payBtn',adminPin:'unlockFb',actName:'actBtn',actCode:'actBtn',sName:'saveStore',sPhone:'saveStore',sAddr:'saveStore',sCur:'saveStore',expiryDays:'saveSettings',debtWarn:'saveSettings',lowStock:'saveSettings'},page=document.querySelector('.page.active')?.id;
 const btn=$('inv').open?'inv80':by[id]||(e.target.closest('#rcv')?'saveBatch':0)||{customers:'saveCustomer',purchases:'supSave',zakat:'zPrint',reports:'pA4'}[page];
 if(btn){e.preventDefault();$(btn).click()}});
let armed=false;
addEventListener('pointerdown',()=>{if(!armed){history.pushState(1,'');armed=true}});
addEventListener('popstate',async()=>{if(!armed)return;history.pushState(1,'');if(!$('backBtn').disabled)return $('backBtn').click();if(await ask('هل تريد إغلاق التطبيق؟'))close()});
const close=()=>{$('saleStop').click();window.close();setTimeout(()=>$('bye').classList.remove('hidden'),300)};
let reg,asked=false;const sw=navigator.serviceWorker,apply=()=>{asked=true;sessionStorage.back=document.querySelector('.page.active').id;reg.waiting.postMessage('skip')};
const bar=()=>$('upd').classList.remove('hidden');
sw?.register('sw.js').then(r=>{reg=r;if(r.waiting&&sw.controller)bar();r.onupdatefound=()=>{const w=r.installing;w.onstatechange=()=>{if(w.state==='installed'&&sw.controller)bar()}}}).catch(()=>{});
sw?.addEventListener('controllerchange',()=>{if(asked)location.reload()});
$('updNow').onclick=apply;$('updLater').onclick=()=>$('upd').classList.add('hidden');
$('checkUpd').onclick=async()=>{try{await reg.update();const w=reg.installing;if(w)await new Promise(ok=>w.addEventListener('statechange',()=>['installed','redundant'].includes(w.state)&&ok()));reg.waiting?apply():toast('أنت على أحدث إصدار '+V)}catch{toast('تعذر التحقق. تأكد من الاتصال.',false)}};
if(sessionStorage.back){goPage(sessionStorage.back);delete sessionStorage.back;toast('✅ تم التحديث إلى '+V)}
const KEYS=Object.keys(DEF),F=k=>$('fb_'+k);
$('fbFields').innerHTML=KEYS.map(k=>`<div class="field"><label>${k}</label><input id="fb_${k}" dir="ltr" readonly></div>`).join('');
KEYS.forEach(k=>F(k).value=conf[k]||'');
const open=()=>!F(KEYS[0]).readOnly;
const spread=t=>{const lines=t.split('\n').map(x=>x.trim().replace(/^["']|["',]+$/g,'')).filter(Boolean);let n=0;KEYS.forEach((k,i)=>{const v=t.match(new RegExp(k+`["']?\\s*[:=]\\s*["']([^"']+)`))?.[1]??(lines.length===6&&!t.includes('apiKey')?lines[i]:null);if(v){F(k).value=v;n++}});toast(`وُزع ${n} من 6 مفاتيح`,n===6)};
$('unlockFb').onclick=async()=>{const p=$('adminPin').value;if(p.length<4)return alert('أدخل رمز المدير (4 خانات على الأقل). أول رمز تدخله يصبح رمز المدير.');const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(p)))].join('.');localStorage.pin??=h;if(localStorage.pin!==h)return alert('رمز المدير غير صحيح.');KEYS.forEach(k=>F(k).readOnly=false);$('adminPin').value='';toast('فُتح التعديل')};
$('fbFields').addEventListener('paste',e=>{const t=e.clipboardData.getData('text');if(open()&&(t.includes('\n')||t.includes('apiKey'))){e.preventDefault();spread(t)}});
$('pasteFb').onclick=async()=>{if(!open())return alert('افتح التعديل أولًا.');try{spread(await navigator.clipboard.readText())}catch{alert('الصق داخل أي خانة.')}};
$('saveFb').onclick=async()=>{if(!open())return alert('افتح التعديل أولًا.');const o=Object.fromEntries(KEYS.map(k=>[k,F(k).value.trim()]));if(Object.values(o).some(v=>!v))return alert('أكمل المفاتيح الستة.');if(await ask(`تغيير مشروع المزامنة إلى «${o.projectId}»؟`)){localStorage.fbcfg=JSON.stringify(o);location.reload()}};
$('resetFb').onclick=async()=>{if(open()&&await ask('استعادة مشروع Firebase الأصلي؟')){localStorage.removeItem('fbcfg');location.reload()}};
const P=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
document.querySelectorAll('input[type=date]').forEach(el=>{const w=document.createElement('span'),t=document.createElement('span');w.className='dwrap';el.before(w);w.append(el,t);
 const show=()=>{const v=P.get.call(el);t.innerHTML=v?`<bdi dir="ltr">${v.split('-').reverse().join('/')}</bdi>`:'يوم / شهر / سنة'};
 Object.defineProperty(el,'value',{get:()=>P.get.call(el),set:v=>{P.set.call(el,v);show()}});el.addEventListener('input',show);el.addEventListener('change',show);el.addEventListener('click',()=>{try{el.showPicker()}catch{}});show()});
document.querySelectorAll('.closeApp').forEach(b=>b.onclick=async()=>{if(await ask('هل تريد إغلاق تطبيق التاجر الذكي؟'))close()});
$('byeBack').onclick=()=>$('bye').classList.add('hidden');
const trail=[];let going=false;
const here=()=>document.querySelector('.page.active').id,top=()=>[...document.querySelectorAll('dialog[open]')].pop();
const refresh=()=>$('backBtn').disabled=here()==='dashboard'&&!trail.length&&!top();
document.addEventListener('click',e=>{const n=e.target.closest('.nav button[data-page]');if(n&&!going&&n.dataset.page!==here()){trail.push(here());if(trail.length>50)trail.shift()}},true);
function back(){const d=top();if(d)return d.close();let p=trail.pop();while(p===here())p=trail.pop();going=true;goPage(p||'dashboard');going=false;refresh()}
$('backBtn').onclick=back;
document.querySelectorAll('dialog').forEach(d=>{const b=document.createElement('button');b.type='button';b.className='btn secondary dlgBack';b.textContent='➡️ رجوع';b.onclick=()=>d.close();d.append(b)});
new MutationObserver(refresh).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','open']});refresh();
const top0=document.querySelector('header.top');new ResizeObserver(()=>document.documentElement.style.setProperty('--hh',top0.offsetHeight+'px')).observe(top0);
let tick=0;const pin=()=>{tick=0;const h=top0.offsetHeight;document.querySelectorAll('.page.active table').forEach(t=>{const r=t.getBoundingClientRect(),head=t.tHead;if(!head)return;const y=Math.max(0,Math.min(h-r.top,r.height-head.offsetHeight*2));for(const c of head.querySelectorAll('th'))c.style.transform=y?`translateY(${y}px)`:''})};
const queue2=()=>{tick||=requestAnimationFrame(pin)};addEventListener('scroll',queue2,{passive:true});addEventListener('resize',queue2);new MutationObserver(queue2).observe(document.querySelector('main'),{subtree:true,childList:true});
return {license:initLicense({$,DEF,conf})}}

function initLicense({$,DEF,conf}){
const PUB={"kty":"EC","x":"INeJ3lC62yxWDdb8CAuNDCmZV-wh4xHbP8AWYh4LVlM","y":"LitBN72UFgosn9hd8luZyi_-7RanzdmljN89kaqyYWI","crv":"P-256"},dev=localStorage.dev??=[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
const verify=async(n,code)=>{try{const k=await crypto.subtle.importKey('jwk',PUB,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,Uint8Array.from(atob(code.replace(/\s/g,'')),c=>c.charCodeAt(0)),new TextEncoder().encode(n.trim()+'|'+dev))}catch{return false}};
let ok=false;const unlock=()=>{ok=true;$('act').classList.add('hidden');if(localStorage.licName){$('sName').value=localStorage.licName;$('sName').readOnly=true}};
$('devId').textContent=dev;
$('actSend').onclick=()=>{const n=$('actName').value.trim();if(!n)return alert('اكتب اسم المتجر.');window.open('https://wa.me/?text='+encodeURIComponent(`طلب تفعيل\nالمتجر: ${n}\nبصمة الجهاز: ${dev}`))};
$('actBtn').onclick=async()=>{const n=$('actName').value.trim(),c=$('actCode').value;if(!await verify(n,c))return alert('الكود لا يطابق اسم المتجر وهذا الجهاز.');localStorage.licName=n;localStorage.lic=c;unlock()};
const saved=(async()=>{if(localStorage.owner||localStorage.lic&&await verify(localStorage.licName,localStorage.lic))unlock()})();
return async user=>{await saved;if(!ok&&user&&conf.projectId===DEF.projectId){localStorage.owner=1;unlock()}if(!ok)$('act').classList.remove('hidden')}}
