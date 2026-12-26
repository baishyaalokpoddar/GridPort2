async function scan(){
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const visible=e=>e.getClientRects().length&&e.getBoundingClientRect().width>0&&!e.closest('[hidden],[aria-hidden=true]')&&getComputedStyle(e).visibility!=='hidden';
 const selectors=['[role="columnheader"]','.columnHeaderName,.fieldHeaderName,.fieldNameLabel,[data-testid="field-name"],[data-testid="column-header-name"]','.columnHeader,.fieldHeader,[data-testid="column-header"],[data-testid="field-header"]','[class*="columnHeader"] [title],[class*="fieldHeader"] [title]','thead th'];
 function read(){
  let best=[];
  for(const sel of selectors){
   const names=[];
   for(const e of document.querySelectorAll(sel)){
    if(!visible(e))continue;
    const node=e.querySelector('.columnHeaderName,.fieldHeaderName,.fieldName,[data-testid="field-name"],[data-testid="column-header-name"]')||e;
    const title=node.getAttribute('title')||'';
    const text=(node.innerText||'').trim().split('\n')[0];
    const v=(text.includes('…')&&title?title:text||title||node.getAttribute('aria-label')||'').trim();
    if(!v||v.length>300||/^(select all( records)?|add (a )?field|row number|expand record)$/i.test(v))continue;
    const box=e.getBoundingClientRect();names.push({v,x:box.left,y:Math.round(box.top),node:e});
   }
   for(const y of new Set(names.map(n=>n.y))){
    const line=names.filter(n=>Math.abs(n.y-y)<12).sort((a,b)=>a.x-b.x);
    const unique=[...new Map(line.map(n=>[n.v,n])).values()];
    if(unique.length>best.length)best=unique;
   }
  }
  return best;
 }
 const first=read();
 const panes=[...document.querySelectorAll('[role=grid],.gridView,.gridBody,.scrollContainer,[class*=horizontalScroll],[class*=HorizontalScroll],[class*=gridScroll],[class*=scrollable],[class*=ScrollContainer],div')].filter(e=>e.clientWidth>150&&e.scrollWidth>e.clientWidth+25&&/auto|scroll/.test(getComputedStyle(e).overflowX)&&visible(e));
 const scroll=panes.sort((a,b)=>score(b)-score(a))[0];
 function score(e){return (first.some(n=>e.contains(n.node))?100000:0)+(e.closest('[role=grid],.gridView,[class*=gridView]')?50000:0)+Math.min(e.scrollWidth-e.clientWidth,45000)}
 let names=new Set(),partial=false;
 const collect=()=>read().forEach(h=>names.add(h.v));
 if(scroll&&first.length){
  const original=scroll.scrollLeft;
  try{
   for(let i=0;i<100;i++){
    const end=scroll.scrollWidth-scroll.clientWidth;
    const pos=Math.min(end,i*Math.max(60,Math.floor(scroll.clientWidth*.48)));
    scroll.scrollLeft=pos;await pause(125);collect();
    if(pos>=end)break;
    if(i===99)partial=true;
   }
  }finally{scroll.scrollLeft=original}
 }
 if(!names.size)first.forEach(h=>names.add(h.v));
 return {names:[...names],partial,title:document.title,source:location.origin+location.pathname};
}
chrome.action.onClicked.addListener(async tab=>{
 const key=crypto.randomUUID();
 let data={names:[]};
 if(/^https:\/\/([\w-]+\.)*airtable\.com\//i.test(tab.url||'')){
  await chrome.action.setBadgeText({tabId:tab.id,text:'…'});
  try{
   const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:scan});
   data={...result,tab:tab.id};
  }catch{data.error=true}
  finally{await chrome.action.setBadgeText({tabId:tab.id,text:''}).catch(()=>{})}
 }
 await chrome.storage.session.set({[key]:data});
 await chrome.tabs.create({url:chrome.runtime.getURL('editor.html#'+key)});
});
