export const norm=c=>{c=String(c||'').trim();return /^(\d{8}|\d{12,14})$/.test(c)?c.padStart(14,'0'):c};
const date=v=>{const y=2000+ +v.slice(0,2),m=+v.slice(2,4),d=+v.slice(4)||new Date(y,m,0).getDate();return `${y}-${v.slice(2,4)}-${String(d).padStart(2,'0')}`};
export function parseCode(raw){
 const s=String(raw||'').trim().replace(/^\](d2|C1|Q3)/,'').replace(/^\x1d/,'');
 const o={code:norm(s)};
 const put=(a,v)=>{if(a==='01')o.code=norm(v);if(a==='10')o.lot=v;if(a==='17')o.expiry=date(v);if(a==='11')o.production=date(v)};
 if(/^\(\d\d\)/.test(s)){for(const m of s.matchAll(/\((\d\d)\)([^(\x1d]*)/g))put(m[1],m[2]);return o}
 if(!/^01\d{14}/.test(s)&&!s.includes('\x1d'))return o;
 for(let i=0;i<s.length;){
  if(s[i]==='\x1d'){i++;continue}
  const a=s.slice(i,i+2),n={'01':14,'11':6,'13':6,'15':6,'17':6}[a];i+=2;
  if(n){put(a,s.slice(i,i+n));i+=n}
  else if(a==='10'||a==='21'){let j=s.indexOf('\x1d',i);if(j<0)j=s.length;put(a,s.slice(i,j));i=j}
  else break;
 }
 return o}
export const r3=n=>Math.round(n*1000)/1000;
export function fefo(batches,itemId,qty,today){
 const list=batches.filter(b=>b.itemId===itemId&&b.qty>0&&(!b.expiry||b.expiry>=today)).sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'));
 const out=[];let left=qty;
 for(const b of list){if(left<=0)break;const q=Math.min(b.qty,left);out.push({id:b.id,qty:q});left=r3(left-q)}
 return left>0?null:out}

export function addMonths(iso,n){const [y,m,d]=iso.split('-').map(Number),last=new Date(y,m+n,0).getDate();return new Date(y,m-1+n,Math.min(d,last)).toLocaleDateString('en-CA')}
export function parseDate(text){
 const t=String(text).replace(/\s*([\/.-])\s*/g,'$1'),out=[];
 for(const m of t.matchAll(/(?<!\d)(?:(20\d\d)[\/.-](\d\d?)(?:[\/.-](\d\d?))?|(?:(\d\d?)[\/.-])?(\d\d?)[\/.-](20\d\d|\d\d))(?!\d)/g)){
  let y=+(m[1]||m[6]);if(y<100)y+=2000;const mo=+(m[1]?m[2]:m[5]),last=new Date(y,mo,0).getDate(),d=+((m[1]?m[3]:m[4])||last);
  if(y>=2020&&y<=2045&&mo>=1&&mo<=12&&d>=1&&d<=last)out.push(`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`)}
 return out.sort().pop()||''}
