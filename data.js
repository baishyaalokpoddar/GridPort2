'use strict';
function parse(text){
 const rows=[];let row=[],v='',s=text.replace(/\r\n?/g,'\n').replace(/\n$/,''),quoted=false;
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){
   if(c==='"'&&s[i+1]==='"'){v+='"';i++}
   else if(c==='"'&&(i===s.length-1||/[\t\n]/.test(s[i+1])))quoted=false;
   else v+=c;
  }else if(c==='"'&&!v&&/^"(?:[^"]|"")*"(?=[\t\n]|$)/.test(s.slice(i)))quoted=true;
  else if(c==='\t'||c==='\n'){row.push(v);v='';if(c==='\n'){rows.push(row);row=[]}}
  else v+=c;
 }
 row.push(v);rows.push(row);return rows;
}
function asTSV(rows){
 return rows.map(row=>row.map(v=>{
  if(/^[\s\u200b]*[=+@-]/.test(v))v="'"+v;
  return /["\n\t\r]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
 }).join('\t')).join('\n');
}
const utf=new TextEncoder();
function zip(files,type='application/zip'){
 const out=[],dir=[];let pos=0,size=0;
 const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n});
 function pack(...nums){return new Uint8Array(nums.flatMap(x=>Array.isArray(x)?[x[0],x[0]>>>8,x[0]>>>16,x[0]>>>24]:[x,x>>>8]))}
 for(const [name,content] of Object.entries(files)){
  const bytes=typeof content==='string'?utf.encode(content):content,fn=utf.encode(name);
  let crc=-1;for(const b of bytes)crc=table[(crc^b)&255]^(crc>>>8);
  const base=[20,0,0,0,33,[~crc],[bytes.length],[bytes.length],fn.length,0];
  const h=pack([0x04034b50],...base),d=pack([0x02014b50],20,...base,0,0,0,[0],[pos]);
  out.push(h,fn,bytes);dir.push(d,fn);pos+=h.length+fn.length+bytes.length;size+=d.length+fn.length;
  if(pos>3000000000||dir.length>131070)throw Error('Export smaller groups of records.');
 }
 return new Blob([...out,...dir,pack([0x06054b50],0,0,dir.length/2,dir.length/2,[size],[pos],0)],{type});
}
function column(n){let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function xlsx(rows){
 const ns='http://schemas.openxmlformats.org/',main=ns+'spreadsheetml/2006/main',rels=ns+'officeDocument/2006/relationships';
 const xml=s=>s.replace(/_x[0-9a-f]{4}_/gi,m=>'_x005F_'+m.slice(1)).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 if(rows.length>1048576||rows[0].length>16384)throw Error('This table exceeds the Excel sheet size.');
 const widths=rows[0].map((_,j)=>Math.min(55,Math.max(16,...rows.slice(0,300).map(r=>r[j].length+3))));
 const end=column(widths.length-1)+rows.length;
 const body=rows.map((r,i)=>'<row r="'+(i+1)+'"'+(!i?' ht="28" customHeight="1"':'')+'>'+r.map((t,j)=>{
 if(t.length>32767)throw Error('Cell '+column(j)+(i+1)+' exceeds the Excel text limit. Shorten it before exporting.');
 return '<c r="'+column(j)+(i+1)+'" t="inlineStr" s="'+(i?0:1)+'"><is><t xml:space="preserve">'+xml(t)+'</t></is></c>';
 }).join('')+'</row>').join('');
 const links=arr=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+arr.map(([kind,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rels+'/'+kind+'" Target="'+path+'"/>').join('')+'</Relationships>';
 return zip({
 '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+[['workbook','sheet.main'],['worksheets/sheet1','worksheet'],['styles','styles']].map(([f,k])=>'<Override PartName="/xl/'+f+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+k+'+xml"/>').join('')+'</Types>',
 '_rels/.rels':links([['officeDocument','xl/workbook.xml']]),
 'xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+rels+'"><sheets><sheet name="Export" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':links([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]),
 'xl/styles.xml':'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF15355C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2">'+[0,1].map(i=>'<xf xfId="0" fontId="'+i+'" fillId="'+i*2+'" borderId="0" numFmtId="49" applyAlignment="1" applyFill="1" applyFont="1"><alignment vertical="top" wrapText="1"/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+main+'"><dimension ref="A1:'+end+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+end+'"/></worksheet>'
 },'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
