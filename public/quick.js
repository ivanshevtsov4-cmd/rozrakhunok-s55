'use strict';
const FastMark=(()=>{
 let typed='';
 const clean=x=>x.toLowerCase().replace(/[’ʼ']/g,'').replace(/ї/g,'ї').replace(/[.,]/g,' ').replace(/\s+/g,' ').trim();
 const actions=[
 ['В/н',/^(?:в\/н|наявності|в наявності|у наявності|повернувся|повернулася|наявний|наявна)$/],
 ['Вд',/^(?:вд|відрядження|відрядженні)$/],['В',/^(?:в|відпустку|відпустці|відпустка)$/],
 ['Л/р',/^(?:л\/?р|ліжковий|ліжковий режим|ліжковому режимі)$/],['Ш',/^(?:ш|шпиталь|шпиталі|госпіталь)$/],
 ['Зв',/^(?:зв|звільнення|звільненні)$/],['ЧК',/^(чк|черговий курсу)$/],['ДК',/^(дк|днювальний курсу)$/],
 ['ЧЖГ',/^(чжг|чергова жг)$/],['ДЖГ',/^(джг|днювальна жг)$/],['Н27',/^(н ?27|27 ?нк|наряд 27 нк)$/],
 ['auto',/^за графіком$/]
 ];
 const bad=m=>{throw Error(m)};
 function parse(raw,now=Model.clock()){
  let text=raw.trim().replace(/\s+/g,' '),end=now.date,to='23:59',match=text.match(/\s+(?:до|по)\s+(.+)$/iu);
  if(match){
   text=text.slice(0,match.index);
   const m=match[1].match(/^(?:(\d{1,2})[,.\/-](\d{1,2})[,.\/-](\d{4}|\d{2})(?:\s+|$))?(?:(?:о\s+)?([01]?\d|2[0-3]):([0-5]\d))?$/u);
   if(!m||(!m[1]&&!m[4]))bad('Вкажіть дату у форматі 24.12.2026 або час 07:30.');
   if(m[1])end=(m[3].length===2?'20':'')+m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
   if(m[4]){to=m[4].padStart(2,'0')+':'+m[5];if(!m[1]&&to<now.time)end=Model.next(end,1)}
  }
  if(!dateOK(end)||isNaN(Date.parse(end))||new Date(end+'T00:00Z').toISOString().slice(0,10)!==end)bad('Перевірте дату завершення.');
  const group=text.match(/(?:^|\s)[cс]-?5[1-5](?=\s|$)/iu);
  const scope=group?'С-'+group[0].slice(-2):'';
  if(group)text=text.replace(group[0],' ');
  text=clean(text.replace(/^(?:сол\.?|мол\.?\s*с-т|курсант)\s+/iu,''));
  let options=db.people.map((p,id)=>({...p,id})).filter(p=>p.active&&(!scope||scope===p.group)&&text.startsWith(clean(p.name.split(' ')[0])+' '));
  if(!options.length)bad('Прізвище відсутнє у відомості. Виберіть точне написання з підказок.');
  const full=options.filter(p=>text.startsWith(clean(p.name)+' '));
  if(full.length)options=full;
  if(options.length!==1)bad('Є кілька збігів. Уточніть ініціали та групу.');
  const p=options[0];if(!Access.can(p.group))bad('Немає прав редагувати цю групу.');
  let what=text.slice(clean(full.length?p.name:p.name.split(' ')[0]).length).trim().replace(/^(?:убув|вибув|убула|вибула|пішов|пішла|заступив|заступила)\s+/u,'').replace(/^(?:у|в|на)\s+/u,'');
  const status=actions.find(([,re])=>re.test(what))?.[0];
  if(!status)bad('Уточніть позначку. Для наряду напишіть конкретний пост.');
  const duty=Model.duties.includes(status);
  let a=now.date+'T'+now.time,b=end+'T'+to;
  if(duty){
    if(match)bad('Для наряду вкажіть лише пост. Зміна триває з 18:00 до 18:00 наступної доби.');
    a=now.date+'T18:00';b=Model.next(now.date,1)+'T18:00';
  }else if(status!=='auto'&&b<=a)bad('Кінець має бути пізніше за початок.');
  const prior=Model.at(db,p.id,now.date,now.time);
  if(status==='auto'||status==='В/н'&&!match){
    if(Model.roster(db,now.date,now.time).find(x=>x.id===p.id)?.scheduled&&status==='В/н')bad('Курсант у наряді. Звірте призначення у вкладці «Наряди».');
    if(!prior)bad('Зараз діє штатний графік. Ручних позначок немає.');
    return {p,status,a,b:a,prior,finish:true}
  }
  const err=Leave.check({id:p.id,a,b},null);if(err)bad(err);
  if(!duty&&status!=='Зв'){
    if(Object.entries(db.slots).some(([d,slots])=>slots.includes(p.name)&&b===d+'T18:00'))bad('Кінець збігається із заступанням у наряд.');
  }
  if(duty){
    const slot=Model.slotNames.findIndex((s,i)=>s===status&&!db.slots[now.date]?.[i]);
    if(slot<0)bad('На цю зміну немає вільного поста.');
    return {p,status,a,b,slot}
  }
  return {p,status,a,b}
 }
 function apply(r){
  if(!Access.can(r.p.group))bad('Недостатньо прав.');
  if(r.finish){
   const prev=r.prior;
   if(!db.events.includes(prev))bad('Змінилися попередні дані. Повторіть перевірку.');
   if(prev.start+'T'+(prev.fromTime||'00:00')>=r.a)db.events.splice(db.events.indexOf(prev),1);
   else {
    let t=prev.status==='Зв'?r.a:new Date(Date.parse(r.a+'Z')-60000).toISOString().slice(0,16);
    [prev.end,prev.toTime]=t.split('T')
   }
  }else if(r.slot!==undefined){
   const d=r.a.slice(0,10);const slots=Array.from({length:10},(_,i)=>db.slots[d]?.[i]||'');
   if(slots[r.slot])bad('Пост уже зайнято.');
   slots[r.slot]=r.p.name;db.slots[d]=slots
  }else{
   const [start,fromTime]=r.a.split('T'),[end,toTime]=r.b.split('T');
   db.events.push({id:r.p.id,start,end,fromTime,toTime,status:r.status,note:''})
  }
 }
 function view(){
  if(!Access.writer())return '';
  return courseView('quick', {
    command: h(typed),
    people: db.people.filter(p=>p.active&&Access.can(p.group)).map(p=>'<option value="'+h(p.name+' '+p.group+' ')+'"></option>').join(''),
    codes: [...Model.categories,'auto'].map(s=>'<button type="button" data-code="'+s+'">'+h(s==='auto'?'За графіком':s+' · '+Model.names[s])+'</button>').join('')
  });
 }
 const dt=s=>Model.format(s.slice(0,10))+' '+s.slice(11);
 document.addEventListener('input',e=>{if(e.target.id==='fastText')typed=e.target.value});
 document.addEventListener('click',e=>{
  const code=e.target.closest('[data-code]')?.dataset.code;
  if(!code||!$('fastText'))return;
  typed=$('fastText').value.trim()+' '+(code==='auto'?'за графіком':code)+' ';$('fastText').value=typed;$('fastText').focus()
 });
 document.addEventListener('submit',e=>{
  if(e.target.id!=='fastForm')return;e.preventDefault();
  try{
   const raw=V('fastText'),r=parse(raw);
   modal('Підтвердити позначку','<h3>'+h(r.p.name+' · '+r.p.group)+'</h3><p>'+h(r.finish?'Завершити ручну позначку':Model.names[r.status])+'</p><p>'+dt(r.a)+(r.finish?'':' — '+dt(r.b))+'</p>',()=>{
    const fresh=parse(raw);if(fresh.a!==r.a||fresh.b!==r.b||fresh.p.id!==r.p.id)bad('Змінився час. Перевірте команду повторно.');
    apply(fresh);typed='';liveTime=true;({date,time}=Model.clock())
   },'Застосувати')
  }catch(err){$('fastError').textContent=err.message}
 });
 return {view,parse,apply}
})();
