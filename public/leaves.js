const Leave=(()=>{
 let draft=[],raw='',photoUrl='',busy=false,notice='';
 const normalize=s=>s.toLowerCase().replace(/[iі]/g,'і').replace(/a/g,'а').replace(/c/g,'с').replace(/o/g,'о').replace(/e/g,'е').replace(/[’'ʼ\-]/g,'');
 const members=()=>db.people.map((p,id)=>({...p,id})).filter(p=>p.active&&Access.can(p.group));
 const fmt=stamp=>Model.format(stamp.slice(0,10))+' '+stamp.slice(11);
 const span=e=>[(e.start||'2000-01-01')+'T'+(e.fromTime||'00:00'),(e.end||'2099-12-31')+'T'+(e.toTime||'23:59')];
 const overlaps=(a,b,x,y)=>a<y&&x<b;
 function validDay(d){return dateOK(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00Z').toISOString().slice(0,10)===d}
 function period(a,b,day,end=''){
   let until=end||day;
   if(a&&b&&b<a&&!end&&validDay(day))until=Model.next(day,1);
   return {a:a&&validDay(day)?day+'T'+a:'',b:b&&validDay(until)?until+'T'+b:''}
 }
 function parse(text,base){
  let result=[],window=[],day=base,end='',eligible=db.people.map((p,id)=>({...p,id})).filter(p=>p.active);
  for(let original of text.split(/\r?\n/)){
   if(!original.trim())continue;
   const line=original.replace(/(\d{1,2})([⁰¹²³⁴⁵⁶⁷⁸⁹]{2})/gu,(_,a,b)=>a+':'+[...b].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join(''));
   const dates=[...line.matchAll(/\b([0-3]?\d)[./]([01]?\d)[./](20\d\d|\d\d)\b/g)].map(m=>(m[3].length===2?'20':'')+m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'));
   const stripped=line.replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g,' ');
   let times=[...stripped.matchAll(/\b([01]?\d|2[0-3])\s*:\s*([0-5]\d)\b/g)].map(m=>m[1].padStart(2,'0')+':'+m[2]);
   if(!times.length)times=[...stripped.matchAll(/\b([01]?\d|2[0-3])\s*\.\s*([0-5]\d)\b/g)].map(m=>m[1].padStart(2,'0')+':'+m[2]);
   else if(!dates.length){
    for(const m of stripped.matchAll(/\b([0-3]?\d)\.([01]?\d)\b/g)){
     let dt=day.slice(0,4)+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
     if(dt<day&&day.slice(5,7)==='12'&&dt.slice(5,7)==='01')dt=String(+day.slice(0,4)+1)+dt.slice(4);
     dates.push(dt)
    }
   }
   const words=normalize(stripped).split(/[^а-яіїєґa-z]+/u).filter(Boolean);
   let matches=eligible.filter(p=>words.includes(normalize(p.name.split(' ')[0])));
   if(matches.length){
    const g=line.match(/[СC]\s*[-–]?\s*(5[1-5])/i)?.[1];if(g)matches=matches.filter(p=>p.group==='С-'+g);
    const exact=matches.filter(p=>normalize(line).replace(/[.\s]/g,'').includes(normalize(p.name).replace(/[.\s]/g,'')));if(exact.length===1)matches=exact
   }
   if(matches.length===1&&!Access.can(matches[0].group))continue;
   const heading=!matches.length&&(/список|звільнен|киян|прізвище|особового складу|період|звання/i.test(line)||words.every(w=>w.length<4||['вихід','повернення','час','група'].includes(w)));
   if(heading){
    if(dates.length){day=dates[0];end=dates[1]||'';window=[]}
    if(times.length>=2)window=times;
    continue
   }
   const pairs=times.length?times:window;
   for(let j=0;j<Math.max(1,pairs.length);j+=2){
    let start=dates[j]||dates[0]||day,finish=dates[j+1]||(!dates.length?end:'');
    result.push({id:matches.length===1?matches[0].id:'',src:original.slice(0,140),...period(pairs[j],pairs[j+1],start,finish)})
   }
  }
  return result
 }
 function check(row,except,rows=[]){
  const {id,a,b}=row;
  if(id===''||!Number.isInteger(id)||!db.people[id]?.active||!Access.can(db.people[id].group))return 'Оберіть курсанта зі списку.';
  if(![a,b].every(v=>/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)&&validDay(v.slice(0,10)))||a>=b)return 'Перевірте початок і повернення.';
  const name=db.people[id].name;
  if(Object.entries(db.slots).some(([d,arr])=>arr.includes(name)&&overlaps(a,b,d+'T18:00',Model.next(d,1)+'T18:00')))return 'Є наряд у цей період. Спершу звірте зміну.';
  if(rows.some(x=>x.id===id&&overlaps(a,b,x.a,x.b)))return 'Дубль у списку.';
  for(let x of db.events)if(x!==except&&x.id===id){const [l,r]=span(x);if(a<r&&x.status==='Зв'&&b>l||a<=r&&x.status!=='Зв'&&b>l)return 'Перетин із позначкою '+x.status+'.'}
  return ''
 }
 function put(rows,except){
  const verified=[];for(let r of rows){const err=check(r,except,verified);if(err)throw Error('Рядок '+(verified.length+1)+' · '+err);verified.push(r)}
  db.events=db.events.filter(e=>e!==except);
  for(let r of verified){let [start,fromTime]=r.a.split('T'),[end,toTime]=r.b.split('T');db.events.push({id:r.id,status:'Зв',start,end,fromTime,toTime,note:except?.note||'',returnAt:true})}
 }
 const options=()=>[['','Оберіть ПІБ'],...members().map(p=>[String(p.id),p.name+' · '+p.group])];
 function editor(i){
  const old=db.events[i],a=old?span(old):[date+'T18:00',Model.next(date,1)+'T07:30'];if(old&&(!Access.can(db.people[old.id].group)||old.status!=='Зв'))return;
  modal(old?'Змінити звільнення':'Додати звільнення',label('Курсант',select('leaveId',options(),old?String(old.id):''))+fields(label('Вихід',input('leaveFrom',a[0],'datetime-local','required')),label('Повернення',input('leaveUntil',a[1],'datetime-local','required')))+'<small>У хвилину повернення позначка Зв вже не діє.</small>'+(old?btn('removeLeave:'+i,'X','Скасувати звільнення'):''),()=>put([{id:V('leaveId')===''?'':+V('leaveId'),a:V('leaveFrom'),b:V('leaveUntil')}],old))
 }
 function remove(i){let e=db.events[i];if(e?.status!=='Зв'||!Access.can(db.people[e.id].group))return;modal('Скасувати звільнення',hint(db.people[e.id].name+' · '+span(e).map(fmt).join(' – ')),()=>{db.events=db.events.filter(x=>x!==e)},'Підтвердити')}
 function view(){
  const stamp=date+'T'+time;
  const onLeave=new Set(stats().leave.map(p=>p.id));let all=db.events.map((e,i)=>({e,i})).filter(({e})=>e.status==='Зв'&&db.people[e.id]?.active).map(({e,i})=>{let [a,b]=span(e);return {p:db.people[e.id],i,a,b,tag:a>stamp?'Заплановано':b<=stamp?'Завершено':Model.at(db,e.id,date,time)===e&&onLeave.has(e.id)?'У звільненні':'Звірити'}}).filter(x=>x.a<date+'T23:59:59'&&x.b>date+'T00:00').sort((a,b)=>a.b.localeCompare(b.b));
  const statsRow=['У звільненні','Заплановано','Завершено'].map((t,i)=>pill(t+' · '+all.filter(x=>x.tag===t).length,colors[i])).join('');
  return courseView('leaves', {
    heading: head('Список киян та звільнення',Access.writer()?btn('addLeave','Pencil','Додати вручну','main'):''),
    stats: statsRow,
    time: time,
    date: Model.format(date),
    rows: all.map(x=>'<tr><td>'+h(x.p.name)+'<br><small>'+h(x.p.group)+'</small></td><td>'+h(fmt(x.a))+'</td><td>'+h(fmt(x.b))+'</td><td>'+pill(x.tag,x.tag==='У звільненні'?colors[0]:x.tag==='Звірити'?colors[2]:'var(--muted)')+'</td><td>'+(Access.can(x.p.group)?btn('editLeave:'+x.i,'Pencil','Редагувати звільнення','icon'):'')+'</td></tr>').join(''),
    empty: !all.length?'<p class="empty">На вибрану дату немає звільнень.</p>':'',
    editor: Access.writer()?'<section class="panel sp">'+head('Розпізнавання списку',btn('photo','Upload','Вибрати фото або TXT'))+'<p class="muted">Виберіть фото, перетягніть його сюди або вставте з буфера обміну. Для бланка С5 сфотографуйте всю таблицю разом із датою. Можна також вставити текст. Дата без уточнення — '+Model.format(date)+'. Час повернення раніше виходу означає наступний день.</p><div class="photoBox sp">'+(photoUrl?'<img src="'+photoUrl+'" alt="Завантажений список">':'')+'<textarea id="leaveText" rows="5" placeholder="Прізвище І.П. 18:00 – 07:30">'+h(raw)+'</textarea></div><div id="ocrState" role="status" class="muted sp">'+h(notice)+'</div><div class="actions sp">'+btn('parseLeave','UsersRound','Перевірити список','main')+btn('clearPhoto','X','Очистити')+'</div></section>':''
  })
 }
 let scanRows=null,sourceText='',tableDay='',reading='';
 function prepare(table){
  tableDay=validDay(table.day)?table.day:'';
  const base=tableDay||date;
  scanRows=[];let lines=[];
  for(const row of table.rows){
   if(row.id!==''&&!Access.can(db.people[row.id].group))continue;
   const person=row.id===''?null:db.people[row.id];
   const name=person?person.name+' '+person.group:'[Уточнити ПІБ]';
   const times=row.times;
   let entries=[];
   for(let i=0;i<Math.max(times.length,2);i+=2){
    const part=period(times[i],times[i+1],base);
    const src='№ '+row.line+(times.length>2?' · період '+(i/2+1):'');
    scanRows.push({...part,id:row.id,src,images:row.images,uncertain:row.uncertain||!times.length||!tableDay});
    entries.push(part.a?fmt(part.a)+' – '+fmt(part.b):'уточніть час')
   }
   lines.push(row.line+'. '+name+'   '+entries.join(' ; '))
  }
  sourceText=raw=lines.join('\n');
  notice='Рядків у таблиці — '+table.rows.length+'. Періодів — '+scanRows.length+'. '+(tableDay?'Дата зі списку — '+Model.format(base)+'.':'Не вдалося прочитати дату. Звірте дату виходу.')+' Прізвища звірено двічі. Час за шаблоном С5.';
 }
 function review(){
  raw=$('leaveText').value;
  const hasTable=scanRows&&raw===sourceText;
  draft=hasTable?scanRows:parse(raw,date);if(!draft.length)return toast('Не знайдено рядків для вашої групи. Перевірте текст.');
  let checked=[],problems=0,reviewCount=0;const issues=[];
  const opts=options(),cards=draft.map((r,i)=>{
   const issue=check(r,null,checked);
   if(!issue&&!r.uncertain)checked.push(r);else if(issue){problems++;if(hasTable)issues.push(r.src)}
   if(r.uncertain)reviewCount++;
   const photo=r.images?'<div class="rowSource">'+r.images.map((s,j)=>'<img src="'+s+'" alt="'+(j?'Період':'Прізвище')+' з фото">').join('')+'</div>':'';
   return '<div class="cls-group leaveReview '+(issue||r.uncertain?'flagged':'verifiedRow')+'"><label class="autoNumber"><input type="checkbox" id="use'+i+'" '+(!issue&&!r.uncertain?'checked':'')+'>'+h(r.src)+'</label>'+photo+
    (r.uncertain?'<small class="reviewWarn">Уточніть дані за фото</small>':'')+
    (issue?'<div class="reviewWarn">'+h(issue)+' Запис пропущено.</div>':'')+
    select('who'+i,opts,String(r.id),'Курсант '+(i+1))+fields(label('Вихід',input('a'+i,r.a,'datetime-local')),label('Повернення',input('b'+i,r.b,'datetime-local')))+'</div>'
  });
  const uncertain=cards.filter((s)=>s.includes('leaveReview flagged')).join(''),okCards=cards.filter(s=>s.includes('leaveReview verifiedRow')).join('');const intro=(hasTable?'<p>'+h(notice)+'</p>':'')+'<p>До запису вибрано <b id="pickedLeave">'+checked.length+'</b> із '+draft.length+'. '+(problems?'Пропущено через конфлікт або неповні дані — '+problems+'. ':'')+(issues.length?'Рядки '+h(issues.join(', '))+'. ':'')+(reviewCount?'Потребують уваги — '+reviewCount+'. ':'')+'Готові записи можна затвердити разом. Сумнівні рядки вимкнено. Після виправлення поставте позначку.</p>';
  modal('Звірте записи · '+draft.length,intro+uncertain+(okCards?'<details class="verified"><summary>Готові до затвердження · '+checked.length+'</summary>'+okCards+'</details>':''),()=>{
    let rows=[];draft.forEach((r,i)=>{if($('use'+i).checked)rows.push({id:V('who'+i)===''?'':+V('who'+i),a:V('a'+i),b:V('b'+i)})});
    if(!rows.length)throw Error('Оберіть хоча б один запис.');
    put(rows);clear(false)
  },'Затвердити вибрані');
  $('form').addEventListener('change',e=>{
   const card=e.target.closest('.leaveReview');if(!card)return;
   $('pickedLeave').textContent=draft.filter((_,i)=>$('use'+i).checked).length;
   if(e.target.type!=='checkbox')card.querySelectorAll('.reviewWarn').forEach(el=>el.hidden=true)
  })
 }
 function clear(draw=true){if(busy)return;scanRows=null;sourceText='';reading='';raw='';draft=[];notice='';if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl='';if(draw)render()}
 async function scan(file){
  if(!file||busy||!Access.writer())return;if(file.size>16*1024*1024)return toast('Оберіть фото до 16 МБ.');
  if(/\.txt$/i.test(file.name||'')){
   if(file.size>150000)return toast('Оберіть текстовий список до 150 КБ.');
   clear(false);busy=true;
   try{raw=(await file.text()).replace(/\r\n?/g,'\n');notice='Перевірте ПІБ, дати та час зі списку.'}
   catch{notice='Не вдалося прочитати файл. Вставте текст вручну.'}
   finally{busy=false;if(tab===5){render();if(raw.trim()&&!$('modal').open)review()}}return
  }
  clear(false);photoUrl=URL.createObjectURL(file);busy=true;notice='Завантажую українську мовну модель…';render();
  let worker;try{
   worker=await Tesseract.createWorker('ukr',1,{workerPath:new URL('ocr/worker.min.js',location.href).href,corePath:new URL('ocr/core.wasm.js',location.href).href,langPath:new URL('ocr',location.href).href,workerBlobURL:false,logger:s=>{if(s.status==='recognizing text'&&$('ocrState'))$('ocrState').textContent=(reading||'Розпізнаю')+' · '+Math.round(s.progress*100)+'%'}});
   await worker.setParameters({tessedit_pageseg_mode:'6'});
   const table=typeof LeaveTable==='undefined'?null:await LeaveTable.read(file,worker,db.people.map((p,id)=>({...p,id})).filter(p=>p.active),s=>{reading=s;if($('ocrState'))$('ocrState').textContent=s});
   if(table){prepare(table);return}
   raw=(await worker.recognize(file)).data.text;notice=raw.trim()?'Перевірте час і прізвища перед записом.':'Не вдалося прочитати текст. Введіть його вручну.';
  }catch{notice='Розпізнавання недоступне. Вставте текст або додайте записи вручну.'}
  finally{busy=false;if(worker)await worker.terminate();if(tab===5){render();if(raw.trim()&&!$('modal').open)review()}}
 }
 document.addEventListener('input',e=>{if(e.target.id==='leaveText')raw=e.target.value});
 document.addEventListener('change',e=>{if(e.target.id==='leavePhoto'){const file=e.target.files[0];e.target.value='';scan(file)}});
 function acceptsPhoto(){return tab===5&&!!$('leaveText')&&!$('modal').open&&Access.writer()}
 document.addEventListener('paste',e=>{
  if(!acceptsPhoto())return;
  const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
  if(file){e.preventDefault();scan(file)}
 });
 for(const name of ['dragover','drop'])document.addEventListener(name,e=>{
  if(!acceptsPhoto()||!e.dataTransfer?.types.includes('Files'))return;
  e.preventDefault();
  if(name==='drop'){
   const file=e.dataTransfer.files[0];
   if(file?.type.startsWith('image/')||/\.txt$/i.test(file?.name||''))scan(file);else toast('Оберіть зображення списку.');
  }
 });
 return {view,editor,remove,scan,review,clear,parse,put,check}
})();