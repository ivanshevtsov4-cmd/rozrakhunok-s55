'use strict';
const $=id=>document.getElementById(id),h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=k=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+(ICONS[k]||'')+'</svg>';
const btn=(action,k,title,cls='')=>'<button type="button" data-act="'+h(action)+'" class="'+cls+'" aria-label="'+h(title)+'" title="'+h(title)+'">'+(k?icon(k):'')+(cls==='icon'?'':'<span>'+h(title)+'</span>')+'</button>';
const input=(id,value,type='text',attrs='')=>'<input type="'+type+'" id="'+id+'" value="'+h(value)+'" '+attrs+'>';
const select=(id,items,chosen,label)=>'<select id="'+id+'" aria-label="'+h(label||id)+'">'+items.map(item=>{let [v,t]=Array.isArray(item)?item:[item,item];return '<option value="'+h(v)+'" '+(v===chosen?'selected':'')+'>'+h(t)+'</option>'}).join('')+'</select>';
const label=(t,content)=>'<label>'+h(t)+content+'</label>', V=id=>$(id).value.trim(), head=(title,end='')=>'<div class="head between"><h2>'+h(title)+'</h2>'+end+'</div>',hint=(t,ok=false)=>'<div class="hint '+(ok?'ok':'')+'">'+icon(ok?'CircleCheck':'CircleAlert')+h(t)+'</div>',pill=(t,c='var(--green)')=>'<span class="pill" style="--tone:'+c+'">'+h(t)+'</span>',dot=c=>'<i class="dot" style="--tone:'+c+'"></i>',colors=['#159c83','#5485d8','#eaaa54','#9f76cc','#de7485','#339fae','#7ca257'];
const nav=[['Розрахунок курсу','LayoutDashboard'],['О/С','UsersRound'],['Наряди','CalendarDays'],['Укриття','ShieldCheck'],['Розхід на пари','ClipboardList'],['Звільнення','Clock3'],['Швидка позначка','Pencil']];
const memberGroup=null;
const key=memberGroup?'roz-group-v3-'+memberGroup:SEED?'roz-local-v3':'roz-web-v3',base=()=>Model.normalize(structuredClone(SEED||Model.demo()));let db=base(),tab=0,query='',group='',page=0,locked=true,pairGroup='',lastToast,stored=true,currentOnly=false;
try{let last=localStorage.getItem(key);if(last){const saved=JSON.parse(last);if(!saved.demo||!SEED)db=Model.normalize(saved)};document.documentElement.classList.toggle('dark',localStorage.getItem('r-theme')==='dark')}catch{stored=false}
db.lessons['2026-11-20']??=structuredClone(LESSON_EXAMPLE);
let date=db.date,time=db.time,liveTime=true;
const groups=()=>[...new Set(db.people.filter(p=>p.active).map(p=>p.group))].sort(),dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-02'&&d<='2099-12-30',stats=()=>Model.calc(db,date,time),day=()=>db.days[date]??=(structuredClone(stats().day));
function toast(t){clearTimeout(lastToast);$('toast').textContent=t;$('toast').hidden=false;lastToast=setTimeout(()=>$('toast').hidden=true,3500)}
function save(){if(!SEED)return Access.persist();db.date=date;db.time=time;try{localStorage.setItem(key,JSON.stringify(db));stored=true}catch{stored=false}}
function commit(t='Збережено'){save();render();if(t!=='Збережено'||SEED)toast(stored?t:'Збереження браузера недоступне.')}
function openTab(n){tab=n;page=0;render();window.scrollTo(0,0)}
function layout(){
 $('side').innerHTML=courseView('sidebar', {
    logo: icon('Layers3'),
    menu: nav.map(([s,k],i)=>i===6&&!Access.writer()?'':btn('nav:'+i,k,s,i===tab?'on':'')).join(''),
    data: btn('data','Database','Дані та імпорт'),
    theme: btn('theme','Moon','Тема оформлення'),
    account: SEED?'':btn('account','UsersRound','Мій профіль')
  });
 $('top').innerHTML=courseView('topbar', {
    title: nav[tab][0],
    check: icon('CheckCheck'),
    status: stored?'Локальні дані':'Експортуйте копію',
    account: SEED?'':btn('account','UsersRound','Обліковий запис','icon'),
    settings: btn('data','Settings2','Дані','mobile'),
    theme: btn('theme','Moon','Тема','icon')
  });
}
function heading(){let full=new Date(date+'T12:00:00').toLocaleDateString('uk-UA',{day:'numeric',month:'long',year:'numeric',weekday:'long'});return courseView('heading', {
    variant: tab===0?'coverTitle':'',
    title: ['Розрахунок курсу','Відомість О/С','Наряди курсу','Розхід на укриття','Розхід на пари','Звільнення','Швидка позначка'][tab],
    date: h(full),
    suffix: Team.member?'':db.demo?' · Без списку': ' · С5',
    dateField: input('date',date,'date','aria-label="Дата розрахунку" min="2000-01-02" max="2099-12-30"'),
    timeField: input('time',time,'time','aria-label="Час розрахунку"'),
    now: btn('now','Clock3','Зараз',liveTime?'on':''),
    pick: btn('quick','CalendarClock','Обрати час','icon')
  })}
