'use strict';
const $=id=>document.getElementById(id),say=s=>$('msg').textContent=s;
let found=[],rows=[],page=0,historyStack=[],htmlHead=false;
const key=location.hash.slice(1);
let presets=[];
function guide(){
 const kind=$('source').value;
 $('guide').textContent=({view:'Select the entire grid in your current view. Copy with Ctrl+C and paste below.',table:'Open an unfiltered grid showing every field you can access. Select all records and columns, copy and paste below.',all:'Select the cells you want in Airtable, copy and paste below.'})[kind]+' If available, use Airtable’s view menu → Download CSV, then open that file here to include field names automatically.';
}
$('source').onchange=guide;guide();
async function init(){
 const data=(await chrome.storage.session.get(key))[key]||{};
 found=data.names||[];
 if(data.tab){$("native").hidden=false;$("native").onclick=()=>nativeDownload(data)}
 presets=(await chrome.storage.local.get('sets')).sets||[];
 if(key)await chrome.storage.session.remove(key);
 $('info').textContent=found.length?found.length+' possible headers scanned. '+(data.partial?'Scan stopped early. ':'')+'Verify the names and order after import.':'No accessible header labels detected. Import a CSV or enter the field names once and save them for reuse.';
}
const ready=init();
$('fileBtn').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const f=$('file').files[0];$('file').value='';if(!f)return;
 try{
  const text=await f.text();if(!text.trim())throw Error('Empty CSV.');
  const data=csvRead(text);
  if(data.some(r=>r.length!==data[0].length))throw Error('CSV rows differ in width. Check the file before importing.');
  $('name').value=f.name.replace(/\.csv$/i,'');
  await ready;importRows(data,true);
 }catch(e){say(e.message)}
};
$('paste').onpaste=e=>{
 $('first').checked=false;const html=e.clipboardData.getData('text/html');
 htmlHead=false;
 if(!html)return;
 const temp=document.createElement('template');temp.innerHTML=html;
 const table=temp.content.querySelector('table');
 if(!table?.rows.length)return;
 const arr=Array.from(table.rows,row=>Array.from(row.cells,c=>{
  c.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));return c.textContent;
 }));
 if(!arr[0].length)return;
 e.preventDefault();
 $('paste').value=arr.map(row=>row.map(v=>/["\n\t\r]/.test(v)?'"'+v.replaceAll('"','""')+'"':v).join('\t')).join('\n');
 htmlHead=Array.from(table.rows[0].cells).every(c=>c.localName==='th');$('first').checked=htmlHead;
};
$('example').onclick=()=>{$('paste').value='Name\tProgramme\tStatus\tNotes\nAvery\tHospitality\tPending\tFollow up on Friday\nMorgan\tCulinary Arts\tConfirmed\tOrientation booked';$('first').checked=true};
function remember(fn){historyStack.push(fn);if(historyStack.length>100)historyStack.shift();$('undo').disabled=false}
function range(){
 const kind=$('scope').value;
 $('verify').hidden=!['view','table'].includes(kind);
 $('confirmScope').textContent=kind==='table'?'I imported the complete unfiltered table with all accessible fields.':'I imported every row and field in the current view.';
 $('range').textContent=(kind==='page'?Math.max(0,Math.min(50,rows.length-1-page*50)):rows.length-1)+' records to export · headers included';
}
$('scope').onchange=()=>{$('verified').checked=false;range()};
function draw(){
 const n=rows[0].length,total=rows.length-1,last=Math.max(0,Math.ceil(total/50)-1);
 page=Math.max(0,Math.min(page,last));
 $('stats').textContent=total+' records · '+n+' columns';
 $('page').textContent='Page '+(page+1)+' of '+(last+1);
 $('prev').disabled=!page;$('next').disabled=page===last;$('undo').disabled=!historyStack.length;
 $('promote').disabled=!total;
 const table=document.createElement('table');
 function line(i){
  const tr=table.insertRow(),cell=()=>tr.appendChild(document.createElement(i?'td':'th')),idx=cell();
  idx.textContent=i||'#';
  if(i){
   const del=document.createElement('button');del.textContent='×';del.title='Remove row '+i;
   del.onclick=()=>{const old=rows.splice(i,1)[0];remember(()=>rows.splice(i,0,old));draw()};idx.append(del);
  }
  rows[i].forEach((v,j)=>{
   const input=document.createElement(i?'textarea':'input');input.value=v;input.setAttribute('aria-label',i?rows[0][j]+' row '+i:'Header '+column(j));
   input.oninput=()=>{rows[i][j]=input.value};
   input.onchange=()=>{const old=v;remember(()=>rows[i][j]=old);v=input.value};
   cell().append(input);
  });
 }
 line(0);for(let i=page*50+1;i<=Math.min(total,page*50+50);i++)line(i);
 range();$('grid').replaceChildren(table);$('grid').scrollTop=0;
}
$('preview').onclick=async()=>{
 if(!$('paste').value.trim())return say('Paste a selection first.');
 await ready;importRows(parse($('paste').value),$('first').checked);
};
function importRows(arr,hasHeaders){
 $('scope').value=$('source').value;$('verified').checked=false;$('expected').value='';$('fields').value='';
 const n=arr.reduce((m,r)=>Math.max(m,r.length),0);
 for(const r of arr)while(r.length<n)r.push('');
 const header=Array.from({length:n},(_,i)=>'Column '+column(i));
 rows=hasHeaders?arr:[header,...arr];
 rows[0]=rows[0].map((v,j)=>v.trim()||header[j]);
 historyStack=[];page=0;$('work').hidden=false;$('start').hidden=true;draw();say('Review the headers before exporting.');
 if(!hasHeaders)editHeaders();
};
$('reset').onclick=()=>{
 if(!confirm('Discard this local preview and start again?'))return;
 rows=[];historyStack=[];$('grid').replaceChildren();$('work').hidden=true;$('start').hidden=false;$('paste').value='';$('first').checked=false;say('');$('paste').focus()
};
$('prev').onclick=()=>{page--;draw()};$('next').onclick=()=>{page++;draw()};
$('undo').onclick=()=>{historyStack.pop()?.();draw();say('Last change undone.')};
$('add').onclick=()=>{rows.push(rows[0].map(()=>''));remember(()=>rows.pop());page=Math.floor((rows.length-2)/50);draw();$('grid').scrollTop=$('grid').scrollHeight};
$('col').onclick=()=>{rows.forEach((r,i)=>r.push(i?'':'Column '+column(r.length)));remember(()=>rows.forEach(r=>r.pop()));draw();$('grid').scrollLeft=$('grid').scrollWidth};
$('promote').onclick=()=>{const old=rows.shift();remember(()=>rows.unshift(old));draw();say('First record moved into the header. Undo to restore it.')};
function editHeaders(){
 const n=rows[0].length,sel=$('detected');sel.replaceChildren(new Option('Current headers','-1'));
 for(let i=0;i<=found.length-n;i++)sel.add(new Option('Start at '+found[i]+' → '+found[i+n-1],i));
 sel.hidden=found.length<n;
 const menu=$('presets');menu.replaceChildren(new Option('Saved header sets',''));
 presets.forEach((p,i)=>{if(p.names.length===n)menu.add(new Option(p.name,i))});
 menu.onchange=()=>{if(menu.value!==''){$('names').value=presets[+menu.value].names.join('\n');$('presetName').value=presets[+menu.value].name}};
 $('presetName').value='';
 $('tip').textContent='Enter '+n+' names, one per line, or paste a tab-separated header row. '+(found.length?'Check detected names against your selected columns.':'You can also edit the headings directly in the grid.');
 sel.value=found.length===n&&rows[0].every((x,i)=>x==='Column '+column(i))?'0':'-1';
 sel.onchange=()=>{$('names').value=(+sel.value<0?rows[0]:found.slice(+sel.value,+sel.value+n)).join('\n');$('check').textContent=''};
 sel.onchange();
 if(sel.value==='-1'&&rows[0].every((x,i)=>x==='Column '+column(i))){
  $('names').value=Array.from({length:n},(_,i)=>found[i]||'').join('\n');
  $('check').textContent=found.length?'Partial match. Check the order and enter missing names.':'Choose a saved set or type the visible names once, one per line.';
 }
 if(!$('dialog').open)$('dialog').showModal()
}
$('head').onclick=editHeaders;$('cancel').onclick=()=>$('dialog').close();
$('apply').onclick=()=>{
 const names=$('names').value.trimEnd().split(/\t|\r?\n/).map(x=>x.trim());
 if(names.length!==rows[0].length||names.some(x=>!x))return $('check').textContent='Provide exactly '+rows[0].length+' non-empty headings.';
 const old=rows[0];remember(()=>rows[0]=old);rows[0]=names;$('dialog').close();draw();say('Headers updated.')
};
function download(blob,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=($('name').value.trim().replace(/[\\/:*?"<>|]/g,'-')||'Export')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
for(const id of ['copy','sheets','excel','jpg','csv'])$(id).onclick=async()=>{
 if(rows[0].some(x=>!x.trim()))return say('Fill in blank headers before exporting.');
 if(rows[0].some((x,i)=>x==='Column '+column(i))&&!confirm('Some headers still use temporary names. Export anyway?'))return;
 try{
  const data=rangeFor(rows,$('scope').value,page,$('expected').value,$('fields').value,$('verified').checked).map(r=>r.slice());
  if(id==='copy'||id==='sheets'){
   await navigator.clipboard.writeText(asTSV(data));
   if(id==='sheets')chrome.tabs.create({url:'https://docs.google.com/spreadsheets/create'});
   say('Copied with headers. Select A1 and paste. Formula-like values have a protective apostrophe.');return;
  }
  if(id==='csv')download(new Blob([csvWrite(data)],{type:'text/csv;charset=utf-8'}),'.csv');
  else if(id==='excel')download(xlsx(data),'.xlsx');
  else{$('jpg').disabled=true;say('Preparing images…');download(...await pictures(data))}
  say('Download requested for '+(data.length-1)+' records with headers.');
 }catch(e){say(e.message)}finally{$('jpg').disabled=false}
};
$('store').onclick=async()=>{
 const name=$('presetName').value.trim(),names=$('names').value.trimEnd().split(/\t|\r?\n/).map(x=>x.trim());
 if(!name||names.length!==rows[0].length||names.some(x=>!x))return $('check').textContent='Enter a set name and all '+rows[0].length+' field names.';
 if(presets.some(x=>x.name===name)&&!confirm('Replace this saved set?'))return;
 const next=[{name,names},...presets.filter(x=>x.name!==name)];
 try{await chrome.storage.local.set({sets:next});presets=next;editHeaders();$('presets').value='0';$('presets').onchange();$('check').textContent='Header set saved locally. Click Apply headers.'}
 catch{$('check').textContent='Could not save the set.'}
};
$('forget').onclick=async()=>{
 const choice=$('presets').value;
 if(choice===''||!confirm('Remove this saved header set?'))return;
 presets.splice(+choice,1);await chrome.storage.local.set({sets:presets});editHeaders();
};
$('append').onclick=()=>{$('batch').value='';$('batchMsg').textContent='';$('repeated').checked=false;$('more').showModal()};
$('dismiss').onclick=()=>$('more').close();
$('join').onclick=()=>{
 if(!$('batch').value.trim())return;
 const more=parse($('batch').value);if($('repeated').checked)more.shift();
 if(!more.length||more.some(r=>r.length!==rows[0].length))return $('batchMsg').textContent='Each new row must have '+rows[0].length+' columns.';
 const old=rows.length;rows=rows.concat(more);remember(()=>rows.splice(old));page=Math.floor((old-1)/50);$('verified').checked=false;$('more').close();draw();say(more.length+' rows added.');
};
async function nativeDownload(data){
 if($('source').value==='table'&&!confirm('Airtable downloads its current view. Have you opened an unfiltered view with all required fields?'))return;
 try{
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:data.tab},args:[data.source],func:async source=>{
  if(location.origin+location.pathname!==source)return 'changed';
  const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],[disabled],[aria-disabled=true],[aria-hidden=true]');
  const visibleDownload=()=>[...document.querySelectorAll('button,[role=menuitem],[role=button],a,[role=option]')].find(e=>visible(e)&&/^download csv$/i.test((e.innerText||e.getAttribute('aria-label')||'').trim()));
  let action=visibleDownload();
  if(!action){
   const menu=[...document.querySelectorAll('button,[role=button]')].filter(e=>visible(e)&&/^(?:open )?(?:current )?view (?:menu|options|actions|dropdown)$/i.test((e.getAttribute('aria-label')||e.title||'').trim()));
   if(menu.length===1){menu[0].click();await new Promise(r=>setTimeout(r,400));action=visibleDownload()}
  }
  if(!action)return 'missing';
  action.click();return 'requested';
 }});
 if(result==='requested')say('Airtable CSV requested. Check Downloads, then use Open Airtable CSV for preview and Excel export.');
 else if(result==='changed')say('The Airtable view changed. Open GridPort again from the new view.');
 else say('No enabled CSV command detected. On Airtable, use the arrow beside the view name → Download CSV if offered. Otherwise copy the grid and paste here.');
 }catch{say('Reopen GridPort from the Airtable tab or paste your copied records here.')}
}
