'use strict';
async function readLedger(file){
 const data=new Uint8Array(await file.arrayBuffer()),dv=new DataView(data.buffer),u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true),decoder=new TextDecoder(),parts={};let end=data.length-22;
 while(end>=Math.max(0,data.length-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50)throw Error('Некоректний файл XLSX.');
 let pos=u32(end+16);for(let n=0;n<u16(end+10);n++){if(u32(pos)!==0x02014b50)throw Error('Пошкоджена книга Excel.');let len=u16(pos+28),path=decoder.decode(data.slice(pos+46,pos+46+len));parts[path]=[u32(pos+42),u32(pos+20),u16(pos+10),u32(pos+24)];pos+=46+len+u16(pos+30)+u16(pos+32)}
 async function xml(path){let v=parts[path];if(!v)return null;let [at,size,method,orig]=v;if(orig>14000000)throw Error('Аркуш занадто великий.');let start=at+30+u16(at+26)+u16(at+28);let bytes=data.slice(start,start+size);let text=method===0?decoder.decode(bytes):await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();return new DOMParser().parseFromString(text,'application/xml')}
 const nodes=(el,tag)=>Array.from(el?.getElementsByTagNameNS('*',tag)||[]),wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels'),ss=nodes(await xml('xl/sharedStrings.xml'),'si').map(x=>nodes(x,'t').map(t=>t.textContent).join('')),sheets={};
 for(const sheet of nodes(wb,'sheet')){let id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),rel=nodes(rels,'Relationship').find(r=>r.getAttribute('Id')===id),p=rel?.getAttribute('Target');if(!p)continue;const title=sheet.getAttribute('name');if(['__proto__','constructor','prototype'].includes(title))continue;let src=await xml(new URL(p,'https://invalid.local/xl/workbook.xml').pathname.slice(1)),rows={};for(let cell of nodes(src,'c')){let k=cell.getAttribute('r'),type=cell.getAttribute('t'),raw=nodes(cell,'v')[0]?.textContent;rows[k]=type==='s'?ss[Number(raw)]:type==='inlineStr'?nodes(cell,'t').map(t=>t.textContent).join(''):raw??''}sheets[title]=rows}
 let o=sheets['Облік'],z=sheets['Зведення'],n=sheets['Наряди'],u=sheets['Укриття'];if(!o||!z||!n||!u)return {book:sheets};
 const iso=v=>v?new Date((Number(v)-25569)*86400000).toISOString().slice(0,10):'',date=iso(z.C5),day=iso(u.C5)||date,people=[],events=[],assign={},slots={},places=[];
 for(let i=9;o['C'+i];i++){let id=people.length;people.push({name:o['C'+i],group:o['B'+i],active:o['D'+i]==='Так',female:o['E'+i]==='Ж',rank:o['N'+i]||'',role:o['O'+i]||'',unit:o['P'+i]||''});if(o['G'+i])events.push({id,status:o['G'+i],start:iso(o['H'+i]),end:iso(o['I'+i]),note:o['J'+i]||''});if(o['K'+i])assign[id]=o['K'+i]}
 for(let i=9;n['B'+i];i++)slots[iso(n['B'+i])]=['C','E','F'].map(k=>n[k+i]||'');
 for(let i=9;i<=12;i++)places.push({name:u['B'+i],count:u['C'+i]===''?null:Number(u['C'+i]),lead:u['B'+(i+13)]||'',display:u['G'+i]||'',phone:u['H'+i]||''});
 let mins=Math.round(Number(z.E5||0)*1440);return Model.normalize({version:1,date,time:[Math.floor(mins/60),mins%60].map(v=>String(v).padStart(2,'0')).join(':'),people,events,slots,days:{[day]:{places,assign,mode:u.F5==='Поіменно'?'people':'count'}},lessons:{}})
}