function metrics(s){return '<div class="cards">'+[['За списком',s.all,'UsersRound','var(--blue)'],['У наявності',s.present,'UserRoundCheck','var(--green)'],['У наряді',s.duty,'ShieldCheck','#9461be'],['Звільнення (Зв)',s.leave,'UserRoundMinus','var(--gold)']].map(([t,a,k,c],i)=>'<div class="card"><div class="cardtop">'+t+'<span class="spot" style="--tone:'+c+'">'+icon(k)+'</span></div><div class="big">'+(i===1&&!s.coreOk?'≤ '+Math.max(0,a.length-s.gaps):a.length)+'</div><small>'+(i===1&&!s.coreOk?'Попередньо · звірте наряд':'З них жінок — '+a.filter(x=>x.female).length)+'</small></div>').join('')+'</div>'}
function chart(s){let bars=groups().map(g=>{let a=s.all.filter(p=>p.group===g),n=a.filter(p=>p.status==='В/н').length,k=a.filter(p=>Model.duties.includes(p.status)).length;return '<button class="bar" data-act="group:'+h(g)+'"><span>'+h(g)+'</span><span class="track">'+[n,k,a.length-n-k].map((v,i)=>v?'<i style="flex:'+v+';--tone:'+colors[i]+'"></i>':'').join('')+'</span><b>'+(s.gaps?'≤ ':'')+n+' / '+a.length+'</b></button>'}).join('');
 let at=0;const ring=s.places.map((p,i)=>{let pct=s.sum?100*(p.n||0)/s.sum:0,part='<circle cx="50" cy="50" r="42" pathLength="100" fill="none" stroke="'+colors[i%colors.length]+'" stroke-width="12" stroke-dasharray="'+Math.max(0,pct-.7)+' 100" stroke-dashoffset="'+(-at)+'"/>';at+=pct;return part}).join('');
 return '<div class="cols sp"><section class="panel">'+head('Наявність за групами',s.gaps?'<small>Попередньо · В/н із З/с</small>':'<small>В/н із З/с</small>')+'<div class="legend">'+['У наявності','Наряд','Відсутні'].map((n,i)=>'<span>'+dot(colors[i])+n+'</span>').join('')+'</div><div style="margin-top:9px">'+bars+'</div></section><section class="panel">'+head(s.day.planned?'Укриття · '+s.day.label+' · '+['А','В','С'][s.day.variant]:'Укриття',btn('nav:3','','Деталі','link'))+'<div class="ringrow"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" stroke-width="12"/>'+ring+'</svg><div><b>'+(s.ok?s.sum:s.sum||'—')+'</b>в укриттях</div></div><div class="keys">'+s.places.map((p,i)=>'<div class="between"><span class="key">'+dot(colors[i%colors.length])+h(p.name)+'</span><b>'+(p.n??'—')+'</b></div>').join('')+'<div class="between"><span class="muted">'+(s.day.planned?'Поза укриттями':'Звільнені')+'</span><b>'+(s.day.planned?s.day.out.length:s.leave.length)+'</b></div></div></div></section></div>'}
