'use strict';
const LeaveTable=(()=>{
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v)), round=Math.round;
 function grid(p,w,h){
  if(w<420||h<150)return;
  const pixel=(x,y)=>p[limit(round(y),0,h-1)*w+limit(round(x),0,w-1)];
  // Trace ruling lines from the group column, then fit a separate slope to each row.
  const stripes=[];
  for(let y=0;y<h;y++){
   let n=0,k=0;
   for(let x=round(.497*w);x<.586*w;x+=2){n+=pixel(x,y)<118;k++}
   if(n/k<.59)continue;
   const last=stripes.at(-1);
   if(last&&y-last.b<=Math.max(1,w/850))last.b=y;else stripes.push({a:y,b:y})
  }
  if(stripes.length<6)return;
  let mids=stripes.map(s=>(s.a+s.b)/2),ds=mids.slice(1).map((v,i)=>v-mids[i]).filter(x=>x>w*.009&&x<w*.045).sort((a,b)=>a-b);
  let step=ds[ds.length>>1];if(!step)return;
  const lines=[];
  for(const y of mids){
   let best=0,slope=0;
   for(let i=-32;i<=32;i++){
    const s=i*.0025;let sum=0;
    for(let x=round(.12*w);x<.97*w;x+=Math.max(2,round(w/250))){
     const t=y+(x-w*.541)*s;
     sum+=Math.max(0,150-pixel(x,t));
    }
    if(sum>best){slope=s;best=sum}
   }
   if(best/(w*.85/Math.max(2,round(w/250)))>37)lines.push({y,slope});
  }
  let rows=[];
  for(let i=1;i<lines.length;i++){
   let a=lines[i-1],b=lines[i],d=b.y-a.y;
   if(d<step*.76||d>step*1.28)continue;
   rows.push({a,b})
  }
  if(rows.length<5)return;
  function edge(frac,at){
   let best=0,x0=w*frac,s=0;
   for(let k=-24;k<=24;k++){
    let m=k*.0025;
    for(let x=round((frac-.055)*w);x<(frac+.055)*w;x++){
     let n=0;
     for(let j=0;j<25;j++){
      let r=rows[Math.floor(j*rows.length/25)],y=(r.a.y+r.b.y)/2;
      n+=Math.max(0,145-pixel(x+m*(y-h/2),y));
     }
     if(n>best){best=n;x0=x;s=m}
    }
   }
   return best>1130?y=>x0+s*(y-h/2):null
  }
  const left=edge(.20),right=edge(.46),last=edge(.64);if(!left||!right||!last)return;
  function sample(r,x,v){
   const y=(line)=>line.y+(x-w*.541)*line.slope;
   return pixel(x,y(r.a)*(1-v)+y(r.b)*v)
  }
  function box(i,col){
   const r=rows[i],y=(r.a.y+r.b.y)/2,l=left(y),m=right(y),n=last(y);
   const [a,b]=col===0?[l+step*.29,m-step*.18]:col===1?[m+step*.4,n-step*.4]:[n+step*.25,w-2];
   return (u,v)=>sample(r,a+u*(b-a),v)
  }
  function stretch(i,col,width,height,contrast=true){
    const read=box(i,col),out=new Uint8Array(width*height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     let val=read(x/width,.095+.81*y/height);
     out[y*width+x]=contrast?limit((val-73)*3.4,0,255):val
    }
    return out
  }
  function sheet(col,variant=0){
   const width=col===0?944:442,pitch=94,height=pitch*rows.length,out=new Uint8Array(width*height).fill(255);
   for(let i=0;i<rows.length;i++){
    const read=box(i,col);
    for(let y=0;y<56;y++)for(let x=0;x<width-48;x++){
      const u=x/(width-48),v=.115+.78*y/56;
      let val=read(u,v);
      if(!variant)val=(val*2+read(u-.001,v)+read(u+.001,v)+read(u,v-.014)+read(u,v+.014))/6;
      out[(i*pitch+y+17)*width+x+24]=limit((val-(variant?55:74))*(variant?2.6:3.4),0,255)
    }
   }
   return {width,height,out,pitch}
  }
  return {rows,step,sheet,stretch,box,left,right,last}
 }

 function norm(s){return s.toUpperCase().replace(/[IЇ1]/g,'І').replace(/0/g,'О').replace(/[^А-ЯІЇЄҐ]/gu,'')}
 function distance(a,b){
   let last=Array.from({length:b.length+1},(_,i)=>i);
   for(let i=1;i<=a.length;i++){
    let row=[i];for(let j=1;j<=b.length;j++)row.push(Math.min(row[j-1]+1,last[j]+1,last[j-1]+(a[i-1]!==b[j-1]?1:0)));
    last=row
   }
   return last[b.length]
 }
 function match(text,people){
  let a=norm(text);
  let rank=people.map(p=>{
   let b=norm(p.name),surname=norm(p.name.split(' ')[0]);
   let score=Math.min(distance(a,b)/Math.max(a.length,b.length),distance(a,surname)/Math.max(a.length,surname.length)+.085);
   return {id:p.id,score}
  }).sort((a,b)=>a.score-b.score);
  return {id:rank[0].id,score:rank[0].score,gap:rank[1].score-rank[0].score}
 }

 // The form uses raised minutes. Match the small printed time glyphs independently of dates.
 function digits(g,i){
   const p=g.stretch(i,2,420,16,false),ink=Array.from({length:420},(_,x)=>{
    let k=0;for(let y=2;y<14;y++)if(p[420*y+x]<116)k++;
    return k>=5
   });
   const start=ink.indexOf(true),span=ink.lastIndexOf(true)-start;
   if(span<137||span>372||(span>195&&span<295))return [];
   let k=span>295?span/342:span/163;
   return (span>295?[0,94.5,180,271.5]:[0,94]).map(offset=>{
    const vals=[];
    for(let y=0;y<8;y++)for(let x=0;x<15;x++){
     let t=0;
     for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
      let v=p[(y*2+dy)*420+Math.round(start+(offset+x*2+dx-1)*k)];
      t+=Math.min(1,Math.max(0,(162-v)/123))
     }
     vals.push(t/4)
    }
    return vals
   })
 }

 const glyphs={"15:15":"110001104526500350027513514600470067303413400470047711101100470002720000000471123610000000361143200000000010010000000000","18:00":"121012124475520351045533574510371166732333300371168720001000371167720000000371164620000000340132300000000111111111111111","07:30":"012111222355442253334564255352552631273233330642730261000000542720450000000433501520000000122101300000000111111111112222","18:30":"011001111464451054016451376451056027661354430056017951100100056017771000000056027472000000044013330000000001000000000000"};
 function classify(g,i){
  let samples=digits(g,i);
  let opts=samples.length===4?[['15:15','18:00','18:00','07:30']]:[['15:15','18:30'],['18:00','07:30']];
  let ranked=opts.map(times=>{
   const loss=samples.map((s,j)=>s.reduce((v,t,k)=>v+(t-Number(glyphs[times[j]][k])/9)**2,0)/s.length);
   return {times,loss:loss.reduce((x,y)=>x+y,0)/samples.length,max:Math.max(...loss)}
  }).sort((a,b)=>a.loss-b.loss);
  return {...ranked[0],gap:(ranked[1]?.loss??1)-ranked[0].loss}
 }
 function header(g,p,w,h){
  const width=Math.round(w*1.7),height=Math.max(1,Math.round((g.rows[0].a.y-g.step*2.64)*1.7)),out=new Uint8Array(width*height).fill(255);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[y*width+x]=Math.min(255,Math.max(0,((p[Math.floor(y/1.7)*w+Math.floor(x/1.7)]??255)-80)*3));
  return {width,height,out}
 }

 function canvasOf({width,height,out}){
  const el=document.createElement('canvas');el.width=width;el.height=height;
  const ctx=el.getContext('2d'),data=ctx.createImageData(width,height);
  for(let i=0;i<out.length;i++){
   data.data[4*i]=data.data[4*i+1]=data.data[4*i+2]=out[i];data.data[4*i+3]=255
  }
  ctx.putImageData(data,0,0);return el
 }
 function fromBlocks(g,sheet,data,people){
   const lines=Array.from(g.rows,()=>'');
   for(const block of data.blocks||[])for(const p of block.paragraphs)for(const line of p.lines){
    const j=Math.floor((line.bbox.y0+line.bbox.y1)/2/sheet.pitch);
    if(j>=0&&j<lines.length)lines[j]+=' '+line.text.trim()
   }
   return lines.map((text,i)=>{
    const m=match(text,people),t=classify(g,i);
    const id=m.score<=.425&&m.gap>.076?m.id:'';
    const times=t.loss<.061&&t.max<.12&&t.gap>.012?t.times:[];
    return {id,times,line:i+1,text:text.trim(),uncertain:m.score>.29||m.gap<.11}
   })
 }
 async function read(file,worker,people,progress){
   const img=await createImageBitmap(file);
   const w=Math.min(2100,img.width),h=Math.round(img.height*w/img.width);
   if(h*w>6500000||w<420){img.close();return}
   const src=document.createElement('canvas');src.width=w;src.height=h;
   const c=src.getContext('2d',{willReadFrequently:true});c.fillStyle='#fff';c.fillRect(0,0,w,h);
   c.drawImage(img,0,0,w,h);img.close();
   const px=c.getImageData(0,0,w,h).data,p=new Uint8Array(w*h);
   for(let i=0;i<p.length;i++)p[i]=Math.round(.299*px[4*i]+.587*px[4*i+1]+.114*px[4*i+2]);
   const g=grid(p,w,h);if(!g||g.rows.length>125)return;
   progress('Читаю дату списку…');
   let day='';
   const top=header(g,p,w,h);
   if(top.height>18){
    const head=(await worker.recognize(canvasOf(top))).data.text;
    const m=head.match(/\b([0-3]?\d)[./]([01]?\d)[./](20\d\d)\b/);
    if(m)day=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')
   }
   progress('Зіставляю прізвища з О/С…');
   const sheet=g.sheet(0);
   const result=await worker.recognize(canvasOf(sheet),{},{blocks:true,text:true});
   const rows=fromBlocks(g,sheet,result.data,people);
   progress('Повторно звіряю написання прізвищ…');
   const retry=g.sheet(0,1),again=await worker.recognize(canvasOf(retry),{},{blocks:true,text:true});
   const second=fromBlocks(g,retry,again.data,people);
   for(const [i,row] of rows.entries()){
     const candidate=second[i];
     row.uncertain=row.id===''||row.id!==candidate?.id||(row.uncertain&&candidate.uncertain);
     if(row.id!==candidate?.id)row.id='';
   }
   for(let i=0;i<rows.length;i++){
    const r=rows[i],w=630,h=32,parts=[];
    for(let col of [0,2])parts.push(canvasOf({width:w,height:h,out:g.stretch(i,col,w,h,false)}).toDataURL('image/png'));
    r.images=parts
   }
   return {rows,day}
 }
 return {read,grid,header,fromBlocks,classify,match}
})();