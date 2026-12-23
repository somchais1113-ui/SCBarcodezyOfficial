const test=require('node:test'),a=require('node:assert/strict'),c=require('../assets/js/product-data.js');
function check(body){const sum=[...body].reverse().reduce((t,n,i)=>t+Number(n)*(i%2?1:3),0);return body+(10-sum%10)%10}
const rec=(item='000123',brand='DEMO')=>{const body='9900012'+item.slice(0,5);const ean=check(body),pack=l=>check(l+ean.slice(0,12));return {item,ean,brand,title:'DEMO TITLE',thai:'สินค้าทดสอบ',english:'DEMO PRODUCT',country:'THA',gtin2:pack('2'),qty2:'12',gtin3:pack('3'),qty3:'120',gtin4:pack('4'),qty4:'1200'}};
const source=(id,records)=>({id,name:'Test '+id,captured:'2026-12-23T00:00:00Z',records});
const r=rec(), idx=c.makeIndex([source('one',[r])]);
test('six digits incl leading zero and EAN resolve identically',()=>{for(const id of [r.item,r.ean]){const d=c.lookup(idx,id,'3','DEMO');a.equal(d.record.item,r.item);a.equal(d.issues.length,0);a.equal(d.status,'single-source');}});
test('all output modes use actual assigned level QTY, not formula',()=>{const special={...r,gtin4:check('4999000000045'),qty4:'734'};const x=c.makeIndex([source('one',[special])]);for(const l of ['2','3','4','ean13','ean13then']){const d=c.engineData(c.lookup(x,r.item,l));a.equal(d.gtin13,r.ean);a.equal(d.gtinLevel,l);a.deepEqual(d._smartIssues,[]);if(l==='4'){a.equal(d.manualItf14,special.gtin4);a.equal(d.qty,'734');}}});
test('mismatched brand cannot auto-fill',()=>a.match(c.lookup(idx,r.item,'3','OTHER').issues.join(),/Brand/));
test('invalid check digit / unknown blocked',()=>{a.equal(c.lookup(idx,r.ean.slice(0,-1)+(Number(r.ean.at(-1))+1)%10,'3').status,'blocked');a.equal(c.lookup(idx,'999999','3').status,'blocked')});
test('missing level cannot generate derived GTIN',()=>{const d=c.engineData(c.lookup(c.makeIndex([source('one',[{...r,gtin4:'',qty4:''}])]),r.item,'4'));a.equal(d.manualItf14,'');a.ok(d._smartIssues.length)});
test('different authoritative source values blocked',()=>a.equal(c.lookup(c.makeIndex([source('a',[r]),source('b',[{...r,qty3:'121'}])]),r.item,'3').status,'blocked'));
test('two matching sources corroborate required fields',()=>a.equal(c.lookup(c.makeIndex([source('a',[r]),source('b',[r])]),r.item,'3').status,'corroborated'));
test('duplicate EAN across items / duplicate GTIN across levels blocked',()=>{const second={...r,item:'000124'};a.equal(c.lookup(c.makeIndex([source('a',[r,second])]),r.ean,'3').status,'blocked');a.equal(c.lookup(c.makeIndex([source('a',[{...r,gtin4:r.gtin3}])]),r.item,'3').status,'blocked')});
test('CSV/TSV mapping protects identifiers and detects input errors',()=>{const rows=c.parseCSV('Item Number,EAN-13,Title,qty3\r\n'+r.item+','+r.ean+',"Test, quoted",120');const out=c.importRows(rows,c.detect(rows[0]));a.equal(out[0].item,'000123');a.equal(out[0].title,'Test, quoted');a.throws(()=>c.importRows([rows[0],['123',r.ean]],c.detect(rows[0])));a.throws(()=>c.importRows([...rows,rows[1]],c.detect(rows[0])));a.equal(c.parseCSV('item\tean\n000123\t'+r.ean)[1][0],'000123')});
test('invalid quantity and country blocked',()=>{for(const raw of [{...r,qty3:'0'},{...r,qty3:'1,00'},{...r,country:'Unknown'}])a.equal(c.lookup(c.makeIndex([source('a',[raw])]),r.item,'3').status,'blocked')});
test('reference CSV protects against formula injection and includes source',()=>{const x=c.makeIndex([source('a',[{...r,title:'=1+1'}])]);const csv=c.referenceCSV([c.engineData(c.lookup(x,r.item,'3'))]);a.ok(csv.includes("'=1+1"));a.ok(csv.includes('Test a'))});
test('Sheet link constrained to Sheets host',()=>{a.match(c.sheetLink('https://docs.google.com/spreadsheets/d/DEMO/edit#gid=123').download,/gid=123$/);a.throws(()=>c.sheetLink('https://evil.example/spreadsheets/d/DEMO/edit'))});
test('50k local indexed lookup',()=>{const records=Array.from({length:50000},(_,i)=>{const item=String(i).padStart(6,'0'),body='990001'+item;const ean=check(body);return {...r,item,ean,gtin3:check('3'+body),gtin4:check('4'+body),gtin2:check('2'+body)};});const x=c.makeIndex([source('large',records)]);const t=performance.now();for(let i=0;i<50;i++)a.equal(c.lookup(x,String(i*997).padStart(6,'0'),'3').issues.length,0);console.log('50 lookups (core only):',(performance.now()-t).toFixed(2),'ms');});
test('catalog includes original dropdown and empty brands without assigning missing records',()=>{const cat=c.catalog([source('s',[r,{...r,item:'000124',brand:''}])]);a.ok(cat.brands.includes('ARTIFACT'));a.equal(cat.counts.get('ไม่ระบุ Brand').size,1);a.equal(c.lookup(c.makeIndex([source('s',[{...r,brand:''}])]),r.item,'3','QUANTUM').status,'blocked');});
test('mapping recognizes header below title and changed column order',()=>{const rows=c.parseCSV('REPORT\nBrand\tItem No.\tBarcode (EAN13)\tTitle\tGTIN LV3\tQTY LV3\nDEMO\t'+r.item+'\t'+r.ean+'\tDemo\t'+r.gtin3+'\t120');const off=c.headerRow(rows);a.equal(off,1);const data=c.inspectRows(rows.slice(off),c.detect(rows[off]),off);a.equal(data.records[0].row,'3');a.equal(data.records[0].gtin3,r.gtin3);});
test('revision delta identifies added, changed, and removed rows',()=>{a.deepEqual(c.changedRecords([r,{...r,item:'000222'}],[{...r,qty3:'121'},{...r,item:'000333'}]),{added:1,changed:1,removed:1})});
test('invalid nonproduct row visible and duplicate row flagged',()=>{const data=c.inspectRows([['item','ean'],['header',''],[r.item,r.ean],[r.item,r.ean]],{item:0,ean:1});a.equal(data.records.length,1);a.equal(data.issues.length,2);a.match(data.issues[1],/Item ซ้ำ/);});
test('opt-in mixed layout corrects only recognized country/title shift',()=>{const header=['item','ean','thai','english','country alternative','country','title alternative','title','gtin3','qty3'];const row=[r.item,r.ean,'ควอนตั้มทดสอบ','QUANTUM DEMO','ประเทศอินเดีย','เก็บในที่แห้ง','DEMO SHORT','',r.gtin3,'120'];const map={item:0,ean:1,thai:2,english:3,country:5,title:7,gtin3:8,qty3:9};const raw=c.inspectRows([header,row],map,0,{mixed:true,brandFromNames:true}).records[0];a.equal(raw.country,'IND');a.equal(raw.title,'DEMO SHORT');a.equal(raw.brand,'QUANTUM');const bad=c.inspectRows([header,[...row.slice(0,4),'RND','N/A',...row.slice(6)]],map,0,{mixed:true}).records[0];a.equal(bad.country,'');a.equal(bad.title,'');});

