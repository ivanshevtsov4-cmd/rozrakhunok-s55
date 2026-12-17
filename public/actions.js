'use strict';
function modal(title,body,fn,caption='Зберегти'){
 const m=$('modal');m.innerHTML='<div class="between head"><h2>'+h(title)+'</h2>'+btn('close','X','Закрити','icon')+'</div><form id="form"><div class="stack">'+body+'</div><p id="err" class="err" role="alert"></p>'+(fn?'<div class="actions">'+btn('close','','Скасувати')+'<button type="submit" class="main">'+icon('Check')+h(caption)+'</button></div>':'')+'</form>';
 $('form').onsubmit=async e=>{e.preventDefault();try{if(fn){await fn();m.close();commit()}}catch(e){$('err').textContent=e.message}};if(!m.open)m.showModal()
}
const fields=(...items)=>'<div class="pair fields">'+items.join('')+'</div>';
function cell(id,d){const p=db.people[id],e=Model.at(db,id,d,time),s=Model.calc(db,d,time),loc=(s.day.planned?s.day.overrides.assign?.[id]:s.day.assign[id])||'',start=e?.start||d,end=e?.end||d;
 if(locked||!Access.can(p.group)){modal(p.name,'<p>'+h(p.group)+' · '+h(Model.roleName(p.role))+'</p>'+hint(Model.format(d)+' '+time+' — '+Model.names[s.all.find(x=>x.id===id).status],true)+(s.day.planned?'<small>Укриття · '+h(s.day.assign[id]||'Поза укриттями')+'</small>':'')+(Access.can(p.group)?btn('unlockEdit:'+id+':'+d,'Pencil','Дозволити правку'):''));return}
 modal(p.name,'<p class="muted">'+h(p.group)+' · '+h(Model.roleName(p.role))+' · '+Model.format(d)+'</p>'+fields(label('Позначка',select('st',[['','За графіком · '+(s.all.find(x=>x.id===id).scheduled||'В/н')],...Model.categories.map(k=>[k,k+' — '+Model.names[k]])],e?.status||'')),label(s.day.planned?'Укриття на період':'Укриття на цю дату',select('room',[['',s.day.planned?'За планом'+(loc?'':' · '+(s.day.assign[id]||'поза укриттями')):'Без призначення'],...new Set([...s.places.map(p=>p.name),...(s.day.planned?db.plan.routes[s.day.mode].map(r=>r.names[s.day.variant]):[])])],loc)))+fields(label('Початок',input('start',start+'T'+(e?.fromTime||'00:00'),'datetime-local','required')),label('Кінець · Зв до повернення',input('end',end+'T'+(e?.toTime||'23:59'),'datetime-local','required')))+label('Номер або примітка',input('note',e?.note||'','text','maxlength="140"'))+
 label('Посада',select('role',['Курсант','КВ','КВ-1','КВ-2','КГ','СТ'].map(k=>[k,Model.roleName(k)]),p.role)),()=>{
 let st=V('st'),room=V('room'),a=V('start'),b=V('end');if(a>b)throw Error('Кінець передує початку.');if(st==='Зв'&&room)throw Error('Звільненого враховано поза укриттями.');let [start,fromTime]=a.split('T'),[end,toTime]=b.split('T');
 if(st==='Зв'){let err=Leave.check({id,a,b},e);if(err)throw Error(err)}if(st&&st!=='Зв'&&db.events.some(x=>x!==e&&x.id===id&&(!x.end||x.end+'T'+(x.toTime||'23:59')>=a)&&(!x.start||x.start+'T'+(x.fromTime||'00:00')<=b)))throw Error('Цей час перетинається з іншою позначкою курсанта.');
 let list=db.events.filter(x=>x!==e);if(Model.duties.includes(st)){let k=start;if(fromTime!=='18:00'||end!==Model.next(start,1)||toTime!=='17:59')throw Error('Наряд діє від 18:00 до наступної зміни о 18:00.');let row=Array.from({length:10},(_,i)=>db.slots[k]?.[i]||'');let idx=Model.slotNames.findIndex((x,i)=>x===st&&(!row[i]||row[i]===p.name));if(idx===-1)throw Error('Пост зайнятий. Змініть призначення у вкладці «Наряди».');row=row.map(v=>v===p.name?'':v);row[idx]=p.name;db.slots[k]=row}else if(st)list.push({id,status:st,start,end,fromTime,toTime,note:V('note')});
 db.events=list;if(!Access.owner())return;Object.assign(p,{rank:Model.rank(V('role')),role:V('role')});let target=s.day.planned?Model.edits(db,s.day):(db.days[d]??=structuredClone(s.day));if(room)target.assign[id]=room;else delete target.assign[id]
 });if(!Access.owner()){$('role').disabled=true;$('room').disabled=true}$('st').onchange=()=>{if(V('st')==='Зв')$('room').value='';if(Model.duties.includes(V('st'))){let k=Model.shift(d,time);$('start').value=k+'T18:00';$('end').value=Model.next(k,1)+'T17:59'}}
}
function slotEdit(d){let arr=db.slots[d]||[],names=db.people.filter(p=>p.active&&Access.can(p.group)).map(p=>p.name).sort((a,b)=>a.localeCompare(b,'uk'));modal('Наряд з 18:00 · '+Model.format(d),'<small>Зміна триває до 18:00 наступного дня. Додаткові пости заповнюйте за графіком.</small>'+Model.slotNames.map((k,i)=>label((['ЧК','ДК 1','ДК 2','ЧЖГ','ДЖГ 1','ДЖГ 2','27 НК — старший','27 НК — 1','27 НК — 2','27 НК — 3'])[i],select('slot'+i,[['','Не призначено'],...new Set([...(arr[i]?[arr[i]]:[]),...names])],arr[i]||''))).join(''),()=>{
 let a=Model.slotNames.map((_,i)=>V('slot'+i)),valid=a.filter(Boolean);if(new Set(valid).size!==valid.length)throw Error('Курсант може мати лише один пост у зміні.');db.slots[d]=a
 });if(!Access.owner())arr.forEach((n,i)=>{if(n&&!names.includes(n))$('slot'+i).disabled=true})}