function reportPanel(name,text,action,id){return '<section class="panel">'+head(name,btn(action,'Copy','Копіювати','link'))+'<pre id="'+id+'" class="report">'+h(text)+'</pre></section>'}
function overview(s){let body=Model.report(s,date,time);let extra=['Л/р','Ш','В','Вд'].map(k=>[k,s.away.filter(x=>x.status===k)]).filter(x=>x[1].length);let dk=Model.shift(date,time);let detail=s.gaps?'<div class="balance sp"><div><strong>Підтверджено '+s.duty.length+' з '+(s.duty.length+s.gaps)+' місць у наряді</strong><small>Зміна з 18:00 · '+Model.format(dk)+' · До звірки — '+h(s.openPosts)+'</small></div>'+btn('slot:'+dk,'Pencil','Звірити зміну')+'</div>':'';return courseView('overview', {
    metrics: metrics(s),
    duty: detail,
    absences: extra.length?'<div class="legend sp">'+extra.map(([k,list])=>pill(Model.names[k]+' · '+Model.pair(list),'var(--gold)')).join('')+'</div>':'',
    chart: chart(s),
    report: reportPanel('Розрахунок о/с',body,'copy:person','person'),
    heading: head('Звірка розрахунку'),
    issues: s.issues.length?s.issues.map(t=>hint(t)).join(''):hint('ЧК і два ДК враховані. Баланс — '+s.all.length+' осіб.',true),
    balance: hint(s.ok?'Розхід на укриття збігається із З/с.':'Розхід на укриття потребує звірки.',s.ok),
    warnings: s.places.filter(p=>p.issue).map(p=>hint(p.name+' — старший має позначку «'+p.issue+'».')).join(''),
    open: btn('nav:1','UsersRound','Відкрити О/С'),
    print: btn('print','Printer','Друк')
  })}
function ledger(){return courseView('ledger', {
    heading: head('Відомість за місяць',btn('lock',locked?'LockKeyhole':'Pencil',locked?'Дозволити правки':'Заблокувати правки',locked?'':'on')),
    search: input('q',query,'search','placeholder="Пошук за прізвищем або посадою" aria-label="Пошук"'),
    group: select('group',[['','Усі групи'],...groups()],group,'Група'),
    previous: btn('month:-1','ChevronLeft','Попередній місяць','icon'),
    month: input('month',date.slice(0,7),'month','aria-label="Місяць"'),
    next: btn('month:1','ChevronRight','Наступний місяць','icon'),
    legend: ['В/н','ЧК','ДК','ЧЖГ','ДЖГ','Н27','Зв','Л/р','Ш','В','Вд'].map(s=>'<span>'+pill(s)+' '+Model.names[s]+'</span>').join('')
  })}
