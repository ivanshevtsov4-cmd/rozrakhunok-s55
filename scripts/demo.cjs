// Synthetic records for an empty demonstration installation only.
const fs=require('node:fs'),vm=require('node:vm');
const model=vm.runInNewContext(fs.readFileSync(__dirname+'/../public/model.js','utf8')+'\nModel',{structuredClone,Intl,Date});
const db=model.demo(),{date,time}=model.clock();
db.date=date;db.time=time;db.demo=false;db.slots={};db.events=[];db.days={};
for(const [i,p] of db.people.entries()){
 p.name=i===48?'Петрів А.В.':'Приклад'+String(i+1).padStart(3,'0')+' А.А.';
 p.role=[0,25,48,77,99].includes(i)?'КГ':'Курсант';
 p.rank=model.rank(p.role);
 p.female=i%5===2&&i<115;
}
for(let i=-1;i<=7;i++){
 const d=model.next(date,i);
 db.slots[d]=[0,1,2].map(j=>db.people[3*(i+1)+j].name);
 db.days[d]={mode:'count',assign:{},places:[]};
}
process.stdout.write(JSON.stringify(model.normalize(db)));
