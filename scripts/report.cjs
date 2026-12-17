const fs=require('fs'), vm=require('vm');
const code=fs.readFileSync(__dirname+'/../public/model.js','utf8');
const model=vm.runInNewContext(code+'\nModel',{structuredClone,Intl,Date});
const db=model.normalize(JSON.parse(fs.readFileSync(0,'utf8')));
model.loadPlan(db,db.plan);
const {date,time}=model.clock(),snap=model.calc(db,date,time);
process.stdout.write(JSON.stringify({course:model.report(snap,date,time),pairs:model.lessonReport(db,date,undefined,time),shelter:snap.ok&&snap.sum?model.shelterReport(snap):''}));