function placeEdit(i){let s=stats(),p=s.places[i],names=s.all.map(x=>x.name);modal(p.name,label('Загальна кількість разом зі старшим',input('qty',p.count??'','number','min="0" max="124" required'))+label('Старший',select('lead',[['','Не призначено'],...names],p.lead))+label('Підпис у рапорті',input('display',p.display))+label('Телефон',input('phone',p.phone,'tel')),()=>{
 let lead=V('lead'),person=s.all.find(x=>x.name===lead),q=Number(V('qty'));if(lead&&(!q||s.places.some((k,j)=>j!==i&&k.lead===lead)||person?.status==='Зв'))throw Error('Перевірте кількість і призначення старшого.');if(q+s.places.reduce((sum,k,j)=>sum+(j===i?0:k.count||0),0)+s.leave.length>124)throw Error('Сума розходу перевищить 124. Спочатку зменште попереднє призначення.');
 let record=day();Object.assign(record.places[i],{count:q,lead,display:lead?V('display')||lead:'',phone:lead?V('phone'):''});if(person)record.assign[person.id]=p.name
 });$('lead').onchange=()=>{let n=s.all.find(x=>x.name===V('lead'));$('display').value=n?n.rank+' '+n.name:'';$('phone').value=''}}
const maxGroup=g=>db.people.filter(p=>p.active&&p.group===g).length;
function validateLessons(rows,g){if(!groups().includes(g)||!Array.isArray(rows)||rows.length>8)throw Error('Некоректний розклад групи.');const nums=new Set();for(const p of rows){if(!Number.isInteger(p.num)||p.num<1||p.num>8||nums.has(p.num)||!validBuilding(p.building)||typeof p.room!=='string'||p.room.length>40||!Number.isInteger(p.count)||p.count<0||p.count>maxGroup(g))throw Error('Перевірте корпус, аудиторію, номер пари та чисельність групи.');nums.add(p.num)}}
function lessonEdit(){let g=pairGroup||groups()[0],a=Model.lessonDay(db,date,time)[g]||[],n=maxGroup(g);const build=(i)=>{let p=a.find(x=>x.num===i);return '<div class="cls-group"><div class="between"><h3>'+i+' пара</h3>'+(Team.member?'':'<label class="autoNumber"><input id="auto'+i+'" type="checkbox" '+(!p||p.auto?'checked':'')+'>З О/С</label>')+'</div><div class="lesson">'+label('О/с',input('num'+i,p?.count??(Team.member?'':Model.calc(db,date,time).present.filter(x=>x.group===g).length),'number','min="0" max="'+n+'"'))+label('Місце',select('b'+i,[['','Немає пари'],...allBuildings()],p?.building||''))+label('Аудиторія',input('r'+i,p?.room||'','text','maxlength="40" list="rooms'+i+'"'))+'</div></div>'};modal('Розклад '+g+' · '+Model.format(date),Array.from({length:8},(_,k)=>build(k+1)).join(''),async()=>{
 let rows=[];for(let num=1;num<=8;num++){let building=V('b'+num);if(building){if(!V('num'+num))throw Error('Вкажіть кількість присутніх.');let prev=a.find(p=>p.num===num),room=['ФВ','СР'].includes(building)?'':V('r'+num);rows.push({num,building,room,count:+V('num'+num),auto:!Team.member&&$('auto'+num).checked,time:prev?.time,note:prev?.building===building&&prev?.room===room?prev.note||'':''})}}validateLessons(rows,g);if(typeof Team!=='undefined')await Team.write(date,g,rows);(db.lessons[date]??={})[g]=rows
 });setupRooms();if(!Team.member)for(let i=1;i<=8;i++){let check=$('auto'+i),field=$('num'+i);field.oninput=()=>{check.checked=false};check.onchange=()=>{if(check.checked)field.value=Model.calc(db,date,a.find(p=>p.num===i)?.time||time).present.filter(p=>p.group===g).length}}}
