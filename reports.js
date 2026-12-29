export function initReports({db,$,esc,money,today,cfg,alerts}){
const day=at=>new Date(at).toLocaleDateString('en-CA'),sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const costOf=s=>s.cost??sum(s.used||[],u=>u.qty*(db.batches.find(b=>b.id===u.id)?.cost||0));
const name=id=>db.items.find(i=>i.id===id)?.name||'صنف';
const table=(h,r)=>`<table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${h.length}">لا توجد بيانات.</td></tr>`}</tbody></table>`;
const stock=()=>db.items.map(i=>{const b=db.batches.filter(x=>x.itemId===i.id&&x.qty>0),q=sum(b,x=>x.qty);return {i,q,cost:sum(b,x=>x.qty*(x.cost||0)),sale:q*(i.price||0)}}).filter(x=>x.q>0);
function range(){const p=$('rPeriod').value,d=new Date();if(p==='c')return [$('rFrom').value||'0000',$('rTo').value||'9999'];
 if(p==='m')d.setDate(1);else d.setDate(d.getDate()-+p);return [d.toLocaleDateString('en-CA'),today()]}
function build(){const t=$('rType').value;
 if(t==='sales'){const [a,z]=range(),l=db.sales.filter(s=>day(s.at)>=a&&day(s.at)<=z).sort((x,y)=>x.at.localeCompare(y.at)),all=sum(l,s=>s.total),cr=sum(l.filter(s=>s.type==='credit'),s=>s.total-(s.paid||0));
  return ['تقرير المبيعات والأرباح',`<p>من ${a} إلى ${z}<br>المبيعات: <b>${money(all)}</b>، النقدي: ${money(all-cr)}، الآجل: ${money(cr)}<br>صافي الربح (قبل المصروفات): <b>${money(all-sum(l,costOf))}</b></p>`+table(['التاريخ','النوع','الإجمالي','الربح'],l.map(s=>[new Date(s.at).toLocaleString('ar-EG'),s.type==='credit'?'آجل':'نقدي',money(s.total),money(s.total-costOf(s))]))]}
 if(t==='stock'){const l=stock();return ['تقرير جرد المخزون',`<p>قيمة التكلفة: <b>${money(sum(l,x=>x.cost))}</b>، قيمة البيع: <b>${money(sum(l,x=>x.sale))}</b></p>`+table(['الصنف','الكمية','التكلفة','البيع'],l.map(x=>[esc(x.i.name),+x.q.toFixed(3)+' '+esc(x.i.unit||''),money(x.cost),money(x.sale)]))]}
 if(t==='debts'){const c=db.customers.find(x=>x.id===$('rCust').value);
  if(c)return ['كشف حساب: '+esc(c.name),`<p>الرصيد المستحق: <b>${money(c.balance)}</b></p>`+table(['التاريخ','الحركة','المبلغ'],db.ledger.filter(l=>l.cid===c.id).sort((a,b)=>a.at.localeCompare(b.at)).map(l=>[new Date(l.at).toLocaleDateString('ar-EG'),{sale:'بيع آجل',pay:'سداد',open:'رصيد افتتاحي'}[l.type],money(l.amount)])),c];
  return ['تقرير الديون',`<p>الإجمالي: <b>${money(sum(db.customers,x=>x.balance))}</b></p>`+table(['العميل','الهاتف','الرصيد'],db.customers.filter(x=>x.balance>0).map(x=>[esc(x.name),esc(x.phone),money(x.balance)]))]}
 return ['تقرير النواقص والصلاحية',table(['التنبيه'],alerts().filter(a=>!db.customers.some(c=>a.t.startsWith(c.name+': رصيده'))).map(a=>[esc(a.t)]))]}
const hij=(d=new Date())=>new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'}).format(new Date(+d+(+cfg().hijri||0)*864e5));
function print(title,body,narrow){const s=cfg();$('print').innerHTML=`<header>${s.logo?.startsWith('data:image/')?`<img src="${esc(s.logo)}">`:''}<h2>${esc(s.name||'التاجر الذكي')}</h2><div>${esc(s.address)} ${esc(s.phone)}</div><h3>${title}</h3><small>${hij()}<br>${new Date().toLocaleString('ar-EG')}</small></header>${body}`;
 let st=$('pageCss');if(!st){st=document.createElement('style');st.id='pageCss';document.head.append(st)}
 st.textContent=narrow?'@page{size:80mm auto;margin:3mm}@media print{#print{width:72mm}}':'@page{size:A4;margin:12mm}';setTimeout(()=>window.print(),200)}
function wa(text,phone=''){let p=phone.replace(/\D/g,'').replace(/^00/,'');if(/^01\d{9}$/.test(p))p='2'+p;window.open(`https://wa.me/${p}?text=${encodeURIComponent(text)}`)}
for(const [id,n] of [['pA4',false],['p80',true]])$(id).onclick=()=>print(...build().slice(0,2),n);
$('rWa').onclick=()=>{const [t,b,c]=build(),d=document.createElement('div');d.innerHTML=b.replace(/<\/(tr|p)>|<br>/g,'$&\n').replace(/<\/t[dh]>/g,'$& | ');wa(t+'\n'+d.textContent,c?.phone)};
function draw(){const el=$('rCust'),v=el.value;el.innerHTML='<option value="">كل العملاء</option>'+db.customers.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');el.value=v;
 const [t,b]=build();$('report').innerHTML=`<h3>${t}</h3>${b}`}
for(const id of ['rType','rPeriod','rFrom','rTo','rCust'])$(id).onchange=draw;
function dashboard(a){const l=db.sales.filter(s=>day(s.at)===today()),k=stock();
 $('kSales').textContent=money(sum(l,s=>s.total));$('kSales2').textContent='صافي الربح: '+money(sum(l,s=>s.total-costOf(s)));
 $('kStock').textContent=money(sum(k,x=>x.cost));$('kStock2').textContent=db.items.length+' صنفًا، بسعر التكلفة';
 $('kDebt').textContent=money(sum(db.customers,c=>c.balance));$('kAlerts').textContent=a.length}
return {draw,dashboard,print,wa,hij,stock,costOf}}
