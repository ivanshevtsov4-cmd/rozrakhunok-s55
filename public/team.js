'use strict';
const Team={member:'',decorate(){},async write(){},refresh(){return Access.refresh()}};
const Access=(()=>{
 let actor={role:SEED?'owner':''},rev='',last='',syncing=false,loading=false,stale=false;
 const roleTitle=r=>r==='reports'?'Лише розрахунки':r==='owner'?'Власник':r==='viewer'?'Перегляд':'КГ '+r;
 const owner=()=>actor.role==='owner',commander=()=>/^С-5[1-5]$/.test(actor.role),can=g=>owner()||(commander()&&actor.role===g);
 async function api(path,body,headers={}){
  const res=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Roz':'1',...headers},body:body?JSON.stringify(body):undefined,cache:'no-store'});
  if(res.status===304)return null;
  let data=await res.json().catch(()=>({}));if(!res.ok){
   if(res.status===401&&path!=='login')location.reload();
   const error=new Error(data.error||'Сервер недоступний. Спробуйте ще раз.');error.status=res.status;throw error
  }return data
 }
 async function init(){
  if(SEED){Model.loadPlan(db,SEED.plan);return true}
  actor=await api('session');
  if(!actor.role){login();return false}
  
  if(actor.role==='reports'){
    document.body.classList.add('signin','reportOnly');
    const box=$('main');
    async function update(){
     try{
      const reports=await api('reports');
      box.innerHTML='<section class="panel"><div class="between"><h1>Розрахунок+</h1><button id="outRep">Вийти</button></div><p>С5 · Перегляд і копіювання</p></section>'+[['course','Розрахунок курсу'],['pairs','Розхід на пари'],['shelter','Укриття']].filter(([k])=>reports[k]).map(([k,title])=>'<section class="panel sp"><div class="between"><h2>'+title+'</h2><button class="main" id="cp'+k+'">Копіювати</button></div><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;margin-top:1rem;user-select:text">'+h(reports[k])+'</pre></section>').join('');
      $('outRep').onclick=logout;
      for(const k of Object.keys(reports))if($('cp'+k))$('cp'+k).onclick=async e=>{try{await navigator.clipboard.writeText(reports[k]);e.target.textContent='Скопійовано'}catch{toast('Виділіть текст для копіювання')}};
     }catch(e){box.textContent=e.message}
    }
    await update();setInterval(update,60000);return false
  }
  let remote=await api('state');rev=remote.rev;
  let next=Model.normalize(remote.data);
  if(!rev&&owner()&&actor.platform&&!db.demo&&db.revision===next.revision)next={...db,plan:next.plan};
  db=next;Model.loadPlan(db,db.plan);db.lessons['2026-11-20']??=structuredClone(LESSON_EXAMPLE);
  if(!rev&&owner())rev=(await api('state',{data:db,rev:''})).rev;
  last=JSON.stringify(db);pairGroup=commander()?actor.role:'';if(commander())group=actor.role;
  document.body.classList.add(owner()?'owner':actor.role==='viewer'?'viewer':'commander');
  
  return true
 }
 function phoneLink(){
  if(location.hostname!=='rozrakhunok-plus.localhost')return null;
  const a=document.createElement('a');
  a.href='/phone';a.target='_blank';a.rel='noopener';a.dataset.phone='true';
  a.textContent='QR-код для телефона';a.style.cssText='color:var(--green);font-size:14px;font-weight:600;text-decoration:underline;text-underline-offset:3px';
  return a
 }
 function login(){
  document.body.classList.add('signin');
  $('main').innerHTML=courseView('login',{logo:icon('Layers3')});
  $('mail').value=actor.email||'';
  if(actor.platform&&!actor.allowed)$('authErr').textContent='Власник ще не зареєстрував цю пошту.';
  const link=phoneLink();
  if(link){
   const note=document.createElement('small');
   note.textContent='Ця адреса працює лише на ПК. ';
   note.append(link);$('loginForm').append(note)
  }
  if(actor.server)$('pass').parentElement.firstChild.textContent='Пароль';
  if(actor.external){
   const line=label('Одноразовий код',input('deviceCode','','text','autocomplete="one-time-code" autocapitalize="none" maxlength="20"'))+'<small>Для першого входу отримайте код від власника. Браузер зберігає підтвердження 90 днів.</small>';
   $('loginForm').querySelector('button').insertAdjacentHTML('beforebegin',actor.known?'<details><summary>Підключити інший акаунт</summary>'+line+'</details>':line);
  }
  $('loginForm').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{await api('login',{email:V('mail'),password:$('pass').value,code:$('deviceCode')?.value.trim()});location.reload()}catch(err){$('authErr').textContent=err.message;$('pass').value='';b.disabled=false}}
 }
 function badge(){return SEED?'Автономно':roleTitle(actor.role)+(syncing?' · Зберігаю…':stale?' · Не збережено':'')}
 function decorate(){
  if(SEED)return;
  const top=document.querySelector('#top .row');
  if(top&&!top.querySelector('[data-phone]')){
   const link=phoneLink();if(link)top.append(link)
  }
  const tag=document.querySelector('#top .tag');if(tag)tag.textContent=badge();
  for(let el of document.querySelectorAll('[data-act]')){
   const [cmd,k]=el.dataset.act.split(':');const g=pairGroup||groups()[0];
   if((!owner()&&['data','book','import','export','variant','leader','pl','online','gimport'].includes(cmd))||
      (!can(g)&&['lessons','pdfreset'].includes(cmd))||
      (actor.role==='viewer'&&['lock','unlockEdit','slot','addLeave','photo','parseLeave','editLeave','removeLeave'].includes(cmd)))el.hidden=true
  }
  if(!owner()&&$('mode'))$('mode').disabled=true
 }
 function changes(snapshot){
  const state=JSON.parse(snapshot);
  if(owner())return state;
  const before=JSON.parse(last),g=actor.role,lessons={},slots={};
  for(const [date,day] of Object.entries(state.lessons)){
   if(Object.hasOwn(day,g)&&JSON.stringify(day[g])!==JSON.stringify(before.lessons[date]?.[g]))lessons[date]={[g]:day[g]};
  }
  for(const [date,row] of Object.entries(state.slots)){
   if(JSON.stringify(row)!==JSON.stringify(before.slots[date]))slots[date]=row;
  }
  return {people:state.people,events:state.events,lessons,slots}
 }
 async function persist(){
  if(SEED||syncing||stale||!actor.role||actor.role==='viewer')return;
  let snapshot=JSON.stringify(db);if(snapshot===last)return;
  syncing=true;decorate();
  try{while(snapshot!==last){let saved=await api('state',{rev,data:changes(snapshot)});rev=saved.rev;last=snapshot;snapshot=JSON.stringify(db)}toast('Збережено на сервері')}
  catch(err){stale=true;modal('Правки не збережено',hint(err.message)+'<p>Перезавантажте спільну відомість перед новими правками.</p>'+(owner()?btn('export','Download','Зберегти локальну копію'):'')+btn('reload','RefreshCw','Перезавантажити'))}
  finally{syncing=false;decorate()}
 }
 async function refresh(){
  if(SEED||!actor.role||loading||syncing||stale||$('modal').open||document.visibilityState!=='visible')return;
  loading=true;let version=rev;
  try{let remote=await api('state',null,{'If-None-Match':'"'+rev+'"'});
   if(remote&&version===rev&&remote.rev!==rev&&!syncing&&!stale&&!$('modal').open){
    db=Model.normalize(remote.data);Model.loadPlan(db,db.plan);rev=remote.rev;last=JSON.stringify(db);render();toast('Отримано зміни курсу')
   }
  }catch(e){toast(e.message)}finally{loading=false}
 }
 let users=[];
 function connectPanel(){
  if(!actor.server||!owner())return '';
  return '<div class="stack"><label>Новий браузер<select id="pairUser">'+[actor,...users].map(u=>'<option>'+h(u.email)+'</option>').join('')+'</select></label><button type="button" id="pairNow">Створити код для входу</button><output id="pairResult"></output></div>'
 }
 document.addEventListener('click',async e=>{
  if(e.target.id!=='pairNow'||!actor.server||!owner())return;
  const output=$('pairResult'),mail=V('pairUser');
  try{
   const answer=await api('device',{email:mail});
   output.textContent=mail+' · '+answer.code+' · 15 хвилин';
   setTimeout(()=>output.textContent='',900000)
  }catch(err){output.textContent=err.message}
 });
 async function account(){
  try{users=owner()?await api('users'):[];
   modal('Обліковий запис','<strong>'+h(actor.email)+'</strong><small>'+h(roleTitle(actor.role))+'</small>'+connectPanel()+(owner()?btn('newUser','UsersRound','Зареєструвати користувача','main')+(actor.platform?'<small>Для входу також потрібен доступ до приватного сайту з тієї самої пошти.</small>':'')+users.map((u,i)=>'<div class="between"><div>'+h(u.email)+'<br><small>'+h(roleTitle(u.role))+'</small></div>'+btn('user:'+i,'Pencil','Змінити доступ')+'</div>').join(''):'')+btn('logout','LockKeyhole','Вийти'))
  }catch(e){toast(e.message)}
 }
 function user(i){
  let entry=users[i];modal(entry?'Доступ користувача':'Реєстрація',label('Пошта',input('inviteEmail',entry?.email||'','email','required '+(entry?'readonly':'')))+
  label('Права',select('accessRole',[['reports','Лише розрахунки'],['viewer','Курсант · перегляд'],...groups().map(g=>[g,'Командир '+g])],entry?.role||'reports'))+
  label(entry?'Новий пароль, якщо потрібно':(actor.server?'Пароль від 10 символів':'PIN з 4 цифр або пароль від 10 символів'),input('invitePass','','password','autocomplete="new-password" minlength="4" maxlength="100" '+(entry?'':'required')))+
  (entry?btn('revoke:'+i,'LockKeyhole','Скасувати доступ'):''),async()=>{await api('users',{email:V('inviteEmail'),role:V('accessRole'),password:$('invitePass').value})})
 }
 function revoke(i){const email=users[i].email;modal('Скасувати доступ',hint('Закрити доступ для '+email+'?'),()=>api('users',{email,remove:true}),'Скасувати доступ')}
 async function logout(){if(syncing||stale){toast('Є незбережені зміни');return}await api('logout',{});location.reload()}
 window.addEventListener('beforeunload',e=>{if(syncing||stale){e.preventDefault();e.returnValue=''}});
 return {init,decorate,can,owner,persist,refresh,account,user,revoke,logout,writer:()=>owner()||commander()}
})();

