import {createMockAdapter,createLookupSession,formatQty,normalizeCode} from './core.mjs';
import {MOCK_RECORDS} from './mock-data.mjs';
const $ = id => document.getElementById(id);
const adapter = createMockAdapter(MOCK_RECORDS);
const statusLabels = {
  idle:['รอค้นหา','neutral'], loading:['กำลังค้นหา','neutral'], found:['พบข้อมูล mock','good'],
  invalid:['รหัสไม่ถูกต้อง','bad'], 'not-found':['ไม่พบสินค้า','bad'], duplicate:['พบรหัสซ้ำ','bad'],
  mismatch:['รหัสผลลัพธ์ไม่ตรง','bad'], error:['ค้นหาไม่สำเร็จ','bad']
};
const emptyMessages = {
  idle:['ค้นหารหัสสินค้าเพื่อเริ่มต้น','ข้อมูลเดิมจะถูกล้างเมื่อเปลี่ยน Item Number'],
  loading:['กำลังค้นหาข้อมูล','รอผลจาก Mock Adapter'],
  invalid:['รหัสไม่ถูกต้อง','กรอกรหัส 6–12 ตัวอักษรหรือตัวเลข'],
  'not-found':['ไม่พบ Item Number นี้','ระบบไม่ใช้ข้อมูลของสินค้าก่อนหน้ามาทดแทน'],
  duplicate:['พบ Item Number ซ้ำ','ระงับการใช้งานจนกว่าจะตรวจสอบข้อมูลต้นทาง'],
  mismatch:['รหัสที่ตอบกลับไม่ตรงกับคำขอ','ระงับการใช้ข้อมูลรายการนี้'],
  error:['ค้นหาไม่สำเร็จ','ลองค้นหาใหม่โดยไม่ใช้ข้อมูลเก่า']
};
let lastRecord = null, lastLevel = null;
const setText = (id, value) => {
  const el=$(id), missing=value==null||value==='';
  el.textContent=missing?'—':String(value);
  if (el.hasAttribute('data-field')) el.classList.toggle('missing',missing);
};
const pill = (id,text,kind) => {$(id).textContent=text;$(id).className='pill '+kind;};
const session = createLookupSession(adapter,render);
function render(state) {
  const [label,kind]=statusLabels[state.status]||statusLabels.error;
  pill('lookup-status',label,kind);
  $('lookup').disabled=state.status==='loading';
  setText('requests',state.requests);
  setText('latency',state.elapsedMs==null?'—':(state.elapsedMs<0.1?'<0.1':state.elapsedMs.toFixed(1))+' ms');
  document.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.level)===state.level)));
  document.querySelectorAll('.sample').forEach(b=>b.classList.toggle('selected',normalizeCode(state.input)===b.dataset.item));
  const hasRecord=state.status==='found'&&!!state.mapped;
  $('result').hidden=!hasRecord;
  $('empty-state').hidden=hasRecord;
  $('copy-feedback').textContent='';
  if(!hasRecord){
    lastRecord=null; lastLevel=null; $('gw').value=''; $('lot').value='';
    const [heading,body]=emptyMessages[state.status]||emptyMessages.error;
    $('empty-state').querySelector('h3').textContent=heading;
    $('empty-state').querySelector('p').textContent=body;
    return;
  }
  const {fields:f,issues,ready}=state.mapped;
  if(lastRecord!==f.recordId||lastLevel!==f.level){
    $('gw').value=f.grossWeightKg==null?'':String(f.grossWeightKg);
    $('lot').value='';
    lastRecord=f.recordId;lastLevel=f.level;
  }
  setText('result-item',f.item);
  setText('result-ref',f.recordId+' · Synthetic record');
  pill('approved',f.status||'ไม่มีสถานะ',f.status.toLowerCase()==='approved'?'good':'bad');
  pill('active',f.active?'Active':'Inactive',f.active?'good':'bad');
  for(const [id,v] of Object.entries({'title':f.title,'thai-name':f.thaiName,'english-name':f.englishName,'ean':f.ean13,'gtin':f.gtin14,'qty':f.qty==null?'':formatQty(f.qty),'location':f.location,'gtin-label':'GTIN-14 LV'+f.level,'preview-level':'GTIN LV'+f.level,'preview-title':f.title,'preview-en':f.englishName,'preview-th':f.thaiName,'preview-code':f.gtin14,'preview-qty-location':(f.qty==null?'—':formatQty(f.qty))+' / '+(f.location||'—')}))setText(id,v);
  $('issues').replaceChildren();
  for(const issue of issues){
    const el=document.createElement('div');el.className='issue '+(issue.severity==='error'?'error':'');
    el.textContent=(issue.severity==='error'?'✕ ':'⚠ ')+issue.label;$('issues').append(el);
  }
  $('validation').textContent=ready?'✓ ข้อมูลจำลองผ่านการตรวจสอบ':'✕ ระงับ: ต้องแก้ไขข้อมูลต้นทาง';
  $('validation').className='validation '+(ready?'':'blocked');
  $('copy').disabled=!ready;
}
$('item-code').addEventListener('input',e=>session.setCode(e.target.value));
$('lookup-form').addEventListener('submit',async e=>{e.preventDefault();session.setCode($('item-code').value);await session.lookup();$('item-code').value=session.state.input;});
document.querySelectorAll('.sample').forEach(b=>b.addEventListener('click',async()=>{
  $('item-code').value=b.dataset.item;session.setCode(b.dataset.item);await session.lookup();
}));
document.querySelectorAll('[data-level]').forEach(b=>b.addEventListener('click',()=>session.setLevel(Number(b.dataset.level))));
$('copy').addEventListener('click',async()=>{
  if(!session.state.mapped?.ready)return;
  const raw=$('gw').value.trim(), gross=raw===''?null:Number(raw);
  if(raw!==''&&(!/^\d+(?:\.\d+)?$/.test(raw)||!Number.isFinite(gross)||gross<=0)){
    $('copy-feedback').textContent='กรอก Gross Weight เป็นตัวเลขมากกว่า 0 หรือเว้นว่าง';return;
  }
  const payload={...session.state.mapped.fields,grossWeightKg:gross,lot:$('lot').value.trim(),source:'synthetic-mock-only',productionReady:false};
  try{await navigator.clipboard.writeText(JSON.stringify(payload,null,2));$('copy-feedback').textContent='คัดลอก JSON จำลองแล้ว (ไม่ใช่ไฟล์สำหรับผลิต)';}
  catch{$('copy-feedback').textContent='เบราว์เซอร์ไม่อนุญาตให้เข้าถึง Clipboard';}
});
session.setCode($('item-code').value);
// Initialize on first open; Batch mode does not perform a hidden single lookup.
$('mode-single').addEventListener('click',()=>{if(session.state.status==='idle')session.lookup();},{once:true});
