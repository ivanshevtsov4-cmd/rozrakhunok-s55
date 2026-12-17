const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({Intl,Date,structuredClone,assert,console,document:{addEventListener(){},body:{classList:{add(){}}},querySelector(){},querySelectorAll(){return []},getElementById(){return null},documentElement:{classList:{toggle(){}}}},location:{hash:''},localStorage:{getItem(){}},URLSearchParams,TextEncoder,TextDecoder,window:{addEventListener(){}}});
const code=['assets','model','import','app','actions','team','leaves','quick'].map(f=>fs.readFileSync('public/'+f+'.js','utf8')).join('\n');
vm.runInContext(code.replace('return {view,editor','return {prepare,grab:()=>[scanRows,raw],view,editor')+';('+verify.toString()+')()',ctx).catch(e=>{console.error(e);process.exitCode=1});
async function verify(){
 const source=Model.demo();source.demo=false;source.events=[];source.slots={};source.lessons={};
 const day='2026-12-16';
 source.plan={rooms:{},week:{[day]:{'С-51':[['12 НК','123','']],'С-53':[['12 НК','321','']]}}};
 source.people[0].name='Петрів М.А.';source.people[48].name='Петрів Я.К.';
 const requests=[];
 globalThis.fetch=async(path,options)=>{
  const data=path==='/api/session'?{role:'С-53'}:options.body?{rev:'next'}:{rev:'current',data:structuredClone(source)};
  if(options.body)requests.push(JSON.parse(options.body).data);
  return {ok:true,status:200,json:async()=>data};
 };
 toast=()=>{};
 await Access.init();
 assert.equal(group,'С-53');assert.equal(pairGroup,group);
 for(let g of groups())assert.equal(Access.can(g),g==='С-53');
 const now={date:day,time:'13:00'};
 assert.throws(()=>FastMark.parse('Петрів М.А. С-51 В',now));
 const cmd=FastMark.parse('Петрів Я.К. С-53 В до 24.12.2026',now);
 FastMark.apply(cmd);
 assert.equal(Leave.parse('Петрів М.А. С-51 18:00 – 07:30',day).length,0);
 assert.equal(Leave.parse('Петрів Я.К. С-53 18:00 – 07:30',day)[0].id,48);
 Leave.prepare({day,rows:[{id:0,times:['18:00','07:30'],line:1},{id:48,times:['18:00','07:30'],line:2}]});
 const [rows]=Leave.grab();assert.equal(rows.length,1);assert.equal(rows[0].id,48);
 await Access.persist();
 assert.equal(requests.length,1);
 assert.deepEqual(Object.keys(requests[0].lessons),[]);
 assert.equal(requests[0].events[0].id,48);
 db.lessons[day]['С-53'][0].room='555';
 await Access.persist();
 assert.deepEqual(Object.keys(requests[1].lessons[day]),['С-53']);
 assert.equal(requests[1].lessons[day]['С-53'][0].room,'555');
 console.log('OK commander С-53: group default, quick, text, photo, course plan, save scope');
}
