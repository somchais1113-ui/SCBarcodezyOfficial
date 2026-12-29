/* Owner-only read-only views, never persisted or shared to DHAS DESIGNPRO. */
export function createMasterSheetBrowser({request,isAuthorized}){
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const btn=(text,cls="")=>{const n=el("button",cls,text);n.type="button";return n;};
 const root=el("section","sheet-browser");root.hidden=true;root.setAttribute("aria-label","ตารางข้อมูลสินค้า");
 const goMaster=btn("Master Sheet","sheet-book"),goSource=btn("Source Sheet · All Data","sheet-book"),books=el("div","sheet-books");
 for(const [b,detail] of [[goMaster,"ข้อมูลที่ระบบใช้งานจริงและประวัติ Sync"],[goSource,"ข้อมูลต้นทาง · ตรวจสอบก่อนอัปเดต"]]){b.append(el("small","",detail));books.append(b);}
 const info=el("p","sheet-info",""),metaStatus=el("p","sheet-meta-status","");metaStatus.setAttribute("role","status");
 const tabLabel=el("label","sheet-tab-label","เลือกแท็บ Sheet"),tabs=el("select","sheet-tab-select");tabs.setAttribute("aria-label","เลือกแท็บ Sheet");tabLabel.append(tabs);
 const openLink=el("a","sheet-link","เปิด Google Sheet จริง ↗");openLink.target="_blank";openLink.rel="noopener noreferrer";openLink.hidden=true;
 const controls=el("div","sheet-controls");controls.append(tabLabel,openLink);
 const rangeLabel=el("div","sheet-range-label"),pager=el("div","sheet-pager");
 const prevRow=btn("← แถวก่อนหน้า"),nextRow=btn("แถวถัดไป →"),prevCol=btn("← คอลัมน์"),nextCol=btn("คอลัมน์ →"),jump=el("input","sheet-jump");jump.type="number";jump.min="1";jump.step="1";jump.value="1";jump.setAttribute("aria-label","ไปที่แถว");
 const jumpBtn=btn("ไปที่แถว");
 pager.append(prevRow,nextRow,prevCol,nextCol,jump,jumpBtn);
 const viewport=el("div","sheet-viewport"),table=el("table","sheet-table");table.setAttribute("aria-label","ข้อมูลชีตแบบอ่านอย่างเดียว");viewport.append(table);
 const hint=el("p","sheet-hint","ดูข้อมูลแบบอ่านอย่างเดียว · คงเลขศูนย์นำหน้า · เปิดชีตจริงสำหรับดูข้อมูลที่ถูกตัดทอนหรือแก้ไขตามสิทธิ์ Google");
 root.append(books,info,controls,metaStatus,rangeLabel,viewport,pager,hint);
 const style=el("style");style.textContent=`
 #direct-company-master.sheet-owner-panel{inset:12px!important;width:auto!important;max-width:none!important;padding:22px!important;background:#f8fafc!important;overscroll-behavior:contain}
 #direct-company-master.sheet-owner-panel>summary{font-size:20px;font-weight:800;color:#90182a;margin-bottom:5px}
 .sheet-browser{font:500 14px system-ui;color:#17283e}
 .sheet-browser[hidden],.sheet-link[hidden]{display:none!important}
 .sheet-books{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0 12px}
 #direct-company-master .sheet-book{display:flex;flex-direction:column;align-items:flex-start;padding:15px;border:1px solid #cbd5e1;border-radius:12px;background:white;color:#17283e;cursor:pointer;font-size:16px;gap:5px;text-align:left;font-weight:750}
 #direct-company-master .sheet-book small{font-size:12px;color:#526477;font-weight:500}
 #direct-company-master .sheet-book[aria-pressed=true]{border:2px solid #198453;background:#eefaf3;padding:14px}
 #direct-company-master .sheet-book:nth-child(2)[aria-pressed=true]{border-color:#b66b18;background:#fff7e8}
 .sheet-info{font-weight:700;font-size:16px;margin:10px 0}
 .sheet-controls{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:8px 0}
 .sheet-tab-label{display:flex;gap:6px;flex-direction:column;min-width:min(280px,100%);font-weight:700}
 .sheet-tab-select,.sheet-jump{font:inherit;color:#17283e;border:1px solid #b6c4d3;border-radius:8px;padding:10px;background:white}
 .sheet-link{background:#90182a;color:white!important;border-radius:8px;padding:11px 15px;font-weight:750;text-decoration:none}
 .sheet-meta-status,.sheet-range-label,.sheet-hint{font-size:13px;color:#526477;margin:8px 0;min-height:17px}
 .sheet-viewport{max-height:54vh;overflow:auto;border:1px solid #cbd5e1;border-radius:9px;background:white;min-height:110px}
 .sheet-table{border-collapse:separate;border-spacing:0;width:max-content;min-width:100%;font-variant-numeric:tabular-nums}
 .sheet-table th,.sheet-table td{border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;padding:8px 10px;text-align:left;min-width:125px;max-width:360px;overflow-wrap:anywhere;white-space:pre-wrap;vertical-align:top}
 .sheet-table th{position:sticky;top:0;background:#e5ecf5;color:#26374a;z-index:2;font-weight:800;text-align:center}
 .sheet-table tr:nth-child(even) td{background:#f6f9fd}
 .sheet-table td:first-child,.sheet-table th:first-child{position:sticky;left:0;min-width:54px;background:#e5ecf5;color:#395066;text-align:right;z-index:1;font-weight:700}
 .sheet-table th:first-child{z-index:3}
 .sheet-pager{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:10px 0}
 #direct-company-master .sheet-pager button{background:white;color:#90182a;border:1px solid #cbd5e1;border-radius:7px;padding:9px 12px;font-weight:700}
 #direct-company-master .sheet-pager button:disabled{opacity:.45;cursor:not-allowed}
 .sheet-jump{width:88px}
 @media(max-width:640px){#direct-company-master.sheet-owner-panel{inset:4px!important;padding:12px!important}.sheet-books{grid-template-columns:1fr}.sheet-viewport{max-height:48vh}.sheet-table td,.sheet-table th{min-width:90px}}
 `;document.head.append(style);
 let book="master",file=null,current=null,page=null,generation=0,visible=false,busy=false;
 const buttons=[goMaster,goSource,tabs,prevRow,nextRow,prevCol,nextCol,jump,jumpBtn];
 function updateControls(){for(const n of buttons)n.disabled=busy;
  tabs.disabled=busy||!file;prevRow.disabled=busy||!page||page.row<=1;nextRow.disabled=busy||!page||page.row+page.values.length>page.totalRows;prevCol.disabled=busy||!page||page.col<=1;nextCol.disabled=busy||!page||page.col+page.columns.length>page.totalCols;jump.disabled=jumpBtn.disabled=busy||!page;
  goMaster.setAttribute("aria-pressed",String(book==="master"));goSource.setAttribute("aria-pressed",String(book==="source"));
 }
 function clearTable(){page=null;table.replaceChildren();rangeLabel.textContent="";viewport.scrollTop=viewport.scrollLeft=0;updateControls();}
 function setLink(raw){openLink.hidden=true;openLink.removeAttribute("href");if(typeof raw!=="string")return;try{const u=new URL(raw);if(u.origin==="https://docs.google.com"&&/^\/spreadsheets\/d\/[A-Za-z0-9_-]{20,150}\/edit$/.test(u.pathname)&&!u.search&&(!u.hash||/^#gid=\d+$/.test(u.hash))){openLink.href=u.href;openLink.hidden=false;}}catch{}}
 function error(code){return ({SHEET_NOT_CONFIGURED:"ยังไม่ได้กำหนด Source Sheet ในระบบ",SHEET_UNAVAILABLE:"ไม่สามารถอ่านชีตนี้ได้ โปรดตรวจสิทธิ์ Google Sheet",MASTER_NOT_READY:"Master ที่ใช้งานจริงไม่พร้อมตรวจสอบ ไม่แสดงข้อมูลที่ยังไม่อนุมัติ",SESSION_EXPIRED:"หมดอายุ กรุณาเข้าสู่ DHAS DESIGNPRO ใหม่",FORBIDDEN:"บัญชีนี้ไม่มีสิทธิ์ดูชีต"})[code]||"ไม่สามารถอ่านข้อมูลได้ โปรดลองเลือกชีตใหม่";}
 function validFile(data){return data&&data.book===book&&typeof data.title==="string"&&Array.isArray(data.tabs)&&data.tabs.length>0&&data.tabs.length<=100&&data.tabs.every(t=>Number.isSafeInteger(t.id)&&typeof t.name==="string"&&Number.isSafeInteger(t.rows)&&t.rows>0&&Number.isSafeInteger(t.cols)&&t.cols>0);}
 function validPage(data){return data&&data.book===book&&data.tabId===current.id&&Number.isSafeInteger(data.totalRows)&&Number.isSafeInteger(data.totalCols)&&Number.isSafeInteger(data.row)&&Number.isSafeInteger(data.col)&&Array.isArray(data.columns)&&data.columns.length<=18&&Array.isArray(data.rowLabels)&&Array.isArray(data.values)&&data.values.length<=40&&data.values.length===data.rowLabels.length&&data.values.every(row=>Array.isArray(row)&&row.length===data.columns.length&&row.every(v=>typeof v==="string"));}
 function render(data){page=data;table.replaceChildren();const thead=el("thead"),tr=el("tr");tr.append(el("th","","#"));for(const c of data.columns)tr.append(el("th","",c));thead.append(tr);const tbody=el("tbody");data.values.forEach((row,i)=>{const r=el("tr");r.append(el("td","",String(data.rowLabels[i])));for(const v of row)r.append(el("td","",v));tbody.append(r);});table.append(thead,tbody);
  const end=data.row+data.values.length-1;rangeLabel.textContent=(data.activeOnly?"Master ที่ผ่านตรวจ · Revision "+data.revision+" · ":"อ่านจากชีต · ")+ "แถว "+data.row+"–"+end+" / "+data.totalRows+(data.activeOnly?" (รวม Header)":" (ขนาดกริดของชีต)")+" · คอลัมน์ "+data.columns[0]+"–"+data.columns[data.columns.length-1]+" / "+data.totalCols;
  metaStatus.textContent="อ่านล่าสุด "+new Date(data.readAt).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"});jump.value=String(data.row);jump.max=String(data.totalRows);viewport.scrollTop=viewport.scrollLeft=0;
 }
 function still(t){return visible&&t===generation&&isAuthorized();}
 async function fetchPage(row=1,col=1){if(!visible||!isAuthorized()||!current)return;const t=++generation;busy=true;clearTable();metaStatus.textContent="กำลังอ่านข้อมูล…";setLink(current.url);
  try{const data=await request("sheets.page",{book,tabId:current.id,row,col});if(!still(t))return;if(!validPage(data))throw Error("Invalid page");render(data);}
  catch(e){if(still(t))metaStatus.textContent=error(e.code);}finally{if(still(t)){busy=false;updateControls();}}
 }
 async function selectBook(which){if(!visible||!isAuthorized())return;const t=++generation;book=which;file=current=null;busy=true;tabs.replaceChildren();clearTable();setLink("");info.textContent=which==="master"?"Master ที่ Barcodezy ใช้งานจริง":"All Data · ต้นทางก่อน Sync";metaStatus.textContent="กำลังโหลดรายการแท็บ…";
  try{const data=await request("sheets.list",{book:which});if(!still(t))return;if(!validFile(data))throw Error("Invalid sheets");file=data;info.textContent=data.title||(which==="master"?"Master Sheet":"All Data");for(const tab of data.tabs){const opt=el("option","",tab.name+(tab.hidden?" · ซ่อนในชีต":""));opt.value=String(tab.id);tabs.append(opt);}current=(which==="master"&&data.tabs.find(x=>x.activeOnly))||data.tabs.find(x=>!x.hidden)||data.tabs[0];tabs.value=String(current.id);await fetchPage();}
  catch(e){if(still(t)){metaStatus.textContent=error(e.code);busy=false;updateControls();}}
 }
 goMaster.onclick=()=>void selectBook("master");goSource.onclick=()=>void selectBook("source");
 tabs.onchange=()=>{current=file?.tabs.find(t=>String(t.id)===tabs.value)||null;if(current)void fetchPage();};
 prevRow.onclick=()=>page&&void fetchPage(Math.max(1,page.row-40),page.col);nextRow.onclick=()=>page&&void fetchPage(page.row+page.values.length,page.col);
 prevCol.onclick=()=>page&&void fetchPage(page.row,Math.max(1,page.col-18));nextCol.onclick=()=>page&&void fetchPage(page.row,page.col+page.columns.length);
 jumpBtn.onclick=()=>{if(page&&Number.isSafeInteger(Number(jump.value))&&Number(jump.value)>=1&&Number(jump.value)<=page.totalRows)void fetchPage(Number(jump.value),page.col);};
 function close(){generation++;visible=false;busy=false;root.hidden=true;file=current=null;info.textContent=metaStatus.textContent="";tabs.replaceChildren();setLink("");clearTable();}
 function open(){if(!isAuthorized())return;if(visible)return;visible=true;root.hidden=false;void selectBook("master");}
 return {root,open,close};
}
