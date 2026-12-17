const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({Intl,Date,structuredClone,assert,console,document:{addEventListener(){},documentElement:{classList:{toggle(){}}}},location:{hash:''},localStorage:{getItem(){}},URLSearchParams,TextEncoder,TextDecoder,window:{addEventListener(){}}});
const code=['assets','model','import','app','actions','team','leaves','quick'].map(f=>fs.readFileSync('public/'+f+'.js','utf8')).join('\n');
vm.runInContext(code+';('+verify.toString()+')()',ctx);
function verify(){
 db=Model.demo();Access.can=g=>g==='С-51';db.events=[];db.slots={};
 db.people[0].name='Петрів А.В.';db.people[30].name='Інший Б.Б.';
 const now={date:'2026-12-16',time:'14:05'},parse=x=>FastMark.parse(x,now);
 const mark=parse('Петрів у В до 24,12,2026');
 assert.equal(mark.b,'2026-12-24T23:59');FastMark.apply(mark);
 assert.equal(Model.at(db,0,now.date,'14:04'),undefined);assert.equal(Model.at(db,0,now.date,'14:05').status,'В');
 assert.equal(Model.at(db,0,'2026-12-24','23:59').status,'В');assert.equal(Model.at(db,0,'2026-12-25','00:00'),undefined);
 assert.throws(()=>parse('Петрів у Ш до 25.12.2026'));
 assert.throws(()=>parse('Інший у Ш до 25.12.2026'));
 assert.throws(()=>parse('Петрів у В до 31.02.2027'));
 FastMark.apply(parse('Петрів в наявності'));assert.equal(db.events.length,0);
 assert.equal(parse('сол. Петрів убув у відпустку до 24.12.2026').status,'В');
 assert.equal(parse('Петрів Зв до 07:30').b,'2026-12-17T07:30');
 for(let s of Model.categories){
 const x=parse('Петрів '+s+(s==='В/н'?' до 20.12.2026':''));
 assert.equal(x.status,s);
 if(Model.duties.includes(s)){FastMark.apply(x);assert.equal(Model.roster(db,now.date,'18:00')[0].status,s);db.slots={}}
 }
 db.people[1].name='Петрів Я.К.';assert.throws(()=>parse('Петрів В'));assert.equal(parse('Петрів А.В. С-51 В').p.id,0);
 console.log('OK all statuses, duplicates, role, exact times, conflicts, quick returns');
}
