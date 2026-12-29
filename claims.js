export function initClaims({db,$,esc,money,cfg,reports,saveDocs}){
const DEF='السلام عليكم {الاسم}،\nنذكّركم بلطف من «{المتجر}» بالمبلغ المستحق: {المبلغ}.\n{التفاصيل}\nنشكر لكم حسن تعاملكم، ويسعدنا سدادكم في الوقت المناسب لكم.';
const find=id=>db.customers.find(c=>c.id===id),debtors=()=>db.customers.filter(c=>c.balance>0);
const no=s=>`${s.at.slice(2,10).replaceAll('-','')}-${s.id.slice(0,4).toUpperCase()}`,dates=s=>`${reports.hij(new Date(s.at))} الموافق ${new Date(s.at).toLocaleDateString('ar-EG')}`;
function details(c){let left=c.balance;const open=[];
 for(const s of db.sales.filter(s=>s.type==='credit'&&s.cid===c.id).sort((a,b)=>b.at.localeCompare(a.at))){const due=Math.min(s.total-(s.paid||0),left);if(due>0){open.push({s,due});left=Math.round((left-due)*100)/100}}
 if(open.length===1&&left<=0){const {s,due}=open[0];return `فاتورة ${no(s)} بتاريخ ${dates(s)}\nالمتبقي منها: ${money(due)}\nالأصناف: ${s.lines.slice(0,5).map(l=>`${l.name} × ${l.qty} ${l.unit||''}`.trim()).join('، ')}${s.lines.length>5?'…':''}`}
 const total=db.ledger.filter(l=>l.cid===c.id&&l.type!=='pay').reduce((n,l)=>n+l.amount,0)||c.balance;
 return `إجمالي المشتريات الآجلة: ${money(total)}\nالمسدد: ${money(Math.max(0,total-c.balance))}\nصافي المستحق: ${money(c.balance)}`+(open.length?'\nالفواتير غير المسددة:\n'+open.reverse().map(x=>`• ${no(x.s)} (${money(x.due)})`).join('\n'):'')+(left>0?`\nرصيد سابق: ${money(left)}`:'')}
const message=c=>{const v={'{الاسم}':c.name,'{المتجر}':cfg().name||'التاجر الذكي','{المبلغ}':money(c.balance),'{التفاصيل}':details(c)};return (cfg().claimTpl||DEF).replace(/\{(الاسم|المتجر|المبلغ|التفاصيل)\}/g,k=>v[k])};
const mark=id=>saveDocs([['settings','main',{claims:{...cfg().claims,[id]:new Date().toISOString()}}]]);
const send=c=>{reports.wa(message(c),c.phone||'');mark(c.id)};
const last=id=>cfg().claims?.[id]?'آخر مطالبة: '+new Date(cfg().claims[id]).toLocaleDateString('ar-EG'):'';
const buttons=c=>c.balance>0?`<button class="btn" data-claim="${esc(c.id)}">📲 مطالبة واتساب</button> <button class="btn secondary" data-voice="${esc(c.id)}">🎙️ مطالبة صوتية</button>`:'';
let rec,stream,file,url,cur,queue=[],pos=0;
const off=()=>{if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop());stream=null};
function voice(c){cur=c;file=null;$('vName').textContent=c.name;$('vAmt').textContent='المستحق: '+money(c.balance);$('vStatus').textContent='';$('vPlay').classList.add('hidden');$('vOut').classList.add('hidden');$('vRec').textContent='🎙️ بدء التسجيل';$('voice').showModal()}
$('vRec').onclick=async()=>{if(rec?.state==='recording')return rec.stop();
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch{return $('vStatus').textContent='تعذر فتح الميكروفون. اسمح بالإذن.'}
 if(!$('voice').open)return off();
 const type=['audio/mp4','audio/ogg;codecs=opus','audio/webm;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t)),parts=[],c=cur,r=rec=new MediaRecorder(stream,type?{mimeType:type}:{}),t0=Date.now();
 const tick=setInterval(()=>$('vStatus').textContent=`● جارٍ التسجيل ${Math.round((Date.now()-t0)/1000)} ث`,500);
 r.ondataavailable=e=>parts.push(e.data);
 r.onstop=()=>{clearInterval(tick);off();if(c!==cur||!$('voice').open)return;const m=r.mimeType.split(';')[0]||'audio/webm';file=new File(parts,`مطالبة-${c.name}.${m.includes('mp4')?'m4a':m.split('/')[1]}`,{type:m});
  URL.revokeObjectURL(url);$('vPlay').src=url=URL.createObjectURL(file);$('vPlay').classList.remove('hidden');$('vOut').classList.remove('hidden');$('vRec').textContent='🎙️ إعادة التسجيل';$('vStatus').textContent='استمع ثم شارك أو نزّل.'};
 r.start();$('vRec').textContent='⏹️ إيقاف';$('vPlay').classList.add('hidden');$('vOut').classList.add('hidden')};
$('vShare').onclick=async()=>{if(!navigator.canShare?.({files:[file]}))return $('vStatus').textContent='المشاركة غير مدعومة هنا. نزّل الملف وأرفقه في واتساب.';try{await navigator.share({files:[file]});mark(cur.id)}catch{}};
$('vDown').onclick=()=>{const a=document.createElement('a');a.href=url;a.download=file.name;a.click();mark(cur.id)};
$('vClose').onclick=()=>$('voice').close();$('voice').onclose=off;
function step(){const c=find(queue[pos]);if(!c){$('bulk').close();return alert('انتهت المطالبات.')}
 $('bName').textContent=`${pos+1} من ${queue.length}: ${c.name}`;$('bInfo').textContent=`${money(c.balance)} ${c.phone?'':'(بلا رقم هاتف)'} ${last(c.id)}`;$('bMsg').textContent=message(c)}
for(const b of document.querySelectorAll('.bulkStart'))b.onclick=()=>{queue=debtors().map(c=>c.id);pos=0;if(!queue.length)return alert('لا يوجد مدينون.');$('bulk').showModal();step()};
$('bSend').onclick=()=>{send(find(queue[pos]));pos++;step()};$('bSkip').onclick=()=>{pos++;step()};$('bClose').onclick=()=>$('bulk').close();
document.addEventListener('click',e=>{const t=e.target.closest('[data-claim],[data-voice]');if(!t)return;const c=find(t.dataset.claim||t.dataset.voice);if(c)t.dataset.claim?send(c):voice(c)});
new MutationObserver(()=>{if($('rType').value!=='debts'||$('report').querySelector('[data-claim]'))return;const c=find($('rCust').value);
 if(c){if(c.balance>0){const d=document.createElement('div');d.className='actions';d.innerHTML=buttons(c);$('report').append(d)}return}
 $('report').querySelectorAll('tbody tr').forEach((tr,i)=>{const x=debtors()[i];if(x){const td=tr.insertCell();td.innerHTML=buttons(x)+`<br><small>${last(x.id)}</small>`}})}).observe($('report'),{childList:true});
let dirty=false;$('claimTpl').oninput=()=>dirty=true;
$('saveTpl').onclick=()=>{saveDocs([['settings','main',{claimTpl:$('claimTpl').value.trim()||DEF}]]);dirty=false;alert('حُفظ القالب.')};
return {buttons,last,draw(){if(!dirty)$('claimTpl').value=cfg().claimTpl||DEF}}}