test('LV1 explicit source fields, aliases, exact lookup and missing-data protection',()=>{
 const l1={...r,gtin1:check('1'+r.ean.slice(0,12)),qty1:'6',title:''};
 const x=c.makeIndex([source('one',[l1])]);
 for(const code of [l1.item,l1.ean]){const d=c.engineData(c.lookup(x,code,'1'));a.deepEqual(d._smartIssues,[]);a.equal(d.manualItf14,l1.gtin1);a.equal(d.qty,'6');}
 a.equal(c.lookup(idx,r.item,'1').status,'blocked');
 a.equal(c.lookup(c.makeIndex([source('one',[{...l1,gtin1:l1.gtin2}])]),l1.item,'1').status,'blocked');
 a.deepEqual(c.detect(['Item Number','EAN-13','GTIN 14 LEVEL 1 (14 Digit)','LEVEL 1 CONVERSION TO SKU']),{item:0,ean:1,gtin1:2,qty1:3});
});
test('GTIN layout uses fixed right anchor per master, all levels and quantity lengths',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const base=fs.existsSync(path.join(__dirname,'assets'))?__dirname:path.join(__dirname,'..');
 const app=fs.readFileSync(path.join(base,'assets/js/app.js'),'utf8'),bar=fs.readFileSync(path.join(base,'assets/studio/barcode.js'),'utf8');
 const take=(from,to)=>app.slice(app.indexOf(from),app.indexOf(to,app.indexOf(from)));
 const ctx=vm.createContext({});
 vm.runInContext(bar+take('    function buildITF14FromGTIN13','    function collectData')+take('    function labelSvg','    // Accept plain quantities')+'\nfunction isEan13Mode(){return false} function isEan13ThenMode(){return false}',ctx);
 for(const level of ['1','2','3','4'])for(const qty of ['6','12','120','1,200','99,999']){
   const svg=ctx.labelSvg({gtinLevel:level,gtin13:r.ean,qty,title:'A',subtitle:'B',thaiName:'C',location:'THA'});
   const g=ctx.gtinArtworkGeometry(level);a.ok(svg.includes('text-anchor="end"'));a.ok(svg.includes('x="'+g.right+'" y="'+g.top+'"'));a.ok(svg.includes(r.ean+' x '+qty));a.ok(svg.includes('data-max-width="'+(g.bearer[2]-4)+'"'));a.equal(svg.includes('>A</text>'),Number(level)>=3);
 }
});