function download(name,object){let url=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Скопійовано')}catch{modal('Скопіювати текст',label('Виділіть і скопіюйте текст','<textarea id="copybox" rows="12" readonly>'+h(t)+'</textarea>'));$('copybox').select()}}
function dataMenu(){modal('Дані та імпорт','<small>Початковий список доступний власнику. Ваші зміни зберігаються в цьому браузері. Імпортуйте книгу нарядів або розклад з колонками Дата, Група, Пара, Корпус, Аудиторія та за потреби О/с.</small>'+btn('book','Upload','Оновити наряди або пари з Excel')+(location.protocol==='https:'?btn('online','RefreshCw','Перевірити OneDrive')+'<a href="/api/source" target="_blank" rel="noreferrer">Відкрити книгу нарядів у OneDrive</a>':'')+btn('import','Upload','Імпортувати Excel або копію JSON','main')+btn('export','Download','Зберегти резервну копію')+btn('goexample','CalendarDays','Розрахунок за 11.12.2026')+btn('sampleclasses','ClipboardList','Приклад розходу за 20.11.2026'))}
let fileMode='db';async function importFile(file){if(!file)return;try{if(file.size>15*1024*1024)throw Error('Файл завеликий.');let next=/\.xlsx$/i.test(file.name)?await readLedger(file):JSON.parse(await file.text());
 if(next.book)return previewBook(next.book);if(fileMode==='group'){if(next.type!=='roz-group'||!dateOK(next.date))throw Error('Оберіть файл розкладу групи.');validateLessons(next.rows,next.group);modal('Прийняти розклад '+next.group,'<p>'+Model.format(next.date)+' · '+next.rows.length+' пар. Поточний розклад цієї групи на дату буде замінено.</p>',async()=>{if(typeof Team!=='undefined')await Team.write(next.date,next.group,next.rows);(db.lessons[next.date]??={})[next.group]=next.rows;date=next.date;pairGroup=next.group;tab=4},'Прийняти')}
 else{next=Model.normalize(next);for(let day of Object.values(next.lessons))for(let [g,rows] of Object.entries(day))validateLessons(rows,g);modal('Імпорт даних','<p>'+next.people.filter(p=>p.active).length+' осіб. Імпорт замінить дані цього браузера. Поточну копію можна зберегти перед заміною.</p>'+btn('export','Download','Зберегти поточну копію'),()=>{Model.loadPlan(next,db.plan);liveTime=false;db=next;date=db.date;time=db.time;group='';tab=0;page=0},'Імпортувати')}
 }catch(e){modal('Не вдалося відкрити файл','<p>'+h(e.message)+'</p>')}finally{$('file').value=''}}
function action(cmd){let [a,k,d]=cmd.split(':');if(Team.member&&['variant','who','leader','directory','pdfreset','showDate','book','online','choose','data','import','gimport','export','goexample','sampleclasses','nav','group','slot','cell','unlockEdit','person','pl','invite'].includes(a))return;if(['setTime','month','goexample','sampleclasses','showDate'].includes(a))liveTime=false;
 const m=$('modal');if(!Access.owner()&&['data','import','export','book','online','variant','leader','pl','gimport'].includes(a))return;if(!Access.writer()&&['slot','lock','unlockEdit','addLeave','editLeave','removeLeave','photo','parseLeave'].includes(a))return;if(['lessons','pdfreset'].includes(a)&&!Access.can(pairGroup||groups()[0]))return;switch(a){
 case 'account':return Access.account();case 'user':return Access.user(+k);case 'newUser':return Access.user();case 'logout':return Access.logout();case 'revoke':return Access.revoke(+k);case 'reload':return location.reload();
 case 'addLeave':return Leave.editor();case 'editLeave':return Leave.editor(+k);case 'removeLeave':return Leave.remove(+k);case 'photo':return $('leavePhoto').click();case 'parseLeave':return Leave.review();case 'clearPhoto':return Leave.clear();
 case 'directory':return directory();
 case 'showDate':date=k;render();Team.refresh();return;
 case 'pdfreset':return restorePDF();
 case 'who':return peopleAt(+k);
 case 'leader':return chooseLead(+k);
 case 'variant':{const day=stats().day;((db.intervals??={})[day.key]??={}).variant=+k;return commit('Варіант збережено на вибраний період')}
 case 'book':fileMode='book';$('file').accept='.xlsx';return $('file').click();
 case 'online':return onlineBook();
 case 'choose':pairGroup=k;return render();
 case 'nav':return openTab(+k);
 case 'close':return m.close();
 case 'quick':return modal('Час розрахунку','<div class="chips">'+['08:00','12:00','13:30','17:59','18:00','20:00'].map(t=>btn('setTime:'+t,'',t)).join('')+'</div>');
 case 'setTime':time=k+':'+d;m.close();return commit('Час змінено');
 case 'now':liveTime=true;({date,time}=Model.clock());return commit('За київським часом');
 case 'group':group=k;query='';return openTab(1);
 case 'theme':document.documentElement.classList.toggle('dark');try{localStorage.setItem('r-theme',document.documentElement.classList.contains('dark')?'dark':'light')}catch{}return;
 case 'pg':page=Math.max(0,page+Number(k));return makeGrid();
 case 'lock':locked=!locked;return render();
 case 'month':{let base=new Date(date.slice(0,7)+'-01T12:00Z');base.setUTCMonth(base.getUTCMonth()+Number(k));date=base.toISOString().slice(0,10);return commit('Місяць змінено')}
 case 'person':return cell(+k,date);
 case 'unlockEdit':locked=false;render();return cell(+k,d);
 case 'cell':return cell(+k,d);
 case 'slot':return slotEdit(k);
 case 'pl':return placeEdit(+k);
 case 'lessons':return lessonEdit();
 case 'grouptext':return copyText(Model.lessonReport(db,date,pairGroup||groups()[0],time));
 case 'gexport':{let g=pairGroup||groups()[0];return download(g+' '+date+'.json',{type:'roz-group',group:g,date,rows:Model.lessonDay(db,date,time)[g]||[]})}
 case 'data':return dataMenu();
 case 'export':return download('Розрахунок С5 '+date+'.json',db);
 case 'gimport':case 'import':fileMode=a==='import'?'db':'group';$('file').accept=fileMode==='db'?'.xlsx,.json':'.json';$('file').click();return;
 case 'goexample':date='2026-12-11';time='08:00';m.close();tab=0;return commit();
 case 'sampleclasses':date='2026-11-20';m.close();tab=4;return commit();
 case 'copy':return copyText($(k).textContent);
 case 'print':return window.print();
 case 'team':return Team.menu();
 case 'invite':return Team.invite();
 case 'sync':return Team.refresh(true);
 }}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)action(b.dataset.act)});
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;page=0;makeGrid()}});
document.addEventListener('change',e=>{if(['date','time','month'].includes(e.target.id))liveTime=false;switch(e.target.id){
 case 'date':if(dateOK(e.target.value)){date=e.target.value;commit('Дату змінено')}break;
 case 'time':if(e.target.value){time=e.target.value;commit('Час змінено')}break;
 case 'month':if(dateOK(e.target.value+'-01')){date=e.target.value+'-01';commit('Місяць змінено')}break;
 case 'group':group=e.target.value;page=0;makeGrid();break;
 case 'pgroup':pairGroup=e.target.value;render();break;
 case 'file':importFile(e.target.files[0]);break;
 case 'mode':if(!Access.owner())return;day().mode=e.target.value;commit();break;
 }});

