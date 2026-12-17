'use strict';
async function start(){
 if(!await Access.init())return;
 ({date,time}=Model.clock());
  function tick(){if(!liveTime||document.visibilityState!=='visible'||$('modal').open||document.activeElement?.matches('input,select,textarea'))return;
   const current=Model.clock();if(date===current.date&&time===current.time)return;
   const moved=date!==current.date;({date,time}=current);if(tab!==1||moved)render();else{if($('time'))$('time').value=time;let el=document.querySelector('.matrix'),x=el?.scrollLeft,y=el?.scrollTop;makeGrid();document.querySelector('.matrix')?.scrollTo(x||0,y||0)}
   if(moved)Team.refresh()
  }
  setInterval(tick,2000);document.addEventListener('visibilitychange',tick)

 render();setInterval(()=>Access.refresh(),12000);document.addEventListener('visibilitychange',Access.refresh)
}
start().catch(err=>{$('main').innerHTML=hint(err.message)+btn('reload','RefreshCw','Повторити')});