const validBuilding=v=>typeof v==='string'&&/^(?:[1-9]\d{0,2} НК|ФВ|СР)$/.test(v)
function allBuildings(){return [...new Set([...Model.buildings,...Object.keys(db.rooms||{}),...Object.values(db.lessons).flatMap(day=>Object.values(day).flat().map(p=>p.building))])].filter(validBuilding)}
function setupRooms(){
 for(let i=1;i<=8;i++){
  const r=$('r'+i),b=$('b'+i),dl=document.createElement('datalist');dl.id='rooms'+i;r.after(dl);
  const refresh=()=>{const rooms=[...(db.rooms?.[b.value]||[]),...Object.values(db.lessons).flatMap(d=>Object.values(d).flat().filter(p=>p.building===b.value&&p.room).map(p=>p.room))];
   dl.innerHTML=[...new Set(rooms)].sort((a,b)=>a.localeCompare(b,'uk',{numeric:true})).map(v=>'<option value="'+h(v)+'"></option>').join('');r.disabled=!b.value.endsWith(' НК');if(r.disabled)r.value=''};
  refresh();b.onchange=()=>{r.value='';refresh()}
 }
}
function parseCourseBook(sheets,base,year){
 const rows=sheet=>{const o={};for(let [cell,v] of Object.entries(sheet||{})){let m=cell.match(/^([A-Z]+)(\d+)$/);if(m&&v!=null&&v!=='')(o[m[2]]??={})[m[1]]=String(v).trim()}return o};
 const dayOf=x=>{if(!x)return '';if(+x>36526&&+x<73048)return new Date((Math.floor(+x)-25569)*86400000).toISOString().slice(0,10);if(dateOK(x))return x;const m=x.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?/);if(!m)return '';let d=[m[3]||year,m[2].padStart(2,'0'),m[1].padStart(2,'0')].join('-');return dateOK(d)&&Number(m[2])<=12&&Number(m[1])<=31&&Number(m[1])>0&&Number(m[2])>0&&Model.next(d,0)===d?d:''};
 const clean=v=>(v||'').replace(/^.*?старший\s*:?\s*/i,'').replace(/^(?:мол\.?\s*с-?т|сол\.?|с-т)\s*/i,'').trim();
 const key=v=>clean(v).toLowerCase().replace(/[.\s’'ʼ]/g,'');
 const match=v=>{let candidates=base.people.filter(p=>p.active&&(key(p.name)===key(v)||key(p.name.split(' ')[0])===key(v)));return candidates.length===1?candidates[0].name:clean(v).slice(0,60)};
 let slots={},lessons={},rooms={},problems=[],size=0;
 function update(d,i,names){if(!d)return;let row=slots[d]??=Array.from({length:10},(_,k)=>base.slots[d]?.[k]||'');names.forEach((n,j)=>{row[i+j]=match(n)})}
 for(let row of Object.values(rows(sheets['ДК'])))if(row.C||row.E||row.F)update(dayOf(row.A),0,[row.C,row.E,row.F]);
 const j=rows(sheets['ЖН']||sheets['ЖГ']);
 for(let [k,row] of Object.entries(j))if(/^ЧЖГ$/i.test(row.A||''))update(dayOf(j[k-1]?.B||j[k-1]?.A),3,[row.B,j[+k+1]?.B,j[+k+2]?.B]);
 const n=rows(sheets['Н27']);
 for(let [col,v] of Object.entries(n[3]||{}))if(n[4]?.[col])update(dayOf(v),6,[4,6,7,8].map(k=>n[k]?.[col]));
 for(let sheet of Object.values(sheets)){
  const grid=Object.values(rows(sheet));let cols={},last='',lastGroup='';
  for(let row of grid){
   let head={};for(let [c,v] of Object.entries(row)){let name=v.toLowerCase().replace(/[.№\s]/g,'');for(let [key,items] of Object.entries({d:['дата','день'],g:['група','нг','навчальнагрупа'],num:['пара','пари','номер'+'пари'],b:['корпус','нк','місце','навчальнийкорпус'],r:['ауд','аудиторія','кабінет'],count:['о/с','кількість','присутні'],time:['час','початок']}))if(items.includes(name))head[key]=c}
   if(head.b&&(head.num||head.r)){cols=head;continue}if(!cols.b)continue;
   const cell=k=>row[cols[k]]||'';
   let b=cell('b').toUpperCase().replace(/^(\d+)\s*(НК)?$/,'$1 НК'),room=cell('r').replace(/\s*ауд\.?$/i,'').slice(0,40);
   if(cell('d'))last=dayOf(cell('d'));if(cell('g'))lastGroup=cell('g').toUpperCase().replace(/^[CС]?\s*[-–]?\s*(5[1-5])$/,'С-$1');
   if(!validBuilding(b))continue;
   if(b.endsWith(' НК')&&room)(rooms[b]??=new Set()).add(room);else room='';
   const g=lastGroup,d=last,num=parseInt(cell('num'),10);if(!d||!/^С-5[1-5]$/.test(g)||!(num>=1&&num<=8))continue;
   const a=(lessons[d]??={})[g]??=[],count=Number(cell('count')),t=cell('time');
   if(a.some(p=>p.num===num)||!Number.isInteger(count)||count<0||count>base.people.filter(p=>p.active&&p.group===g).length){problems.push(Model.format(d)+' · '+g+' · пара '+num);continue}
   a.push({num,building:b,room,count,auto:!cell('count'),time:/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?t:'13:30'});size++
  }
 }
 for(let [b,set] of Object.entries(rooms))rooms[b]=[...set];
 for(let day of Object.values(lessons))for(let list of Object.values(day))list.sort((a,b)=>a.num-b.num)
 return {slots,lessons,size,rooms,problems}
}
function previewBook(sheets){
 const {slots,lessons,rooms,size,problems}=parseCourseBook(sheets,db,date.slice(0,4));
 const n=Object.keys(slots).length,r=Object.values(rooms).flat().length;
 if(!n&&!size&&!r)throw Error('Потрібен аркуш ДК, ЖН або Н27 чи розклад з колонками Дата, Група, Пара, Корпус, Аудиторія.');
 if(problems.length)throw Error('Повтор пари або неправильна чисельність — '+problems.slice(0,4).join(', '));
 modal('Оновлення з Excel','<p>Дат нарядів — '+n+' · Пар — '+size+' · Аудиторій — '+r+'.</p><small>Збіги у графіку та розкладі оновляться. Позначки О/С залишаться. Рік для дат без року — '+date.slice(0,4)+'. За відсутності чисельності береться наявність на час пари або на 13:30.</small>'+btn('export','Download','Зберегти поточну копію'),()=>{
 Object.assign(db.slots,slots);for(let [d,groups] of Object.entries(lessons))for(let [g,list] of Object.entries(groups)){let day=db.lessons[d]??={};day[g]=[...(day[g]||[]).filter(x=>!list.some(p=>p.num===x.num)),...list].sort((a,b)=>a.num-b.num)}
 for(let [b,list] of Object.entries(rooms))db.rooms[b]=[...new Set([...(db.rooms[b]||[]),...list])];
 if(size){if(!lessons[date])date=Object.keys(lessons).sort()[0];pairGroup=Object.keys(lessons[date])[0];tab=4}else tab=n?2:4
 },'Оновити')
}
async function onlineBook(){
 modal('OneDrive','<p>Перевіряю книгу нарядів…</p>');
 try{let res=await fetch('/api/workbook',{cache:'no-store'});if(!res.ok)throw Error();let x=await readLedger(await res.blob());if(!x.book)throw Error();previewBook(x.book)}
 catch{modal('OneDrive',hint('OneDrive не надав XLSX напряму. Поточний графік збережено.')+'<a href="/api/source" target="_blank" rel="noreferrer">Відкрити книгу нарядів у OneDrive</a><small>В Excel виберіть «Файл» → «Створити копію» → «Завантажити копію».</small>'+btn('book','Upload','Вибрати завантажену книгу','main'))}
}

