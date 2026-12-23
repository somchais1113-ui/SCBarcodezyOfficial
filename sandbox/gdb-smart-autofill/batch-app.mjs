import {createMockAdapter,formatQty} from './core.mjs';
import {createBatchSession,createBatchPayload} from './batch-core.mjs';
import {MOCK_RECORDS} from './mock-data.mjs';

function initBatch(){
  const $=id=>document.getElementById(id);
  const adapter=createMockAdapter(MOCK_RECORDS);
  const session=createBatchSession(adapter,render);
  const node=(tag,cls,value)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(value!=null)el.textContent=String(value);return el;};
  const badge=(value,kind)=>node('span','pill '+kind,value);
  const meta=(label,value)=>{const el=node('div');el.append(node('span','',label),node('b','',value||'—'));return el;};
  function setMode(mode){
    $('single-workbench').hidden=mode!=='single';$('batch-workbench').hidden=mode!=='batch';
    $('mode-single').setAttribute('aria-pressed',String(mode==='single'));$('mode-batch').setAttribute('aria-pressed',String(mode==='batch'));
  }
  $('mode-single').addEventListener('click',()=>setMode('single'));
  $('mode-batch').addEventListener('click',()=>setMode('batch'));
  function render(s){
    const n=s.parsed.codes.length;
    $('batch-input-note').textContent=n+' รหัสไม่ซ้ำ'+(s.parsed.duplicateCount?' · ตัดรหัสซ้ำ '+s.parsed.duplicateCount+' ครั้ง':'')+(s.parsed.overLimit?' · เกิน 50 รหัส':'');
    $('batch-search').disabled=s.status==='loading'||!n||s.parsed.overLimit||!s.levels.length;
    $('batch-requests').textContent=s.requests;
    $('batch-latency').textContent=s.elapsedMs==null?'—':s.elapsedMs.toFixed(1)+' ms';
    const status=$('batch-status');status.textContent=({idle:'รอค้นหา',loading:'กำลังค้นหา',complete:'ตรวจสอบแล้ว',invalid:'ตรวจสอบข้อมูล',limit:'เกินจำนวนที่กำหนด'})[s.status]||'ตรวจสอบข้อมูล';
    status.className='pill '+(s.status==='complete'?(s.stats.blocked?'warn':'good'):'neutral');
    for(const key of ['items','planned','ready','blocked'])$('stat-'+key).textContent=s.stats[key];
    $('batch-copy').disabled=true;$('batch-partial').checked=false;$('batch-payload').hidden=true;$('batch-payload').value='';$('batch-feedback').textContent='';
    $('batch-actions').hidden=s.status!=='complete'||!s.stats.ready;
    $('batch-partial-row').hidden=!s.stats.blocked;
    $('batch-copy').disabled=!s.stats.ready||!!s.stats.blocked;
    $('batch-empty').hidden=s.rows.length>0;
    $('batch-empty').textContent=s.status==='loading'?'กำลังค้นหาข้อมูลจำลอง…':s.parsed.overLimit?'กรุณาลดจำนวนรหัสให้เหลือไม่เกิน 50':!s.levels.length?'เลือก LV3 หรือ LV4 อย่างน้อยหนึ่งระดับ':'กรอกรหัสสินค้าและกดค้นหาทั้งหมด';
    const result=$('batch-results');result.replaceChildren();
    for(const row of s.rows){
      const card=node('article','batch-item'),head=node('div','batch-item-head'),count=row.outputs.filter(o=>o.ready).length;
      head.append(node('h3','',row.code),badge(count+' / '+row.outputs.length+' พร้อม',count===row.outputs.length&&count?'good':count?'warn':'bad'));
      card.append(head);
      if(row.record){
        const record=row.record;
        card.append(node('div','batch-name',record.nameTH||'—'),node('div','batch-name-en',record.nameEN||'—'));
        const details=node('div','batch-meta');
        details.append(meta('Title · Short Name',record.shortName),meta('LOCATION · Country of Origin',record.originCode),meta('EAN-13',record.ean13),meta('Reference / Status',record.recordId+' · '+record.status));
        card.append(details);
      }
      const levels=node('div','batch-level-results');
      for(const output of row.outputs){
        const box=node('div','batch-level-result '+(output.ready?'ready':'blocked')), top=node('div','batch-level-head');
        top.append(node('strong','', 'GTIN LV'+output.level),badge(output.ready?'ผ่าน':'ระงับ',output.ready?'good':'bad'));box.append(top);
        box.append(node('div','batch-code',output.fields?.gtin14||'—'),node('div','helper','QTY · Conversion to SKU'),node('div','batch-qty',formatQty(output.fields?.qty)));
        for(const issue of output.issues)box.append(node('div','batch-issue '+(issue.severity==='warning'?'warning':''),(issue.severity==='warning'?'⚠ ':'✕ ')+issue.label));
        levels.append(box);
      }
      card.append(levels);result.append(card);
    }
  }
  const selectedLevels=()=>[...document.querySelectorAll('[data-batch-level]:checked')].map(el=>Number(el.value));
  $('batch-input').addEventListener('input',()=>session.setInput($('batch-input').value));
  document.querySelectorAll('[data-batch-level]').forEach(el=>el.addEventListener('change',()=>session.setLevels(selectedLevels())));
  $('batch-form').addEventListener('submit',async e=>{e.preventDefault();session.setInput($('batch-input').value);session.setLevels(selectedLevels());await session.lookup();});
  document.querySelectorAll('[data-batch-example]').forEach(el=>el.addEventListener('click',()=>{
    $('batch-input').value=el.dataset.batchExample==='pair'?'800101\n000205':'800101\n000205\nFI800003\n800404\n999999\nBAD!\n800101';
    session.setInput($('batch-input').value);session.lookup();
  }));
  $('batch-partial').addEventListener('change',()=>{$('batch-copy').disabled=!session.state.stats.ready||!!session.state.stats.blocked&&!$('batch-partial').checked;$('batch-payload').hidden=true;$('batch-payload').value='';$('batch-feedback').textContent='';});
  $('batch-copy').addEventListener('click',async()=>{
    let value;try{value=JSON.stringify(createBatchPayload(session.state,{allowPartial:$('batch-partial').checked}),null,2);}catch{return;}
    const snapshot=session.state,partial=$('batch-partial').checked;
    $('batch-payload').value=value;$('batch-payload').hidden=false;
    try{await navigator.clipboard.writeText(value);if(snapshot===session.state&&partial===$('batch-partial').checked)$('batch-feedback').textContent='คัดลอก JSON ตัวอย่างแล้ว';}
    catch{if(snapshot===session.state&&partial===$('batch-partial').checked)$('batch-feedback').textContent='Clipboard ไม่พร้อมใช้งาน — เลือกข้อความ JSON ด้านล่างเพื่อคัดลอก';}
  });
  session.setInput($('batch-input').value);
}
initBatch();