function makeGrid(){let list=db.people.map((p,id)=>({...p,id})).filter(p=>p.active&&(!group||p.group===group)&&[p.name,p.role,p.group,Model.roleName(p.role)].join(' ').toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>a.group.localeCompare(b.group)||a.name.localeCompare(b.name,'uk')),m=date.slice(0,7),count=new Date(Number(m.slice(0,4)),Number(m.slice(5)),0).getDate(),dates=Array.from({length:count},(_,i)=>m+'-'+String(i+1).padStart(2,'0')),snap=dates.map(d=>new Map(Model.roster(db,d,time).map(p=>[p.id,p])));page=Math.min(page,Math.max(0,Math.ceil(list.length/20)-1));
 $('grid').innerHTML='<div class="scroll matrix"><table><thead><tr><th>ПІБ · група</th>'+dates.map((d,i)=>'<th class="'+(d===date?'selected':'')+'">'+(i+1)+'<br><span class="regular">'+new Date(d+'T12:00').toLocaleDateString('uk-UA',{weekday:'short'})+'</span></th>').join('')+'</tr></thead><tbody>'+list.slice(page*20,page*20+20).map(p=>'<tr><td>'+btn('person:'+p.id,'',p.name,'link')+'<div class="mini">'+h(p.group)+' · '+h(Model.roleName(p.role))+' · '+h(p.rank)+'</div></td>'+snap.map((d,i)=>{let s=d.get(p.id).status;return '<td class="'+(dates[i]===date?'selected':'')+'"><button class="cell" data-act="cell:'+p.id+':'+dates[i]+'" title="'+h(p.name)+' · '+dates[i]+' · '+Model.names[s]+'" style="'+(s==='В/н'?'color:var(--muted)':'background:var(--mint);color:var(--green)')+'">'+(s==='В/н'?'·':s)+'</button></td>'}).join('')+'</tr>').join('')+'</tbody></table>'+(!list.length?'<div class="empty">Нікого не знайдено</div>':'')+'</div><div class="foot"><span>'+list.length+' осіб · станом на '+time+'</span><div class="row">'+btn('pg:-1','ChevronLeft','Назад','icon')+(page+1)+' / '+Math.max(1,Math.ceil(list.length/20))+btn('pg:1','ChevronRight','Далі','icon')+'</div></div>'}
function shifts(s){let dk=Model.shift(date,time),ds=[...new Set([...Object.keys(db.slots),dk])].sort();return courseView('shifts', {
    heading: head('Чергова зміна',btn('slot:'+dk,'Pencil','Редагувати зміну','main')),
    hours: pill('18:00 → 18:00'),
    start: Model.format(dk),
    end: Model.format(Model.next(dk,1)),
    people: s.duty.map(p=>pill(p.status+' · '+p.name)).join(''),
    issues: s.issues.map(t=>hint(t)).join(''),
    schedule: head('Графік за датою заступання',btn('book','Upload','Оновити з Excel')),
    rows: ds.map(d=>{let a=db.slots[d]||[];return '<tr class="'+(d===dk?'selectedrow':'')+'"><td>'+Model.format(d)+(Model.calc(db,d,'18:00').gaps?'<br>'+pill('Звірити','var(--gold)'):'')+'</td>'+[0,1,2].map(i=>'<td>'+(a[i]&&!db.people.some(p=>p.name===a[i])?pill(a[i]+' ?','var(--gold)'):h(a[i]||'—'))+'</td>').join('')+'<td>'+h(a.slice(3,6).filter(Boolean).join(' · ')||'—')+'</td><td>'+h(a.slice(6).filter(Boolean).join(' · ')||'—')+'</td><td>'+btn('slot:'+d,'Pencil','Зміна '+d,'icon')+'</td></tr>'}).join('')
  })}
function shelters(s){if(s.day.planned)return planView(s);let left=s.all.length-s.leave.length-s.places.reduce((v,p)=>v+p.assigned,0);return courseView('shelters', {
    heading: head('Звірка з особовим складом',select('mode',[['count','За кількістю'],['people','Поіменно']],s.day.mode,'Спосіб підрахунку')),
    balance: hint('В укриттях '+s.sum+' · Звільнені '+s.leave.length+' · За списком '+s.all.length+(s.ok?' · Числа збігаються':' · Заповніть розхід'),s.ok),
    remaining: left,
    places: s.places.map((p,i)=>'<section class="panel"><div class="between"><h2 class="key">'+dot(colors[i])+h(p.name)+'</h2>'+btn('pl:'+i,'Pencil','Редагувати '+p.name,'icon')+'</div><div class="big">'+(p.n??'—')+'</div><p class="muted">Поіменно — '+p.assigned+'</p><h3 class="sp">'+(p.name==='НТБ'?'<small>Національна технічна бібліотека</small><br>':'')+h(p.display||'Старший не вказаний')+'</h3><small>'+h(p.phone||'')+'</small>'+(p.issue?hint('Старший — '+p.issue):'')+'</section>').join(''),
    report: !s.sum?'':s.ok?reportPanel('Розхід на укриття',Model.shelterReport(s),'copy:shelter','shelter'):hint('Рапорт буде доступний після звірки кількості.')
  })}
