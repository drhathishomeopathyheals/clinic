// 03-API.JS

async function shRead(tab){
  try{const r=await fetch(`${CFG.SCRIPT_URL}?action=read&tab=${encodeURIComponent(tab)}`);const d=await r.json();return d.values||[]}catch(e){return[]}
}

async function shAppend(tab,row){
  try{const r=await fetch(`${CFG.SCRIPT_URL}?action=append&tab=${encodeURIComponent(tab)}&row=${encodeURIComponent(JSON.stringify(row))}`);return await r.json()}catch(e){return null}
}

async function shPutRow(tab,rowIdx,cellMap){
  // Write multiple cells in one or several puts
  const promises=Object.entries(cellMap).map(([col,val])=>shPut(tab,col+rowIdx,val));
  await Promise.all(promises);
}

async function shPut(tab,cell,val){
  try{const r=await fetch(`${CFG.SCRIPT_URL}?action=put&tab=${encodeURIComponent(tab)}&cell=${encodeURIComponent(cell)}&val=${encodeURIComponent(val)}`);return await r.json()}catch(e){return null}
}
async function shUpsert(tab, keyCol, keyVal, row){
  // Upsert: find row where column keyCol === keyVal, update it; else append
  try{
    const r=await fetch(`${CFG.SCRIPT_URL}?action=upsert&tab=${encodeURIComponent(tab)}&keyCol=${encodeURIComponent(keyCol)}&keyVal=${encodeURIComponent(keyVal)}&row=${encodeURIComponent(JSON.stringify(row))}`);
    return await r.json();
  }catch(e){return null;}
}
