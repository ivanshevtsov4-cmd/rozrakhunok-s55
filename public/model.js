'use strict';
const Model=(()=>{
const duties=['ЧК','ДК','ЧЖГ','ДЖГ','Н27'];
const categories=['В/н',...duties,'Зв','Л/р','Ш','В','Вд'];
const names={'В/н':'У наявності','ЧК':'Черговий курсу','ДК':'Днювальний курсу','ЧЖГ':'Чергова ЖГ','ДЖГ':'Днювальна ЖГ','Н27':'Наряд 27 НК','Зв':'Звільнення','Л/р':'Ліжковий режим','Ш':'Шпиталь','В':'Відпустка','Вд':'Відрядження'};
const slotNames=['ЧК','ДК','ДК','ЧЖГ','ДЖГ','ДЖГ','Н27','Н27','Н27','Н27'];
const buildings=['12 НК','18 НК','20 НК','27 НК','17 НК','7 НК','24 НК','ФВ','СР'];
const locations=['31 НК','18 НК','18 гуртожиток','НТБ','20 гуртожиток','12 НК'];
const roleName=k=>({'СТ':'Старшина курсу','КГ':'Командир групи','КВ':'Командир відділення','КВ-1':'Командир 1 відділення','КВ-2':'Командир 2 відділення'}[k]||'Курсант');
const rank=k=>['КГ','КВ','КВ-1','КВ-2','СТ'].includes(k)?'мол. с-т':'сол.';
const next=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const format=d=>d.split('-').reverse().join('.');
function clock(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute}}
const shift=(d,t)=>t<'18:00'?next(d,-1):d;
function at(db,id,d,t){const dt=d+'T'+t;return db.events.findLast(e=>e.id===id&&(!e.start||dt>=e.start+'T'+(e.fromTime||'00:00'))&&(!e.end||(e.status==='Зв'&&e.toTime?dt<e.end+'T'+e.toTime:dt<=e.end+'T'+(e.toTime||'23:59'))))}
function roster(db,d,t){const slot=db.slots[shift(d,t)]||[],day=db.days[d],posts=new Map();slot.forEach((v,i)=>{if(v&&!posts.has(v))posts.set(v,slotNames[i])});return db.people.map((p,id)=>{const ev=at(db,id,d,t),scheduled=posts.get(p.name)||'';return {...p,id,ev,scheduled,status:scheduled||ev?.status||'В/н',place:day?.assign[id]||''}}).filter(p=>p.active)}
function loadPlan(db,plan){
 if(!plan||db.demo)return;
 db.plan=plan;
 for(let [b,rooms] of Object.entries(plan.rooms))db.rooms[b]=[...new Set([...rooms,...(db.rooms[b]||[])])];
 for(let [d,groups] of Object.entries(plan.week)){
  let day=db.lessons[d]??={};
  for(let g of Object.keys(groups))if(!Object.hasOwn(day,g))day[g]=pdfRows(db,d,g)
 }
}
function pdfRows(db,d,g){return (db.plan?.week?.[d]?.[g]||[]).map(([building,room,note],i)=>({building,room,note,num:i+1,auto:true,count:0,source:'pdf18'}))}
function interval(db,d,t){
 if(!db.plan||d+'T'+t<db.plan.start+'T08:00')return null;
 const sun=new Date(d+'T12:00Z').getUTCDay()===0,mode=!sun&&t>='08:00'&&t<'18:00'?'day':'night';
 const on=sun?next(d,-1):mode==='day'||t>='18:00'?d:next(d,-1);
 const anchor=mode==='night'&&new Date(on+'T12:00Z').getUTCDay()===0?next(on,-1):on;
 const end=mode==='day'?d:next(anchor,new Date(anchor+'T12:00Z').getUTCDay()===6?2:1);
 const key=anchor+'-'+mode,settings=db.intervals?.[key]||{},variant=[0,1,2].includes(settings.variant)?settings.variant:0;
 const label=mode==='day'?'День':sun?'Неділя':'Ніч';
 const period=mode==='day'?'08:00 – 18:00':format(anchor).slice(0,5)+' 18:00 – '+format(end).slice(0,5)+' 08:00';
 return {key,mode,variant,settings,label,period}
}
function distribute(db,all,d,t,manual){
 const window=interval(db,d,t);
 if(!window)return manual;
 const {key,settings,mode,variant}=window,places=[],assign={},routes=db.plan.routes[mode],overrides=settings.byVariant?.[variant]||{},outside=['Зв','Ш','В','Вд'];
 const add=name=>{let entry=places.find(p=>p.name===name);if(!entry){entry={name,lead:'',display:'',phone:'',count:null,groups:[],refs:[]};places.push(entry)}return entry};
 for(let route of routes){
  const place=add(route.names[variant]);place.groups.push(...route.groups);
  if(route.reference)place.refs.push(route.reference);
  if(!place.lead&&route.lead)place.lead=route.lead
 }
 for(let p of all){
  let route=routes.find(r=>p.status==='Л/р'?!r.groups.length:r.groups.includes(p.group));
  const original=manual?.assign?.[p.id],custom=overrides.assign?.[p.id];
  p.place=outside.includes(p.status)?'':custom||(p.status==='Л/р'?route?.names[variant]:(variant===0?original:'')||route?.names[variant])||'';
  if(p.place){assign[p.id]=p.place;add(p.place)}
 }
 for(let p of places){
  p.regular=p.lead;p.swap=(db.leadSwaps||[]).find(x=>x.place===p.name&&x.from<=d&&x.to>=d);const changed=p.swap?.name??overrides.leads?.[p.name];
  if(changed!==undefined)p.lead=changed;
  const person=all.find(x=>x.name===p.lead);p.display=person?person.rank+' '+person.name:'';
 }
 const out=all.filter(x=>outside.includes(x.status));
 return {...window,planned:true,assign,places,mode:'people',out,overrides}
}
function edits(db,day){
 const cfg=((db.intervals??={})[day.key]??={});
 return (cfg.byVariant??={})[day.variant]??={assign:{},leads:{}}
}
function projection(s){
 let lines=['С5 ('+s.all.length+'):',...s.places.filter(p=>p.n).map(p=>p.name+': '+p.n+(p.display&&!p.issue?' ('+p.display+(p.swap?', по '+format(p.swap.to):'')+')':p.issue?' (старшого уточнити)':''))];
 for(let k of ['Зв','Ш','В','Вд']){let n=s.day.out.filter(p=>p.status===k).length;if(n)lines.push(k+': '+n+(k==='Зв'?' (в безпечних місцях)':''))}
 return lines.join('\n')
}


function calc(db,d,t){const all=roster(db,d,t),present=all.filter(p=>p.status==='В/н'),duty=all.filter(p=>duties.includes(p.status)),away=all.filter(p=>p.status!=='В/н'&&!duties.includes(p.status)),leave=away.filter(p=>p.status==='Зв'),dk=shift(d,t),slots=db.slots[dk]||[],core=duty.filter(p=>['ЧК','ДК'].includes(p.status)),day=distribute(db,all,d,t,db.days[d])||{places:db.template.map(name=>({name,count:null,lead:'',display:'',phone:''})),assign:{},mode:'count'},issues=[];
if(all.length!==124)issues.push('З/с має становити 124 особи.');
let jg=duty.filter(p=>['ЧЖГ','ДЖГ'].includes(p.status));if(jg.length&&(jg.filter(p=>p.status==='ЧЖГ').length!==1||jg.filter(p=>p.status==='ДЖГ').length!==2))issues.push('Неповний ЖГ — потрібні ЧЖГ і двоє ДЖГ.');
if(slots.filter(Boolean).length!==new Set(slots.filter(Boolean)).size)issues.push('Одну людину призначено двічі.');
if(all.some(p=>p.ev&&p.scheduled&&p.ev.status!==p.scheduled))issues.push('Під час наряду іншу позначку призупинено. Звірте період.');
let places=day.places.map(p=>{let assigned=all.filter(x=>x.place===p.name&&x.status!=='Зв').length,lead=all.find(x=>x.name===p.lead);return {...p,assigned,n:day.mode==='people'?assigned:p.count,issue:p.lead&&(!lead||lead.status!=='В/н'||lead.place!==p.name)?(lead?.status==='В/н'?'Звірити місце':lead?.status||'Звірити ПІБ'):''}});
const missing=(k,n)=>Math.max(0,n-duty.filter(p=>p.status===k).length);
const n27=slots.slice(6).some(Boolean)||duty.some(p=>p.status==='Н27'),hasJG=slots.slice(3,6).some(Boolean)||jg.length>0;
const gaps=missing('ЧК',1)+missing('ДК',2)+(hasJG?missing('ЧЖГ',1)+missing('ДЖГ',2):0)+(n27?missing('Н27',4):0);
const openPosts=['ЧК','ДК',...(hasJG?['ЧЖГ','ДЖГ']:[]),...(n27?['Н27']:[])].map(k=>[k,missing(k,slotNames.filter(a=>a===k).length)]).filter(([,n])=>n>0).map(([k,n])=>k+(n>1?' × '+n:'')).join(', ');
if(openPosts)issues.push('Зміна за '+format(dk)+' · Потрібно звірити '+openPosts+'.');
if(!gaps&&core.length!==3)issues.push('Перевірте кількість ЧК і ДК.');
for(let n of slots)if(n&&!all.some(p=>p.name===n))issues.push('Звірте з відомістю — '+n+'.');
if(day.planned)places=places.filter(p=>p.n>0);let sum=places.reduce((n,p)=>n+(p.n??0),0);return {openPosts,gaps,all,present,duty,away,leave,day,places,sum,issues,coreOk:!gaps&&core.filter(x=>x.status==='ЧК').length===1&&core.filter(x=>x.status==='ДК').length===2,ok:sum+(day.planned?day.out.length:leave.length)===all.length}}
const pair=a=>a.length+'/'+a.filter(x=>x.female).length;
function report(s,d,t){const lines=['Розрахунок о/с С5 курсу станом на '+t+' '+format(d),'З/с – '+pair(s.all),'В/н – '+(s.coreOk?pair(s.present):'уточнюється (до '+Math.max(0,s.present.length-s.gaps)+')'),'','Н – '+pair(s.duty),...s.duty.slice().sort((a,b)=>duties.indexOf(a.status)-duties.indexOf(b.status)).map(p=>p.status+': '+p.rank+' '+p.name)];for(const k of ['Л/р','Зв','Ш','В','Вд']){let rows=s.away.filter(p=>p.status===k);if(!rows.length)continue;lines.push('',k+' – '+pair(rows)+':',...rows.map(p=>{let info=[k==='Л/р'?p.group:'',p.ev?.note,k!=='Зв'&&p.ev?.end?'по '+format(p.ev.end).slice(0,5):''].filter(Boolean);return p.rank+' '+p.name+(info.length?' ('+info.join(', ')+')':'')}))}if(!s.coreOk)lines.push('','Попередні дані. '+(s.openPosts?'До звірки — '+s.openPosts+'.':'Потрібна звірка наряду.'));return lines.join('\n')}
function shelterReport(s){if(!s.sum)return '';if(s.day.planned)return projection(s);return ['С5 ('+s.all.length+'):',...s.places.filter(p=>p.n).map(p=>p.name+': '+p.n+(p.display?' ('+[p.display,p.phone].filter(Boolean).join(', ')+')':'')),...(s.leave.length?['Зв: '+s.leave.length+' (в безпечних місцях)']:[])].join('\n')}
function lessonDay(db,d,selected=db.time){const cache={};const day=structuredClone(db.lessons[d]||{});for(let [g,rows] of Object.entries(day))for(let row of rows)if(row.auto){let t=row.time||selected||'13:30';const snap=cache[t]??=calc(db,d,t);row.count=snap.present.filter(p=>p.group===g).length;row.pending=!snap.coreOk}return day}
function lessonReport(db,d,g,selected){let day=lessonDay(db,d,selected),groups=g?[g]:Object.keys(day).sort();return ['Розрахунок на пари станом на '+format(d).slice(0,5),...groups.filter(gr=>day[gr]?.length).flatMap(gr=>['',gr,...day[gr].map(p=>p.num+' пара: '+p.building+(p.room?', '+p.room+' ауд':'')+(p.note?' · '+p.note:'')+' ('+(p.pending?'до ':'')+p.count+' о/с)')])].join('\n')}
function demo(){let d='2026-12-11';const people=Array.from({length:124},(_,i)=>({name:'Курсант '+String(i+1).padStart(3,'0'),group:'С-'+(i<25?51:i<48?52:i<77?53:i<99?54:55),female:i<23,rank:i%25<3?'мол. с-т':'сол.',role:i%25===0?'КГ':'Курсант',unit:'',active:true})),places=[46,38,24,15].map((count,i)=>({name:'Укриття '+(i+1),count,lead:people[25*i].name,display:people[25*i].name,phone:''}));return {version:1,demo:true,date:d,time:'08:00',people,events:[6,15,35,64,72,83,104].map((id,i)=>({id,status:i===6?'Зв':'Л/р',start:d,end:d,note:''})),slots:{'2026-12-10':[people[1].name,people[8].name,people[9].name]},days:{[d]:{mode:'count',assign:Object.fromEntries(places.map((p,i)=>[25*i,p.name])),places}},lessons:{}}}
function normalize(db){if(db?.people?.length&&db.demo)db.people.forEach((p,i)=>p.female=i<23);if(!db||db.version!==1||!Array.isArray(db.people)||db.people.filter(p=>p.active).length!==124||!Array.isArray(db.events)||!db.slots||!db.days||!Object.values(db.days).length)throw Error('Потрібна книга або резервна копія з чинним списком 124 осіб.');if(new Set(db.people.map(p=>p.name)).size!==db.people.length||db.people.some(p=>typeof p.name!=='string'||typeof p.group!=='string'))throw Error('Перевірте поіменний список.');for(const e of db.events)if(!db.people[e.id]||!categories.includes(e.status))throw Error('Невідома позначка О/С.');for(const a of Object.values(db.slots))if(!Array.isArray(a)||a.length>10||a.some(n=>typeof n!=='string'))throw Error('Некоректна зміна.');for(const day of Object.values(db.days))if(!Array.isArray(day.places)||!day.assign||day.places.some(p=>typeof p.name!=='string'||p.count!=null&&(!Number.isInteger(p.count)||p.count<0||p.count>124)))throw Error('Перевірте укриття.');if(db.people.filter(p=>p.active&&p.female).length!==23)throw Error('За списком має бути 124 особи, з них 23 жінки.');
for(let p of db.people){if(p.role==='КВ?')p.role='КВ';p.rank=rank(p.role)}
db.lessons??={};db.rooms??={};db.template=[...locations];
let alias=n=>({'К31':'31 НК','18НК':'18 НК','Г12':'12 гуртожиток'}[n]||n);
for(let day of Object.values(db.days)){for(let p of day.places)p.name=alias(p.name);for(let k in day.assign)day.assign[k]=alias(day.assign[k]);for(let name of locations)if(!day.places.some(p=>p.name===name))day.places.push({name,count:null,display:'',phone:'',lead:''})}
return db}
return {edits,interval,loadPlan,pdfRows,lessonDay,roleName,rank,locations,duties,categories,names,slotNames,buildings,next,format,clock,shift,at,roster,calc,pair,report,shelterReport,lessonReport,demo,normalize}
})();
