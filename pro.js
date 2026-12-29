import {OCR_SRC} from './extra.js';
export function initPro({db,$,esc,money,today,cfg,reports,saveDocs,newId,increment,stop}){
let cur,lines=[],worker;
const {print,wa,hij}=reports,clock=()=>$('clock').textContent=`${hij()} | ${new Date().toLocaleDateString('ar-EG')}${navigator.onLine?'':' | دون إنترنت'}`;
addEventListener('online',clock);addEventListener('offline',clock);setInterval(clock,6e4);
const table=(h,r)=>`<table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${h.length}">لا توجد بيانات.</td></tr>`}</tbody></table>`;
const no=s=>`${s.at.slice(2,10).replaceAll('-','')}-${s.id.slice(0,4).toUpperCase()}`;
const custom=s=>s.cname||db.customers.find(c=>c.id===s.cid)?.name||'عميل نقدي';
function invoice(s){const paid=s.type==='credit'?s.paid||0:s.paid||s.total;
 return `<p>فاتورة رقم: <b>${no(s)}</b><br>${hij(new Date(s.at))}<br>${new Date(s.at).toLocaleString('ar-EG')}<br>العميل: ${esc(custom(s))} (${s.type==='credit'?'آجل':'نقدي'})${s.via?'<br>طريقة الدفع: '+esc(s.via):''}</p>`+table(['الصنف','الكمية','السعر','الإجمالي'],s.lines.map(l=>[esc(l.name),l.qty+' '+esc(l.unit||''),money(l.price),money(l.qty*l.price)]))+`<p>الخصم: ${money(s.discount)}<br><b>الصافي: ${money(s.total)}</b><br>المدفوع: ${money(paid)}<br>الباقي ${s.type==='credit'?'على العميل':'للعميل'}: ${money(Math.abs(paid-s.total))}</p>`}
function show(s){cur=s;const c=cfg();$('invBody').innerHTML=`<div style="text-align:center">${c.logo?.startsWith('data:image/')?`<img src="${esc(c.logo)}" style="max-height:60px">`:''}<h2>${esc(c.name||'التاجر الذكي')}</h2><small>${esc(c.address)} ${esc(c.phone)}</small></div>`+invoice(s);$('inv').showModal()}
const out=narrow=>{$('inv').close();print('فاتورة مبيعات',invoice(cur),narrow)};
$('invA4').onclick=()=>out(false);$('inv80').onclick=()=>out(true);$('invClose').onclick=()=>$('inv').close();$('viewInv').onclick=()=>show(cur);
$('invWa').onclick=()=>wa([cfg().name||'التاجر الذكي','فاتورة '+no(cur),hij(new Date(cur.at)),...cur.lines.map(l=>`${l.name} × ${l.qty} ${l.unit||''} = ${money(l.qty*l.price)}`),'الخصم: '+money(cur.discount),'الصافي: '+money(cur.total)].join('\n'),db.customers.find(c=>c.id===cur.cid)?.phone);
$('salesList').onclick=e=>{const s=db.sales.find(x=>x.id===e.target.dataset.id);if(s)show(s)};
const clean=t=>t.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').replace(/[٬,]/g,'');
const key=n=>String(n).trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ');
function parse(text){return clean(text).split('\n').flatMap(l=>{if(/اجمالي|إجمالي|الإجمالى|المجموع|ضريب|خصم|total|فاتورة|تاريخ|هاتف/i.test(l))return [];
 const n=(l.match(/(?<![\p{L}\d])\d+(\.\d+)?(?![\p{L}\d])/gu)||[]).map(Number),name=l.replace(/(?<![\p{L}\d])[\d.]+(?![\p{L}\d])/gu,'').replace(/[^\p{L}\d ]/gu,' ').replace(/\s+/g,' ').trim();
 if(name.length<2||n.length<2)return [];let [q,c]=n.slice(-2);
 if(n.length>2){const [a,b,t]=n.slice(-3);[q,c]=Math.abs(a*b-t)<1?[a,b]:[b,t]}
 return [{name,qty:q,cost:c}]})}
const match=n=>db.items.find(i=>key(i.name)===key(n));
function drawLines(){$('supLines').innerHTML=lines.map((l,i)=>`<tr>${['name','unit','qty','cost','price','expiry'].map(k=>`<td><input data-i="${i}" data-k="${k}" ${k==='name'?'list="itemNames"':k==='unit'?'list="unitList"':k==='expiry'?'type="date" style="direction:ltr"':'type="number" min="0" step="any"'} value="${esc(l[k]??(k==='price'?match(l.name)?.price??'':k==='unit'?match(l.name)?.unit??'':''))}">${k==='name'?`<small class="muted">${match(l.name)?'موجود':'جديد'}</small>`:''}</td>`).join('')}<td><button class="btn danger" data-del="${i}">×</button></td></tr>`).join('')}
$('supLines').onchange=e=>{const {i,k}=e.target.dataset;lines[i][k]=k==='name'||k==='unit'||k==='expiry'?e.target.value:+e.target.value;drawLines()};
$('supLines').onclick=async e=>{const i=e.target.dataset.del;if(i!==undefined&&await ask(`حذف سطر «${lines[i].name||'بلا اسم'}»؟`)){lines.splice(i,1);drawLines()}};
$('supRow').onclick=()=>{lines.push({name:'',qty:1,cost:0});drawLines()};
for(const [b,c] of [['supCam',true],['supPick',false]])$(b).onclick=async()=>{await stop();const f=$('supFile');c?f.setAttribute('capture','environment'):f.removeAttribute('capture');f.click()};
const local=p=>new URL(p,location.href).href;
async function ocr(){if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=OCR_SRC;s.onload=ok;s.onerror=no;document.head.append(s)});
 return Tesseract.createWorker(['ara','eng'],1)}
$('supFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('supStatus').textContent='جارٍ قراءة الفاتورة…';
 try{const img=await createImageBitmap(f),k=Math.min(1,2200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.4)';x.drawImage(img,0,0,c.width,c.height);
  worker??=ocr().catch(e=>{worker=null;throw e});const found=parse((await(await worker).recognize(c)).data.text);lines.push(...found);drawLines();$('supStatus').textContent=`قُرئ ${found.length} سطرًا. راجع كل الأسماء والأرقام قبل الاعتماد.`}
 catch{$('supStatus').textContent='تعذرت القراءة. أضف السطور يدويًا.'}};
$('supSave').onclick=()=>{const supplier=$('supName').value.trim(),type=$('supPay').value;
 if(!supplier||!lines.length||lines.some(l=>!l.name.trim()||!(l.qty>0)||!(l.cost>=0)))return alert('أدخل المورد وراجع السطور.');
 const at=new Date().toISOString(),ops=[],made={};
 for(const l of lines){const old=match(l.name),id=old?.id||(made[key(l.name)]??=newId()),price=l.price??old?.price??0;
  const unit=l.unit?.trim()||old?.unit||'قطعة / حبة';ops.push(['items',id,old?{price,unit}:{name:l.name.trim(),barcode:'S-'+id.slice(0,8),price,unit}],['batches',newId(),{itemId:id,qty:l.qty,cost:l.cost,lot:'',production:'',expiry:l.expiry||'',created:at}])}
 if(ops.length>490)return alert('قسّم الفاتورة.');
 ops.push(['purchases',newId(),{at,supplier,type,via:$('supVia').value.trim(),paid:type==='cash',total:lines.reduce((s,l)=>s+l.qty*l.cost,0),lines}]);
 saveDocs(ops);lines=[];drawLines();$('supName').value=$('supVia').value='';$('supStatus').textContent='أضيفت الفاتورة للمخزون.'};
$('supList').onclick=async e=>{const id=e.target.dataset.id;if(id&&await ask('تأكيد سداد الفاتورة كاملة؟'))saveDocs([['purchases',id,{paid:true}]])};
let touched=new Set();
function zakat(){const v={zStock:reports.stock().reduce((s,x)=>s+($('zBasis').value==='cost'?x.cost:x.sale),0),zRec:db.customers.reduce((s,c)=>s+c.balance,0),zSup:db.purchases.filter(p=>!p.paid).reduce((s,p)=>s+p.total,0),zCash:+cfg().zCash||0,zGold:+cfg().gold||0};
 for(const [k,x] of Object.entries(v))if(!touched.has(k))$(k).value=Math.round(x*100)/100;if(!touched.has('zStart'))$('zStart').value=cfg().zakatStart||'';calc()}
function calc(){const n=k=>+$(k).value||0,base=n('zStock')+n('zCash')+n('zRec')-n('zSup'),nisab=85*n('zGold');
 $('zOut').textContent=!nisab?'أدخل سعر الذهب.':`الوعاء: ${money(base)} | النصاب: ${money(nisab)} | ${base>=nisab?'الزكاة: '+money(base*.025):'دون النصاب'}`}
for(const k of ['zStock','zCash','zRec','zSup','zGold','zStart'])$(k).oninput=()=>{touched.add(k);calc()};
$('zBasis').value=localStorage.zBasis||'sale';$('zBasis').onchange=()=>{localStorage.zBasis=$('zBasis').value;touched.delete('zStock');zakat()};
const dm=d=>new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric'}).format(d);
function nextDue(start){const a=new Date(start+'T12:00');for(let d=356;d>=350;d--){const x=new Date(+a+d*864e5);if(dm(x)===dm(a))return x}return new Date(+a+354*864e5)}
$('zRemind').onclick=()=>{const s=$('zStart').value;if(!s)return alert('حدد بداية الحول.');const d=nextDue(s);
 saveDocs([['settings','main',{zakatStart:s,zakatDue:d.toLocaleDateString('en-CA'),gold:+$('zGold').value||0,zCash:+$('zCash').value||0}]]);alert('موعد الزكاة: '+hij(d)+' الموافق '+d.toLocaleDateString('ar-EG')+'. يظهر التنبيه داخل التطبيق قبله بثلاثين يومًا.')};
$('zPrint').onclick=()=>print('تقرير زكاة التجارة',table(['البند','المبلغ'],[[$('zBasis').value==='cost'?'البضاعة بسعر الشراء (التكلفة)':'البضاعة بسعر البيع (السوقي)','zStock'],['النقدية','zCash'],['الديون المرجوّة','zRec'],['ديون الموردين','zSup'],['سعر جرام الذهب','zGold']].map(([t,k])=>[t,money($(k).value)]))+`<p><b>${esc($('zOut').textContent)}</b></p>`,false);
function draw(){clock();zakat();
 $('salesList').innerHTML=table(['رقم','العميل','الصافي',''],[...db.sales].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,50).map(s=>[no(s),esc(custom(s)),money(s.total),`<button class="btn secondary" data-id="${esc(s.id)}">🧾</button> <button class="btn danger" data-rm="sales:${esc(s.id)}">🗑️</button>`]));
 $('supList').innerHTML=table(['المورد','التاريخ','الإجمالي','الحالة',''],[...db.purchases].sort((a,b)=>b.at.localeCompare(a.at)).map(p=>[esc(p.supplier),hij(new Date(p.at)),money(p.total),p.paid?'مسددة':`<button class="btn credit" data-id="${esc(p.id)}">آجلة: سداد</button>`,`<button class="btn danger" data-rm="purchases:${esc(p.id)}">🗑️</button>`]));
 if(!$('itemNames')){const d=document.createElement('datalist');d.id='itemNames';document.body.append(d)}$('itemNames').innerHTML=db.items.map(i=>`<option value="${esc(i.name)}">`).join('')}
return {draw,sold:s=>cur=s}}