test('cloud snapshots preserve source links and sort sources independent of last check',()=>{const a1={id:'a',url:'https://docs.google.com/spreadsheets/d/TEST/edit?gid=5',records:[],lastChecked:'2026-01-01'},b1={id:'b',records:[]};a.equal(c.snapshotPayload([b1,a1]),c.snapshotPayload([{...a1,lastChecked:'2026-02-01'},b1]));a.equal(JSON.parse(c.snapshotPayload([a1])).sources[0].url,a1.url);});
test('cloud decision restores on empty device, protects conflict and avoids duplicate snapshots',()=>{const x={localCount:2,localDigest:'local',remoteDigest:'remote',remoteId:'id'};a.equal(c.snapshotDecision(x),'conflict');a.equal(c.snapshotDecision({...x,localCount:0}),'restore');a.equal(c.snapshotDecision({...x,localCount:0,knownId:'id'}),'conflict');a.equal(c.snapshotDecision({...x,localDigest:'remote'}),'same');a.equal(c.snapshotDecision({...x,knownId:'id',knownDigest:'remote'}),'backup');a.equal(c.snapshotDecision({...x,remoteId:'new',knownId:'id',knownDigest:'remote'}),'conflict');a.equal(c.snapshotDecision({...x,remoteId:null}),'backup');a.equal(c.snapshotDecision({...x,remoteId:null,localCount:0}),'empty');});