function classes(){let day=Model.lessonDay(db,date,time),gr=pairGroup||groups()[0],text=Model.lessonReport(db,date,undefined,time);return courseView('classes', {
    week: weekNav(),
    heading: head('Розклад групи',select('pgroup',groups(),gr,'Група')),
    lessons: (day[gr]||[]).map(p=>'<div class="between"><strong>'+p.num+' пара</strong><span>'+h(p.building)+(p.room?', '+h(p.room)+' ауд':'')+(p.note?' · '+h(p.note):'')+'</span>'+pill((p.pending?'до ':'')+p.count+' о/с')+'</div>').join('')||'<p class="empty">На цю дату розклад ще не внесено.</p>',
    edit: btn('lessons','Pencil','Внести розклад','main'),
    restore: db.plan?.week?.[date]?.[gr]&&!Team.member?btn('pdfreset','RefreshCw','Із PDF'):'',
    group: btn('grouptext','Copy','Текст групи'),
    exportFile: btn('gexport','Download','Файл групи'),
    importFile: btn('gimport','Upload','Прийняти файл'),
    course: head('Розклади курсу',Team.member?'':btn('book','Upload','Розклад Excel')),
    groups: groups().map(g=>'<button type="button" class="between cls-group courseRow" data-act="choose:'+h(g)+'"><b>'+h(g)+'</b>'+pill((day[g]?.length||0)+' пар',day[g]?.length?'var(--green)':'var(--muted)')+'</button>').join(''),
    report: Object.values(day).some(a=>a.length)?reportPanel('Загальний розхід на пари',text,'copy:classes','classes'):hint('Додайте розклад групи. Загальний розхід формується з усіх внесених груп.')
  })}
function render(){layout();let s=stats();$('main').innerHTML=heading()+[()=>overview(s),ledger,()=>shifts(s),()=>shelters(s),classes,Leave.view,FastMark.view][tab]();if(tab===1)makeGrid();Access.decorate()}

function planView(s){
 const plan=s.day,unmatched=s.all.length-s.sum-plan.out.length;
 const tabs=['А','В','С'].map((v,i)=>btn('variant:'+i,'','Варіант '+v,plan.variant===i?'on':'')).join('');
 const cards=s.places.map((p,i)=>'<section class="panel routeCard">'+
 '<div class="between"><h2 class="key">'+dot(colors[i%colors.length])+h(p.name)+'</h2>'+btn('leader:'+i,'Pencil','Старший · '+p.name,'icon')+'</div>'+
 '<div class="between"><div class="big">'+p.assigned+'</div>'+btn('who:'+i,'UsersRound','Список','link')+'</div>'+
 '<div class="legend">'+(p.groups.length?p.groups.map(g=>pill(g+' · '+s.all.filter(x=>x.place===p.name&&x.group===g).length)).join(''):pill(p.refs.length?'Вручну':'Ліжковий режим'))+'</div>'+
 ((p.lead||p.groups.length)?'<small class="leadLabel">'+(p.swap?'Заміна по '+Model.format(p.swap.to):'Штатний старший')+'</small>':'')+'<p>'+h(p.display||'Старший не вказаний')+'</p>'+(p.issue?hint('Звірте старшого · '+p.issue):'')+
 (p.refs.length?'<small>За документом · '+h(p.refs.join(' + '))+'</small>':'')+'</section>').join('');
 return courseView('planView', {
    heading: head('Розподіл за відомістю',pill(plan.label+' · '+plan.period)),
    tabs: tabs,
    day: btn('setTime:08:00','Clock3','08:00'),
    night: btn('setTime:18:00','Clock3','18:00'),
    summary: hint('За планом в укриттях '+s.sum+' · Поза укриттями '+plan.out.length+' · За списком '+s.all.length+(unmatched?' · Без розподілу '+unmatched:''),s.ok),
    places: cards,
    check: head('Звірка з О/С'),
    totals: ['Зв','Ш','В','Вд'].map(k=>'<div class="between cls-group"><span>'+Model.names[k]+'</span><b>'+plan.out.filter(p=>p.status===k).length+'</b></div>').join(''),
    report: !s.sum?'':s.ok?reportPanel('Розхід на укриття',Model.shelterReport(s),'copy:shelter','shelter'):hint('Уточніть усі призначення для рапорту.')
  })
}
function peopleAt(i){
 const s=stats(),p=s.places[i],list=s.all.filter(x=>x.place===p.name);
 modal(p.name+' · '+list.length,list.map(x=>'<div class="between"><span>'+h(x.group)+' · '+h(x.name)+'</span>'+pill(x.status)+'</div>').join('')||'<p>Призначень немає.</p>')
}
function chooseLead(i){
 const s=stats(),p=s.places[i],choices=s.all.filter(x=>x.place===p.name&&x.status==='В/н').map(p=>p.name),active=p.swap;
 const text=p.regular?'Штатний старший · '+p.regular:'Штатного старшого в документі не зазначено';
 if(active&&!choices.includes(active.name))choices.push(active.name);
 modal('Старший · '+p.name,'<p>'+h(text)+'</p>'+label('Заміна',select('newlead',[['','За штатним розподілом'],...choices],active?.name||''))+
 fields(label('З дати',input('leadFrom',active?.from||date,'date','required')),label('По дату включно',input('leadTo',active?.to||date,'date','required')))+
 '<small>За замовчуванням заміна діє один календарний день у цьому укритті. Після зазначеної дати повертається штатний старший. Щоб скасувати заміну, виберіть штатний розподіл.</small>',()=>{
 const name=V('newlead'),from=V('leadFrom'),to=V('leadTo');
 const others=(db.leadSwaps||[]).filter(x=>x!==active);
 if(name){
 if(!dateOK(from)||!dateOK(to)||from>to)throw Error('Перевірте дати заміни.');
 if(others.some(x=>(x.place===p.name||x.name===name)&&from<=x.to&&to>=x.from))throw Error('У цьому періоді вже є заміна для укриття або старшого.');
 others.push({name,from,to,place:p.name})
 }
 db.leadSwaps=others
 })
}


