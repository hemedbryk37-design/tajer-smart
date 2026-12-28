export const UNITS=['قطعة / حبة','كيلو (كجم)','جرام','لتر','علبة / باكو','كرتونة','متر'];
export function initUnits({db,$,esc,money,stop,put}){
let item,worker;const KG=UNITS[1],r4=n=>Math.round(n*1e4)/1e4;
const opts=a=>[...new Set(a.filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('');
$('unit').innerHTML=[...UNITS,'أخرى (إدخال مخصص)'].map((u,i)=>`<option value="${i<UNITS.length?u:''}">${u}</option>`).join('');
const custom=()=>$('unitOther').classList.toggle('hidden',$('unit').value!=='');$('unit').onchange=custom;
const setUnit=u=>{u||=UNITS[0];const known=UNITS.includes(u);$('unit').value=known?u:'';$('unitOther').value=known?'':u;custom()};
function draw(){$('unitList').innerHTML=opts([...UNITS,...db.items.map(i=>i.unit)]);$('catList').innerHTML=opts(db.items.map(i=>i.category));$('supNames').innerHTML=opts(db.purchases.map(p=>p.supplier));$('custNames').innerHTML=opts(db.customers.map(c=>c.name));$('viaList').innerHTML=opts(['نقدًا','بطاقة','إنستاباي','فودافون كاش','تحويل بنكي',...db.sales.map(s=>s.via),...db.purchases.map(p=>p.via)]);
 $('weighed').innerHTML='<option value="">⚖️ أصناف الوزن (كيلو)…</option>'+db.items.filter(i=>i.unit===KG).map(i=>`<option value="${esc(i.id)}">${esc(i.name)} (${money(i.price)})</option>`).join('')}
const show=()=>{const w=+$('wKg').value||0;$('wSum').textContent=`${r4(w)} كجم = ${money(w*(item.price||0))}`};
const set=(w,from)=>{w=r4(w||0);if(from!=='wKg')$('wKg').value=w||'';if(from!=='wG')$('wG').value=r4(w*1000)||'';if(from!=='wAmt')$('wAmt').value=w?Math.round(w*item.price*100)/100:'';show()};
function open(i){if($('weigh').open)return;stop();item=i;$('wName').textContent=`${i.name}: ${money(i.price)} للكيلو`;$('wStatus').textContent='';set(0);$('wAmt').disabled=!(i.price>0);$('weigh').showModal()}
$('weighed').onchange=e=>{const i=db.items.find(x=>x.id===e.target.value);e.target.value='';if(i)open(i)};
$('wKg').oninput=()=>set(+$('wKg').value,'wKg');$('wG').oninput=()=>set($('wG').value/1000,'wG');$('wAmt').oninput=()=>set($('wAmt').value/item.price,'wAmt');
$('wQuick').onclick=e=>{if(e.target.dataset.w)set(+e.target.dataset.w)};
const add=()=>{const w=+$('wKg').value;if(!(w>0))return $('wStatus').textContent='حدد الوزن.';put(item,r4(w));$('weigh').close()};
$('wAdd').onclick=add;$('wClose').onclick=()=>$('weigh').close();
$('weigh').onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();e.stopPropagation();add()}};
const local=p=>new URL(p,location.href).href;
async function load(){if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
 const w=await Tesseract.createWorker('eng',1,{workerPath:local('ocr/worker.min.js'),corePath:local('ocr'),langPath:local('ocr'),workerBlobURL:false});await w.setParameters({tessedit_char_whitelist:'0123456789.',tessedit_pageseg_mode:'7'});return w}
function prep(img,invert){const k=Math.min(1,900/img.width),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.8) blur(2px)';x.drawImage(img,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),p=d.data;let m=0;for(let i=0;i<p.length;i+=4)m+=p[i];m/=p.length/4;for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=(p[i]>m)!==invert?255:0;x.putImageData(d,0,0);return c}
$('wOcr').onclick=()=>$('wFile').click();
$('wFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('wStatus').textContent='جارٍ قراءة الميزان…';
 try{worker??=load().catch(x=>{worker=null;throw x});const w=await worker,img=await createImageBitmap(f);let n=0;
  for(const inv of [false,true]){const t=(await w.recognize(prep(img,inv))).data.text.replace(/\s/g,''),m=t.match(/\d+\.\d+|\d+/);if(m){n=+m[0];if(!m[0].includes('.')&&m[0].length>2)n/=1000;if(n>0&&n<100)break;n=0}}
  if(n){set(n);$('wStatus').textContent=`قُرئ ${n} كجم. طابقه بشاشة الميزان ثم أضف.`}else $('wStatus').textContent='لم يُقرأ. قرّب الكاميرا من الأرقام أو أدخل الوزن.'}
 catch{$('wStatus').textContent='تعذرت القراءة. أدخل الوزن يدويًا.'}};
return {draw,open,setUnit,unit:()=>($('unit').value||$('unitOther').value.trim()||UNITS[0]),isKg:i=>i.unit===KG,KG}}
