// Ato Shop Inventory. Put the Supabase project URL and anon/publishable key below.
// Never put a service_role key in browser code.
const SUPABASE_URL = "https://brmilfcnnskmlyswzibn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_h5IcSqN20WFFROdtGYVOVA_eVhrcqUA";
const $ = id => document.getElementById(id);
let sb = null, inventory = [], originalIds = new Set(), dirty = false, selected = new Set(), copiedRows = [];
const undoStack = [], redoStack = [];
const HISTORY_LIMIT = 100;
function snapshot(){ return JSON.stringify(inventory); }
function recordUndo(){ undoStack.push(snapshot()); if(undoStack.length>HISTORY_LIMIT) undoStack.shift(); redoStack.length=0; updateHistoryButtons(); }
function updateHistoryButtons(){ const u=$('undoBtn'), r=$('redoBtn'); if(u)u.disabled=!undoStack.length; if(r)r.disabled=!redoStack.length; }
function restoreHistory(from,to){ if(!from.length)return; to.push(snapshot()); inventory=JSON.parse(from.pop()); selected.clear(); persist(); render(); updateHistoryButtons(); $('setupStatus').textContent='Unsaved changes restored. Save to Supabase to keep them.'; }
function undo(){restoreHistory(undoStack,redoStack);}
function redo(){restoreHistory(redoStack,undoStack);}
const fields = ['name','brand','code','category','vehicle','color','position','qty','price','notes','title'];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const uniq = a => [...new Set(a.map(x => String(x ?? '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b));
let optionLists = {brand:[], category:[], vehicle:[]};
function blank(){ return {name:'',brand:'',code:'',category:'',vehicle:'',color:'',position:'',qty:0,price:'',notes:'',is_spacer:false,is_title:false,title:''}; }
function spacer(){ return {...blank(),is_spacer:true}; }
function titleRow(){ return {...blank(),is_title:true,title:'New title'}; }
function persist(){ localStorage.setItem('ato_inventory_v3', JSON.stringify(inventory)); dirty=true; stats(); }
function stats(){ $('totalCount').textContent=inventory.filter(p=>!p.is_spacer&&!p.is_title).length; $('totalQty').textContent=inventory.reduce((n,p)=>n+(Number(p.qty)||0),0); $('rowCount').textContent=inventory.length+' rows'+(dirty?' · unsaved changes':''); $('selectedCount').textContent=selected.size; }
function optionSelect(field,value){ const opts=optionLists[field]||[]; return `<select data-field="${field}"><option value="">_</option>${opts.map(x=>`<option value="${esc(x)}" ${x===value?'selected':''}>${esc(x)}</option>`).join('')}<option value="__custom">＋ Add custom…</option>${value&&!opts.includes(value)?`<option selected value="${esc(value)}">${esc(value)}</option>`:''}</select>`; }
function positionCell(p){ const val=esc(p.position); return `<select data-field="position"><option value="">_</option><option value="L" ${p.position==='L'?'selected':''}>L</option><option value="R" ${p.position==='R'?'selected':''}>R</option><option value="__custom">＋ Custom…</option>${p.position&&!['L','R'].includes(p.position)?`<option selected value="${val}">${val}</option>`:''}</select>`; }
function rowActions(kind){
 if(kind==='product') return `<button data-action="add-spacer" title="Add a blank space row below">↓</button><button data-action="duplicate" title="Duplicate product">＋</button><button data-action="delete" title="Delete product">×</button>`;
 if(kind==='spacer') return `<button data-action="add-spacer" title="Add another space row below">↓</button><button data-action="duplicate-spacer" title="Duplicate space row">＋</button><button data-action="delete" title="Delete space row">×</button><button data-action="add-title" title="Add a coloured title row">Title</button>${copiedRows.length?'<button class="paste-here" data-action="paste-here">Paste</button>':''}`;
 return `<button data-action="add-spacer" title="Add a blank space row below">↓</button><button data-action="delete" title="Delete title row">×</button>`;
}
function render(){
 const q=$('inventorySearch').value.trim().toLowerCase();
 const rows=inventory.map((p,i)=>({...p,_i:i})).filter(p=>!q||fields.some(k=>String(p[k]??'').toLowerCase().includes(q)));
 $('inventoryBody').innerHTML=rows.map(p=>{
  const check=`<td><input class="row-check" type="checkbox" data-select="${p._i}" ${selected.has(p._i)?'checked':''}></td>`;
  const num=`<td class="rownum"><span class="drag-handle" draggable="true" title="Drag to move this row">⠿</span> ${p._i+1}</td>`;
  if(p.is_spacer) return `<tr class="spacer-row" data-index="${p._i}" data-drop-target="true">${check}${num}<td colspan="10" class="spacer-label">Blank space row</td><td><div class="row-actions">${rowActions('spacer')}</div></td></tr>`;
  if(p.is_title) return `<tr class="title-row" data-index="${p._i}" data-drop-target="true">${check}${num}<td colspan="10"><input class="title-input" data-field="title" value="${esc(p.title)}" placeholder="Enter one title name"></td><td><div class="row-actions">${rowActions('title')}</div></td></tr>`;
  return `<tr data-index="${p._i}" data-drop-target="true">${check}${num}<td><input class="wide" data-field="name" value="${esc(p.name)}" placeholder="Product name"></td><td>${optionSelect('brand',p.brand)}</td><td><input data-field="code" value="${esc(p.code)}"></td><td>${optionSelect('category',p.category)}</td><td>${optionSelect('vehicle',p.vehicle)}</td><td><input data-field="color" value="${esc(p.color)}" placeholder="Color"></td><td>${positionCell(p)}</td><td><div class="qty"><button data-qty="-1">−</button><input data-field="qty" type="number" min="0" step="1" value="${Number(p.qty)||0}"><button data-qty="1">＋</button></div></td><td><input data-field="price" type="number" min="0" step=".01" value="${esc(p.price)}" placeholder="Rs."></td><td><input class="wide" data-field="notes" value="${esc(p.notes)}" placeholder="Notes"></td><td><div class="row-actions">${rowActions('product')}</div></td></tr>`;
 }).join('')||'<tr><td colspan="13">No matching inventory rows.</td></tr>';
 stats(); $('selectVisible').checked=rows.length>0&&rows.every(r=>selected.has(r._i));
}
function shiftSelection(at,delta){ selected=new Set([...selected].map(i=>i>=at?i+delta:i)); }
function insertAt(at,row){ recordUndo(); inventory.splice(at,0,row); shiftSelection(at,1); persist(); render(); }
function mapRecord(r){ return {id:r.id,name:r.product_name||'',brand:r.brand||'',code:r.product_code||'',category:r.category||'',vehicle:r.vehicle_model||'',color:r.color||'',position:r.position||'',qty:Number(r.quantity)||0,price:r.price??'',notes:r.notes||'',is_spacer:!!r.is_spacer,is_title:!!r.is_title,title:r.title_text||''}; }
function updateOptionsFromInventory(){ for(const f of ['brand','category','vehicle']) optionLists[f]=uniq([...(optionLists[f]||[]),...inventory.map(p=>p[f])]); }
async function loadExcelOptions(){
 try{const res=await fetch('./Hewage%20Ato.xlsx');if(!res.ok)return;const wb=XLSX.read(await res.arrayBuffer(),{type:'array'});const ws=wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(ws,{defval:'',raw:false});const keys=rows.length?Object.keys(rows[0]):[];const keyMap={};keys.forEach(k=>keyMap[norm(k)]=k);const get=(r,...names)=>{for(const n of names){const k=keyMap[norm(n)];if(k!==undefined)return r[k];}return '';};optionLists.brand=uniq([...optionLists.brand,...rows.map(r=>get(r,'Brand'))]);optionLists.category=uniq([...optionLists.category,...rows.map(r=>get(r,'Category'))]);optionLists.vehicle=uniq([...optionLists.vehicle,...rows.map(r=>get(r,'Vehicle / model','Vehicle model','Vehicle'))]);}catch(e){console.warn('Could not load Excel dropdown options:',e.message);}
}
async function connect(){
 if(!SUPABASE_URL.startsWith('https://')||!SUPABASE_ANON_KEY||SUPABASE_ANON_KEY.includes('PASTE_YOUR_')){ $('connection').textContent='Supabase settings missing'; $('setupStatus').textContent='Enter your Supabase URL and anon/publishable key at the top of app.js.'; return; }
 try{
  sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  const {data,error}=await sb.from('inventory_products').select('*').order('sort_order',{ascending:true}).order('id',{ascending:true}); if(error) throw error;
  inventory=(data||[]).map(mapRecord); originalIds=new Set(inventory.filter(x=>x.id).map(x=>x.id)); updateOptionsFromInventory(); dirty=false; render(); $('connection').textContent='Supabase connected'; $('setupStatus').textContent=`Connected. ${inventory.length} rows loaded.`;
 }catch(e){ sb=null; $('connection').textContent='Connection failed'; $('setupStatus').textContent='Connection failed: '+e.message; console.error(e); }
}
async function save(){
 if(!sb){ alert('Supabase is not connected. Check URL/key and run supabase.sql.'); return; }
 const makeRecord=(p,i)=>({
  product_name:p.is_spacer||p.is_title?' ':p.name||' ',
  brand:p.brand||null,
  product_code:p.code||null,
  category:p.category||null,
  vehicle_model:p.vehicle||null,
  color:p.color||null,
  position:p.position||null,
  quantity:Math.max(0,Number(p.qty)||0),
  price:p.price===''||p.price==null?null:Number(p.price),
  notes:p.notes||null,
  is_spacer:!!p.is_spacer,
  is_title:!!p.is_title,
  title_text:p.is_title?(p.title||'Title'):null,
  sort_order:i
 });
 const existingRows=[];
 const newRows=[];
 inventory.forEach((p,i)=>{
  const record=makeRecord(p,i);
  if(p.id!==undefined&&p.id!==null&&p.id!==''){
   record.id=p.id;
   existingRows.push(record);
  }else{
   newRows.push(record);
  }
 });
 $('setupStatus').textContent='Saving…';
 // Update existing records only. New records are inserted separately so Supabase
 // can generate their identity IDs instead of receiving a NULL id in a mixed upsert.
 if(existingRows.length){
  const {error}=await sb.from('inventory_products').upsert(existingRows,{onConflict:'id'});
  if(error){ $('setupStatus').textContent='Save error: '+error.message; alert('Save failed: '+error.message); return; }
 }
 if(newRows.length){
  const {error}=await sb.from('inventory_products').insert(newRows);
  if(error){ $('setupStatus').textContent='Save error: '+error.message; alert('Save failed: '+error.message); return; }
 }
 const removed=[...originalIds].filter(id=>!inventory.some(p=>p.id===id));
 if(removed.length){
  const del=await sb.from('inventory_products').delete().in('id',removed);
  if(del.error){ $('setupStatus').textContent='Rows saved, but delete sync failed: '+del.error.message; return; }
 }
 const reload=await sb.from('inventory_products').select('*').order('sort_order',{ascending:true}).order('id',{ascending:true});
 if(reload.error){ $('setupStatus').textContent='Saved, but reload failed: '+reload.error.message; return; }
 inventory=(reload.data||[]).map(mapRecord);
 originalIds=new Set(inventory.filter(x=>x.id!==undefined&&x.id!==null).map(x=>x.id));
 updateOptionsFromInventory();
 dirty=false; selected.clear(); undoStack.length=0; redoStack.length=0; updateHistoryButtons(); render();
 $('setupStatus').textContent='All inventory, space and title rows saved to Supabase.';
 alert('Inventory saved to Supabase.');
}
$('inventoryBody').addEventListener('focusin',e=>{ if(e.target.matches('[data-field]')) recordUndo(); });
$('inventoryBody').addEventListener('change',e=>{
 const tr=e.target.closest('tr'); if(!tr)return; const i=Number(tr.dataset.index);
 if(e.target.dataset.select!==undefined){ if(e.target.checked)selected.add(i);else selected.delete(i); stats(); $('selectVisible').checked=[...$('inventoryBody').querySelectorAll('[data-select]')].every(x=>x.checked); return; }
 const k=e.target.dataset.field; if(!k)return; let v=e.target.value;
 if(v==='__custom'){ v=prompt(`Enter custom ${k==='vehicle'?'vehicle / model':k}:`)||''; if(v&&optionLists[k])optionLists[k]=uniq([...optionLists[k],v]); inventory[i][k]=v; persist(); render(); return; }
 if(k==='qty'||k==='price'){ if(v!==''&&Number(v)<0){alert('Value cannot be negative.');render();return;} inventory[i][k]=v===''?'':Number(v); } else inventory[i][k]=v;
 persist();
});
$('inventoryBody').addEventListener('click',e=>{
 const btn=e.target.closest('[data-action],[data-qty]'); if(!btn)return; const tr=btn.closest('tr'); if(!tr)return; const i=Number(tr.dataset.index);
 if(btn.dataset.qty){recordUndo();inventory[i].qty=Math.max(0,(Number(inventory[i].qty)||0)+Number(btn.dataset.qty));persist();render();return;}
 const action=btn.dataset.action;
 if(action==='add-spacer') insertAt(i+1,spacer());
 if(action==='duplicate'){const c={...inventory[i]};delete c.id;insertAt(i+1,c);}
 if(action==='duplicate-spacer') insertAt(i+1,spacer());
 if(action==='add-title'){recordUndo();inventory[i]=titleRow();persist();render();}
 if(action==='paste-here'){
  if(!copiedRows.length)return;
  recordUndo();
  const clones=copiedRows.map(p=>({...p,id:undefined})); inventory.splice(i,1,...clones); selected.clear(); persist(); render(); $('selectionHint').textContent=`Pasted ${clones.length} row(s) into this space row.`;
 }
 if(action==='delete'&&confirm('Delete this row?')){recordUndo();inventory.splice(i,1);selected=new Set([...selected].filter(x=>x!==i).map(x=>x>i?x-1:x));persist();render();}
});
$('selectVisible').onchange=e=>{const q=$('inventorySearch').value.trim().toLowerCase();inventory.forEach((p,i)=>{if(!q||fields.some(k=>String(p[k]??'').toLowerCase().includes(q))){if(e.target.checked)selected.add(i);else selected.delete(i);}});render();};
$('copySelected').onclick=()=>{copiedRows=[...selected].sort((a,b)=>a-b).map(i=>({...inventory[i],id:undefined}));$('selectionHint').textContent=copiedRows.length?`${copiedRows.length} row(s) copied. Use Paste on a space row.`:'Select at least one row first.';render();};
$('saveAll').onclick=$('saveAllBottom').onclick=save;
$('addProductBottom').onclick=()=>{
 $('inventorySearch').value='';
 insertAt(inventory.length,blank());
 const lastRow=$('inventoryBody').querySelector('tr:last-child');
 lastRow?.scrollIntoView({behavior:'smooth',block:'nearest'});
 lastRow?.querySelector('[data-field="name"]')?.focus();
 $('selectionHint').textContent='New product row added. Enter the product details, then click Save changes.';
};
$('undoBtn').onclick=undo; $('redoBtn').onclick=redo;
$('inventorySearch').addEventListener('input',render);
$('exportBtn').onclick=()=>{
 const headers=['Product name','Brand','Product code','Category','Vehicle / model','Color','Position','Quantity','Price (Rs.)','Notes'];
 const data=[headers];
 const merges=[];
 inventory.forEach(p=>{
  if(p.is_spacer){data.push(['','','','','','','','','','']);return;}
  if(p.is_title){
   const row=data.length;
   data.push([p.title||'Title','','','','','','','','','']);
   merges.push({s:{r:row,c:0},e:{r:row,c:9}});
   return;
  }
  data.push([p.name,p.brand||'_',p.code,p.category||'_',p.vehicle||'_',p.color,p.position||'_',p.qty,p.price,p.notes]);
 });
 const ws=XLSX.utils.aoa_to_sheet(data);
 if(merges.length) ws['!merges']=merges;
 ws['!cols']=[{wch:28},{wch:20},{wch:18},{wch:20},{wch:24},{wch:16},{wch:12},{wch:12},{wch:14},{wch:30}];
 const wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,ws,'Shop Inventory');
 XLSX.writeFile(wb,'Ato-Shop-Inventory.xlsx');
};
let draggedIndex=null;
$('inventoryBody').addEventListener('dragstart',e=>{if(!e.target.classList.contains('drag-handle')){e.preventDefault();return;}const tr=e.target.closest('tr');draggedIndex=Number(tr.dataset.index);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(draggedIndex));tr.classList.add('dragging');});
$('inventoryBody').addEventListener('dragend',e=>{e.target.closest('tr')?.classList.remove('dragging');draggedIndex=null;document.querySelectorAll('.drop-over').forEach(x=>x.classList.remove('drop-over'));});
$('inventoryBody').addEventListener('dragover',e=>{const tr=e.target.closest('tr[data-drop-target]');if(!tr||draggedIndex===null)return;e.preventDefault();document.querySelectorAll('.drop-over').forEach(x=>x.classList.remove('drop-over'));tr.classList.add('drop-over');e.dataTransfer.dropEffect='move';});
$('inventoryBody').addEventListener('drop',e=>{const tr=e.target.closest('tr[data-drop-target]');if(!tr||draggedIndex===null)return;e.preventDefault();const target=Number(tr.dataset.index);if(target===draggedIndex)return;recordUndo();const [moving]=inventory.splice(draggedIndex,1);inventory.splice(draggedIndex<target?target-1:target,0,moving);selected.clear();persist();render();$('selectionHint').textContent='Row moved. Save to Supabase to keep the new order.';});
updateHistoryButtons();
loadExcelOptions().finally(connect);