function weekNav(){
 const dates=Object.keys(db.plan?.week||{});if(Team.member||!dates.length)return '';
 return '<section class="panel weekNav">'+head('Розклад · 18 тиждень',btn('directory','Database','Аудиторії'))+
 '<div class="chips">'+dates.map(d=>btn('showDate:'+d,'',new Date(d+'T12:00').toLocaleDateString('uk-UA',{weekday:'short'})+' '+Model.format(d).slice(0,5),date===d?'on':'')).join('')+'</div>'+
 '<p class="muted sp">'+(dates.includes(date)?'Кількість за О/С на '+h(time)+'. Позначка «до» означає, що наряд потребує звірки.':'У PDF є розклад лише на 14–19 грудня. Для інших дат додайте пари вручну або з Excel.')+'</p></section>'
}
function directory(){
 modal('Аудиторії за корпусами','<small>Усі групи · 18 тиждень · 14–19.12.2026</small>'+Object.entries(db.plan.rooms).sort(([a],[b])=>parseInt(a)-parseInt(b)).map(([b,list])=>'<div><h3>'+h(b)+'</h3><div class="legend sp">'+list.map(r=>pill(r)).join('')+'</div></div>').join(''))
}
function restorePDF(){
 const g=pairGroup||groups()[0];modal('Повернути розклад із PDF','<p>'+h(g)+' · '+Model.format(date)+'. Ручні зміни пар цієї групи за день буде замінено.</p>',async()=>{
 const rows=Model.pdfRows(db,date,g);await Team.write(date,g,rows);db.lessons[date][g]=rows
 },'Відновити')
}


// Insert only pre-rendered fragments. Escape dynamic text with h() at the call site.
function courseView(name, fragments) {
  const source = document.getElementById('course-' + name).textContent.trim();
  return source.replace(/%%(\w+)%%/g, (_, key) => {
    if (!Object.hasOwn(fragments, key)) throw new Error(name + ': ' + key);
    return fragments[key] ?? '';
  });
}
