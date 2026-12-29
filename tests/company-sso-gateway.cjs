const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const fx=require('./direct-master-fixture.cjs');
const now=Date.now(),owner='owner@dhas.com',reader='reader@dhas.com',admin='admin@dhas.com',denied='denied@dhas.com';
const audience='12345-synthetic.apps.googleusercontent.com',masterId='SYNTHETIC_MASTER_ID_ONLY_001',sourceId='SYNTHETIC_SOURCE_ID_ONLY_001',token='synthetic.token.mock.only.example';
let active=owner,claims={},opened=[],cache=new Map(),state='ACTIVE',badHash=false,changedRows=false,lock=false,acl={};
function identity(email,overrides={}){claims={iss:'https://accounts.google.com',aud:audience,azp:audience,sub:'synthetic-sub',email,hd:'dhas.com',email_verified:true,iat:Math.floor(now/1000)-10,exp:Math.floor(now/1000)+1800,...overrides};active=email;}
function logRows(){const l=fx.log();l[1][2]=state;if(badHash)l[1][13]='a'.repeat(43);return l;}
function sheet(name){
 const rows=name==='SYNC_LOG'?logRows():[fx.core.masterHeaders,...Array.from({length:fx.start-2},()=>Array(24).fill('')),...fx.rows];
 if(changedRows&&name==='PRODUCT_MASTER')rows[fx.start-1]=rows[fx.start-1].slice(),rows[fx.start-1][17]='999';
 return {getLastRow:()=>rows.length,getLastColumn:()=>name==='SYNC_LOG'?14:24,getRange:(r,c,h,w)=>({getDisplayValues:()=>rows.slice(r-1,r-1+h).map(x=>Array.from({length:w},(_,i)=>String(x[c-1+i]??'')))})};
}
const context=vm.createContext({
 Date,JSON,console,Set,Map,Number,Array,Utilities:{DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},getUuid:()=>crypto.randomUUID(),computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url')},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>({MASTER_SPREADSHEET_ID:masterId,SOURCE_SPREADSHEET_ID:sourceId,SCCUSTOM_CLIENT_ID:audience,OWNER_EMAIL:owner,MIN_ITEMS:'100',BARCODE_PERMISSIONS_JSON:JSON.stringify(acl)})[k]})},
 Session:{getActiveUser:()=>({getEmail:()=>active})},UrlFetchApp:{fetch:url=>{assert.match(url,/^https:\/\/oauth2\.googleapis\.com\/tokeninfo\?id_token=/);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(claims)}}},
 CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
 LockService:{getScriptLock:()=>({tryLock:()=>{assert.equal(lock,false);lock=true;return true},releaseLock:()=>{assert.equal(lock,true);lock=false;}})},
 Sheets:{Spreadsheets:{get:(id,options)=>{assert.ok([masterId,sourceId].includes(id));assert.equal(options.includeGridData,false);opened.push(id);return {properties:{title:id===masterId?'Synthetic Master':'Synthetic All Data'},sheets:id===masterId?[{properties:{sheetId:10,title:'PRODUCT_MASTER',gridProperties:{rowCount:500,columnCount:24}}},{properties:{sheetId:11,title:'SYNC_LOG',gridProperties:{rowCount:500,columnCount:14}}},{properties:{sheetId:12,title:'QUARANTINE',gridProperties:{rowCount:100,columnCount:12}}}]:[{properties:{sheetId:20,title:"BC_TEST",gridProperties:{rowCount:60,columnCount:30}}},{properties:{sheetId:21,title:"Other's",gridProperties:{rowCount:60,columnCount:8}}}]};},Values:{
 batchGet:(id,options)=>{assert.equal(id,masterId);assert.deepEqual(Array.from(options.ranges),["'SYNC_LOG'","'PRODUCT_MASTER'!1:1"]);assert.equal(options.valueRenderOption,'FORMATTED_VALUE');opened.push(id);return {valueRanges:[{values:sheet('SYNC_LOG').getRange(1,1,sheet('SYNC_LOG').getLastRow(),14).getDisplayValues()},{values:sheet('PRODUCT_MASTER').getRange(1,1,1,24).getDisplayValues()}]};},
 get:(id,range,options)=>{assert.equal(options.valueRenderOption,'FORMATTED_VALUE');if(id===sourceId){assert.match(range,/^'(BC_TEST|Other''s)'![A-Z]+\d+:[A-Z]+\d+$/);return {values:[['000001','0123456789012','<img src=x onerror=alert(1)>']]};}assert.equal(id,masterId);let match=/^'PRODUCT_MASTER'!(\d+):(\d+)$/.exec(range);assert.ok(match);let first=Number(match[1]),last=Number(match[2]);return {values:sheet('PRODUCT_MASTER').getRange(first,1,last-first+1,24).getDisplayValues().map(row=>{while(row.at(-1)==='')row.pop();return row;})};}
 }}}
});
for(const path of ['CatalogCore.gs','Code.gs'])vm.runInContext(fs.readFileSync('backend/company-sso/'+path,'utf8'),context,{filename:path});
const rpc=(action,extra={})=>context.gatewayRpc({action,...extra}),err=(r,code)=>{assert.equal(r.ok,false);assert.equal(r.error.code,code);assert.equal(Object.hasOwn(r,'data'),false)};
const issue=()=>rpc('auth.ticket',{idToken:token}),redeem=ticket=>rpc('catalog.redeem',{ticket});
identity('public@gmail.com');err(issue(),'COMPANY_SESSION_REQUIRED');
identity(denied);err(issue(),'FORBIDDEN');assert.equal(opened.length,0);
identity(owner,{aud:'wrong'});err(issue(),'LOGIN_REQUIRED');identity(owner,{exp:Math.floor(now/1000)-1});err(issue(),'LOGIN_REQUIRED');
identity(owner);let r=issue();assert.equal(r.ok,true);assert.equal(r.data.canManage,true);assert.equal(opened.length,0);assert.ok(!JSON.stringify(r).includes(masterId));let t=r.data.ticket;
active=reader;err(redeem(t),'SESSION_EXPIRED');active=owner;r=redeem(t);assert.equal(r.ok,true);assert.equal(r.data.catalog.items,100);assert.equal(r.data.catalog.ean,100);assert.equal(r.data.catalog.rows[0].levels[3].qty,'1');assert.ok(!JSON.stringify(r).includes(masterId));assert.ok(!JSON.stringify(r).includes('source_rows'));let key=r.data.session;
err(redeem(t),'SESSION_EXPIRED');assert.equal(rpc('catalog.refresh',{session:key}).ok,true);
assert.equal(r.data.canViewSheets,true);
const ms=rpc('sheets.list',{session:key,book:'master'});assert.equal(ms.ok,true);assert.equal(ms.data.tabs.length,3);assert.equal(ms.data.tabs[0].activeOnly,true);
const mp=rpc('sheets.page',{session:key,book:'master',tabId:10,row:1,col:1});assert.equal(mp.ok,true);assert.equal(mp.data.activeOnly,true);assert.equal(mp.data.totalRows,101);assert.equal(mp.data.rowLabels[0],1);assert.equal(mp.data.rowLabels[1],fx.start);assert.equal(mp.data.values[1][1],'000001');
const src=rpc('sheets.list',{session:key,book:'source'});assert.equal(src.ok,true);assert.equal(src.data.tabs.length,2);
const sp=rpc('sheets.page',{session:key,book:'source',tabId:20,row:1,col:1});assert.equal(sp.ok,true);assert.equal(sp.data.columns.length,18);assert.equal(sp.data.values.length,40);assert.equal(sp.data.values[0][0],'000001');assert.equal(sp.data.values[0][1],'0123456789012');assert.match(sp.data.url,/#gid=20$/);
const qp=rpc('sheets.page',{session:key,book:'source',tabId:21,row:1,col:1});assert.equal(qp.ok,true);
err(rpc('sheets.page',{session:key,book:'source',tabId:999,row:1,col:1}),'SHEET_NOT_FOUND');
err(rpc('sheets.page',{session:key,book:'source',tabId:20,row:0,col:1}),'BAD_REQUEST');
err(rpc('sheets.list',{session:key,book:'unapproved'}),'SHEET_NOT_CONFIGURED');
state='STAGED';err(rpc('catalog.refresh',{session:key}),'MASTER_NOT_READY');state='ACTIVE';
badHash=true;err(rpc('catalog.refresh',{session:key}),'MASTER_HASH_MISMATCH');badHash=false;
changedRows=true;err(rpc('catalog.refresh',{session:key}),'MASTER_HASH_MISMATCH');changedRows=false;
assert.equal(rpc('auth.logout',{session:key}).ok,true);err(rpc('catalog.refresh',{session:key}),'SESSION_EXPIRED');
acl[reader]={active:true,role:'Sales',barcodeRead:true,barcodeManage:true};identity(reader);r=issue();assert.equal(r.data.canManage,false,'sales never manages even if flag malformed');t=r.data.ticket;acl[reader].active=false;err(redeem(t),'FORBIDDEN');
acl[reader].active=true;r=redeem(issue().data.ticket);assert.equal(r.ok,true);assert.equal(r.data.canManage,false);assert.equal(r.data.canViewSheets,false);key=r.data.session;let before=opened.length;err(rpc('sheets.list',{session:key,book:'source'}),'FORBIDDEN');assert.equal(opened.length,before);acl[reader].barcodeRead=false;err(rpc('catalog.refresh',{session:key}),'FORBIDDEN');
acl[admin]={active:true,role:'Admin',barcodeRead:true,barcodeManage:true};identity(admin);r=issue();assert.equal(r.data.canManage,true);assert.equal(r.data.role,'Admin');const adminSession=redeem(r.data.ticket).data.session;before=opened.length;err(rpc('sheets.list',{session:adminSession,book:'master'}),'FORBIDDEN');assert.equal(opened.length,before);
err(rpc('catalog.write',{session:key}),'BAD_REQUEST');
console.log('COMPANY SSO GATEWAY: owner/admin/read-only roles; denied/expired/wrong-account tokens; one-time ticket; no public data; stale/hash mismatch blocked; revoke permission without OAuth scopes; synthetic Apps Script runtime.');
