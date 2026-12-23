import {createMockAdapter,formatQty} from './core.mjs';
import {createBatchSession,createBatchPayload} from './batch-core.mjs';
import {MOCK_RECORDS} from './mock-data.mjs';
import {createBridgeAdapter,isLocalBridge} from './bridge-adapter.mjs';
import {createProofSVG,buildArtworkZip,ARTWORK_SIZES} from './artwork-core.mjs';

function initBatch(){
  const $=id=>document.getElementById(id);
  let adapter,session,generation=0,liveReady=false,proofUrls=[];
  function refreshSession(mode){
    generation++;const current=generation;
    adapter=mode==='live'?createBridgeAdapter():createMockAdapter(MOCK_RECORDS);
    session=createBatchSession(adapter,s=>{if(current===generation)render(s);});
    session.setInput($('batch-input').value);session.setLevels(selectedLevels());
  }
  const download=(blob,name)=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);};
  const canExport=s=>s.status==='complete'&&s.stats.ready>0&&(!s.stats.blocked||$('batch-partial').checked);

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
    const live=s.source==='gdb-read-only';
    $('batch-search').disabled=s.status==='loading'||!n||s.parsed.overLimit||!s.levels.length||(live&&!liveReady);
    $('batch-adapter').textContent=live?'GDB read-only':'Mock adapter';
    $('batch-metrics').textContent=live?(s.metrics?'GDB Query: '+s.metrics.queryRequests+' ครั้ง · รวม '+s.metrics.elapsedMs+' ms (รอบนี้)':'Live: ยังไม่มีผลวัดจาก GDB'):'Mock: ไม่ใช่การวัดความเร็ว GDB จริง';
    $('batch-error').textContent=s.error?'ค้นหาไม่สำเร็จ: '+s.error+' — ไม่มีการใช้ข้อมูลเดิมทดแทน':'';
    for(const oldUrl of proofUrls)URL.revokeObjectURL(oldUrl);proofUrls=[];

    $('batch-requests').textContent=s.requests;
    $('batch-latency').textContent=s.elapsedMs==null?'—':s.elapsedMs.toFixed(1)+' ms';
    const status=$('batch-status');status.textContent=({idle:'รอค้นหา',loading:'กำลังค้นหา',complete:'ตรวจสอบแล้ว',invalid:'ตรวจสอบข้อมูล',limit:'เกินจำนวนที่กำหนด'})[s.status]||'ตรวจสอบข้อมูล';
    status.className='pill '+(s.status==='complete'?(s.stats.blocked?'warn':'good'):'neutral');
    for(const key of ['items','planned','ready','blocked'])$('stat-'+key).textContent=s.stats[key];
    $('batch-copy').disabled=true;$('batch-zip').disabled=true;$('batch-partial').checked=false;$('batch-payload').hidden=true;$('batch-payload').value='';$('batch-feedback').textContent='';
    $('batch-actions').hidden=s.status!=='complete'||!s.stats.ready;
    $('batch-partial-row').hidden=!s.stats.blocked;
    $('batch-copy').disabled=!canExport(s);$('batch-zip').disabled=!canExport(s);
    $('batch-empty').hidden=s.rows.length>0;
    $('batch-empty').textContent=s.status==='loading'?'กำลังค้นหาข้อมูล…':s.parsed.overLimit?'กรุณาลดจำนวนรหัสให้เหลือไม่เกิน 50':!s.levels.length?'เลือก LV3 หรือ LV4 อย่างน้อยหนึ่งระดับ':'กรอกรหัสสินค้าและกดค้นหาทั้งหมด';
    const result=$('batch-results');result.replaceChildren();
    for(const row of s.rows){
      const card=node('article','batch-item'),head=node('div','batch-item-head'),count=row.outputs.filter(o=>o.ready).length;
      head.append(node('h3','',row.code),badge(count+' / '+row.outputs.length+' พร้อม',count===row.outputs.length&&count?'good':count?'warn':'bad'));
      card.append(head);
      if(row.record){
        const record=row.record;
        card.append(node('div','batch-name',record.nameTH||'—'),node('div','batch-name-en',record.nameEN||'—'));
        const details=node('div','batch-meta');
        details.append(meta('Item Number',record.itemNumber),meta('Title · Short Name',record.shortName),meta('LOCATION · Country of Origin',record.originCode),meta('EAN-13',record.ean13),meta('Reference / Status',record.recordId+' · '+record.status));
        card.append(details);
      }
      const levels=node('div','batch-level-results');
      for(const output of row.outputs){
        const box=node('div','batch-level-result '+(output.ready?'ready':'blocked')), top=node('div','batch-level-head');
        top.append(node('strong','', 'GTIN LV'+output.level),badge(output.ready?'ผ่าน':'ระงับ',output.ready?'good':'bad'));box.append(top);
        box.append(node('div','batch-code',output.fields?.gtin14||'—'),node('div','helper','QTY · Conversion to SKU'),node('div','batch-qty',formatQty(output.fields?.qty)));
        if(output.ready){
          try{
            const size=ARTWORK_SIZES[output.level],svg=createProofSVG(output.fields,s.source),proof=node('div','batch-proof'),img=node('img');
            const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));proofUrls.push(url);
            img.src=url;img.alt='Artwork proof '+row.code+' LV'+output.level;img.loading='lazy';
            proof.append(img,node('small','',size.w+' × '+size.h+' mm · PROOF'));
            box.append(proof);
          }catch{box.append(node('div','batch-issue','ไม่สามารถแสดง Artwork Proof ได้'));}
        }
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
    if($('batch-source').value!=='mock')return;
    $('batch-input').value=el.dataset.batchExample==='pair'?'800101\n000205':'800101\n000205\nFI800003\n800404\n999999\nBAD!\n800101';
    session.setInput($('batch-input').value);if($('batch-source').value==='mock')session.lookup();
  }));
  $('batch-partial').addEventListener('change',()=>{$('batch-copy').disabled=!canExport(session.state);$('batch-zip').disabled=!canExport(session.state);$('batch-payload').hidden=true;$('batch-payload').value='';$('batch-feedback').textContent='';});
  $('batch-copy').addEventListener('click',async()=>{
    let value;try{value=JSON.stringify(createBatchPayload(session.state,{allowPartial:$('batch-partial').checked}),null,2);}catch{return;}
    const snapshot=session.state,partial=$('batch-partial').checked;
    $('batch-payload').value=value;$('batch-payload').hidden=false;
    try{await navigator.clipboard.writeText(value);if(snapshot===session.state&&partial===$('batch-partial').checked)$('batch-feedback').textContent='คัดลอก Mapping JSON แล้ว (Proof Only)';}
    catch{if(snapshot===session.state&&partial===$('batch-partial').checked)$('batch-feedback').textContent='Clipboard ไม่พร้อมใช้งาน — เลือกข้อความ JSON ด้านล่างเพื่อคัดลอก';}
  });
  $('batch-zip').addEventListener('click',()=>{
    if(!canExport(session.state))return;
    try{const blob=buildArtworkZip(session.state,{allowPartial:$('batch-partial').checked});download(blob,'SC_GDB_'+(session.state.source==='gdb-read-only'?'LIVE':'DEMO')+'_ARTWORK_PROOF.zip');$('batch-feedback').textContent='เตรียม ZIP Proof แล้ว · ไม่ใช่ไฟล์อนุมัติผลิต';}
    catch{$('batch-feedback').textContent='สร้าง Artwork Proof ไม่สำเร็จ — ตรวจข้อมูลอีกครั้ง';}
  });
  $('batch-source').addEventListener('change',()=>{
    const live=$('batch-source').value==='live';liveReady=false;
    $('live-check').hidden=!live;$('live-check').disabled=false;
    $('live-note').textContent=live?'กดตรวจ Connection + Field Mapping ก่อนค้นหา':'Mock: ข้อมูลจำลอง ไม่ส่งคำขอไป GDB';
    $('batch-input').value=live?'':'800101\n000205';
    document.querySelectorAll('[data-batch-example]').forEach(b=>b.disabled=live);
    refreshSession(live?'live':'mock');
  });
  $('live-check').addEventListener('click',async()=>{
    const snapshot=generation;liveReady=false;session.setInput('');$('batch-input').value='';$('live-check').disabled=true;
    try{const result=await adapter.check();if(snapshot!==generation)return;
      liveReady=result.connected&&result.mappingValid;
      $('live-note').textContent=liveReady?'เชื่อมต่อสำเร็จ · ตรวจ Field Mapping แล้ว ('+result.fieldCount+' fields)':'เชื่อมต่อได้ แต่ยังต้องยืนยัน Field Mapping: '+(result.missingMappings||[]).join(', ');
    }catch(e){if(snapshot===generation)$('live-note').textContent='ตรวจไม่สำเร็จ: '+(/^[A-Z_]{1,50}$/.test(e?.message||'')?e.message:'CONNECTION_FAILED');}
    finally{if(snapshot===generation){$('live-check').disabled=false;render(session.state);}}
  });
  refreshSession('mock');
  if(isLocalBridge())fetch('/api/gdb/status',{cache:'no-store'}).then(r=>r.json()).then(status=>{
    if(status.ready){$('batch-source').querySelector('option[value=live]').disabled=false;$('live-note').textContent='Local Connector พร้อมตั้งค่า · เลือก GDB Live เพื่อทดสอบ';}
    else $('live-note').textContent='Local Connector: '+status.configuration+' · ยังใช้ Mock ได้';
  }).catch(()=>{});
}
initBatch();
