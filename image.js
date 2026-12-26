async function pictures(rows){
 const files={},canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const font=h=>(h?'bold ':'')+'16px "Segoe UI", sans-serif';
 const W=260,N=7;
 function layout(row,h){
  ctx.font=font(h);
  return row.map(t=>{
   const lines=[];
   for(const part of t.split('\n')){
    let line='';
    for(const c of part){
     if(ctx.measureText(line+c).width>W-26){lines.push(line);line=''}
     line+=c;
    }
    lines.push(line);
   }
   return lines;
  });
 }
 const high=r=>Math.max(...r.map(c=>c.length))*23+22;
 for(let col=0;col<rows[0].length;col+=N){
  const hd=layout(rows[0].slice(col,col+N),true),hh=high(hd);
  if(hh>1200)throw Error('Shorten very long headers for JPG export.');
  let chunk=[],height=hh,page=0;
  async function flush(){
   canvas.width=hd.length*W+70;canvas.height=height+44;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   let y=0;
   for(const [i,r] of [[0,hd],...chunk]){
    const h=high(r);ctx.fillStyle=!i?'#15355c':i%2?'#f0f6fc':'white';ctx.fillRect(0,y,canvas.width,h);
    ctx.fillStyle=i?'#162e48':'#fff';ctx.font=font(!i);
    ctx.fillText(i||'#',8,y+29,55);
    r.forEach((cell,j)=>{
     ctx.strokeStyle='#b6c8db';ctx.strokeRect(70+j*W,y,W,h);
     cell.forEach((line,k)=>ctx.fillText(line,82+j*W,y+29+23*k));
    });y+=h;
   }
   ctx.fillStyle='#355375';ctx.font=font(false);ctx.fillText('GridPort   /   Columns '+column(col)+'–'+column(col+hd.length-1)+'   /   Page '+(++page),12,y+28);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
   if(!blob)throw Error('Image rendering failed. Try a smaller table.');
   files['columns-'+column(col)+'-page-'+String(page).padStart(3,'0')+'.jpg']=new Uint8Array(await blob.arrayBuffer());
   chunk=[];height=hh;
  }
  for(let i=1;i<rows.length;i++){
   const cells=layout(rows[i].slice(col,col+N),false);
   const limit=Math.floor((3600-hh-22)/23);
   for(let a=0;a<Math.max(...cells.map(c=>c.length));a+=limit){
    const part=cells.map(c=>c.slice(a,a+limit));
    if(height+high(part)>3600)await flush();
    chunk.push([i,part]);height+=high(part);
   }
  }
  if(chunk.length||rows.length===1)await flush();
 }
 return Object.keys(files).length===1?[new Blob(Object.values(files),{type:'image/jpeg'}),'.jpg']:[zip(files),'-images.zip'];
}
