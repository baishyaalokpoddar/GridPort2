function csvRead(text){
 const rows=[];let row=[],v='',quoted=false;
 const s=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/\n$/,'');
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){
   if(c==='"'&&s[i+1]==='"'){v+='"';i++}
   else if(c==='"')quoted=false;
   else v+=c;
  }else if(c==='"'&&!v)quoted=true;
  else if(c===','||c==='\n'){row.push(v);v='';if(c==='\n'){rows.push(row);row=[]}}
  else v+=c;
 }
 if(quoted)throw Error('Incomplete CSV. Check the file and retry.');
 row.push(v);rows.push(row);return rows;
}
function csvWrite(data){
 return '\ufeff'+data.map(row=>row.map(s=>'"'+(/^[\s\u200b]*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"').join(',')).join('\r\n');
}
function rangeFor(rows,scope,page,expected,fields,verified){
 const n=rows.length-1,m=rows[0].length;
 if(scope==='page')return [rows[0],...rows.slice(page*50+1,page*50+51)];
 if(scope==='view'||scope==='table'){
  if(!verified)throw Error('Confirm that you imported the entire '+scope+' or choose All imported records.');
  if(expected!==''&&Number(expected)!==n)throw Error('Expected '+expected+' records but found '+n+'. Check the imported rows.');
  if(fields!==''&&Number(fields)!==m)throw Error('Expected '+fields+' columns but found '+m+'. Check your selection.');
 }
 return rows;
}
