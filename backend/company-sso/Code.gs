/*
 * Company-owned Single Login gateway. Deploy only to Workspace DOMAIN, execute as company owner.
 * No source writes, user OAuth Sheets scope, public catalog or credentials in this source.
 * Script properties: MASTER_SPREADSHEET_ID, SCCUSTOM_CLIENT_ID, OWNER_EMAIL, MIN_ITEMS,
 * BARCODE_PERMISSIONS_JSON (explicit company ACL; owner alone works without entries).
 */
var GATEWAY_PARENT_ORIGINS = ['https://sccustom.vercel.app','https://somchais1113-ui.github.io'];
var GATEWAY_ENGINE_ORIGIN = 'https://barcodezyofficial.vercel.app';
var GATEWAY_CHANNEL = 'barcodezy.company.sso.v1';
var GATEWAY_TICKET_TTL = 90;
var GATEWAY_SESSION_TTL = 3600;
function doGet() {
  var template = HtmlService.createTemplateFromFile('Bridge');
  template.allowedOriginsJson = JSON.stringify(GATEWAY_PARENT_ORIGINS.concat([GATEWAY_ENGINE_ORIGIN]));
  return template.evaluate().setTitle('Barcodezy Internal — Company Single Login')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function gatewayError_(code) { var e = new Error(code); e.gatewayCode = code; return e; }
function deny_(code) { throw gatewayError_(code || 'FORBIDDEN'); }
function gatewayConfig_() {
  var p = PropertiesService.getScriptProperties();
  var c = {masterId:String(p.getProperty('MASTER_SPREADSHEET_ID') || '').trim(),
    audience:String(p.getProperty('SCCUSTOM_CLIENT_ID') || '').trim(),
    owner:String(p.getProperty('OWNER_EMAIL') || '').trim().toLowerCase(),
    minItems:Number(p.getProperty('MIN_ITEMS')), rawAcl:p.getProperty('BARCODE_PERMISSIONS_JSON') || '{}'};
  if(!/^[-_A-Za-z0-9]{20,150}$/.test(c.masterId) ||
     !/^\d+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(c.audience) ||
     !isCompanyEmail_(c.owner) || !Number.isSafeInteger(c.minItems) || c.minItems<1 || c.minItems>50000) deny_('NOT_CONFIGURED');
  try {c.acl=JSON.parse(c.rawAcl);}catch(e){deny_('BAD_ACL');}
  if(!c.acl || typeof c.acl!=='object' || Array.isArray(c.acl))deny_('BAD_ACL');
  return c;
}
function isCompanyEmail_(s){return typeof s==='string' && /^[^\s@]+@dhas\.com$/i.test(s);}
function activeEmail_(){
  var email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
  if(!isCompanyEmail_(email))deny_('COMPANY_SESSION_REQUIRED');
  return email;
}
function access_(c,email){
  if(!isCompanyEmail_(email))deny_('FORBIDDEN');
  if(email===c.owner)return {canRead:true,canManage:true,role:'Owner'};
  var p=Object.prototype.hasOwnProperty.call(c.acl,email)?c.acl[email]:null;
  if(!p||p.active!==true||p.barcodeRead!==true)deny_('FORBIDDEN');
  if(!['Admin','Manager','Designer','Sales','Other'].includes(p.role))deny_('BAD_ACL');
  return {canRead:true,canManage:p.role==='Admin'&&p.barcodeManage===true,role:p.role};
}
function verifyIdentity_(c,token,active,now){
  if(typeof token!=='string'||token.length<20||token.length>4096||!/^[-A-Za-z0-9_.]+$/.test(token))deny_('LOGIN_REQUIRED');
  var result=UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(token),
    {muteHttpExceptions:true,followRedirects:false});
  if(result.getResponseCode()!==200)deny_('LOGIN_REQUIRED');
  var claims;try{claims=JSON.parse(result.getContentText());}catch(e){deny_('LOGIN_REQUIRED');}
  var email=String(claims.email||'').trim().toLowerCase(),exp=Number(claims.exp)*1000,iat=Number(claims.iat)*1000;
  if(!['https://accounts.google.com','accounts.google.com'].includes(claims.iss)||
    claims.aud!==c.audience || (claims.azp&&claims.azp!==c.audience) || !claims.sub ||
    !isCompanyEmail_(email)||email!==active||claims.hd!=='dhas.com'||
    !(claims.email_verified===true||claims.email_verified==='true')||
    !Number.isFinite(exp)||exp<=now+10000||!Number.isFinite(iat)||iat>now+30000||exp-iat>7200000)deny_('LOGIN_REQUIRED');
  return {email:email,exp:Math.min(exp-5000,now+GATEWAY_SESSION_TTL*1000)};
}
function randomKey_(){return (Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'').toLowerCase();}
function digest_(s){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8)).replace(/=+$/,'');}
function validKey_(s){return typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);}
function cacheKey_(kind,key){if(!validKey_(key))deny_('LOGIN_REQUIRED');return 'BCZSSO_'+kind+'_'+digest_(key);}
function cacheGet_(kind,key){var raw=CacheService.getScriptCache().get(cacheKey_(kind,key));if(!raw)deny_('SESSION_EXPIRED');try{return JSON.parse(raw);}catch(e){deny_('SESSION_EXPIRED');}}
function cachePut_(kind,key,data,seconds){CacheService.getScriptCache().put(cacheKey_(kind,key),JSON.stringify(data),Math.max(1,Math.min(seconds,3600)));}
function checkRecord_(c,record,active,now){
  if(!record||record.email!==active||!Number.isFinite(record.exp)||record.exp<=now)deny_('SESSION_EXPIRED');
  return access_(c,active);
}
function issue_(c,request,active,now){
  var who=verifyIdentity_(c,request.idToken,active,now),access=access_(c,active),ticket=randomKey_();
  if(!validKey_(ticket))deny_('SERVICE_ERROR');
  var ticketExp=Math.min(now+GATEWAY_TICKET_TTL*1000,who.exp);
  cachePut_('ticket',ticket,{email:active,exp:ticketExp,sessionExp:who.exp},Math.ceil((ticketExp-now)/1000));
  return {ticket:ticket,expiresAt:ticketExp,sessionExpiresAt:who.exp,canManage:access.canManage,role:access.role};
}
function session_(c,request,active,now){
  var record=cacheGet_('session',request.session),access=checkRecord_(c,record,active,now);
  return {record:record,access:access};
}
function readMaster_(c,now){
  // Advanced Sheets v4 Values API honors spreadsheets.readonly; SpreadsheetApp.openById requires write scope.
  // Only the configured Master and the two required tabs/ranges may be read. No writes or API token in browser.
  var ptr;
  function normalized_(rows,width,limit){
    if(!Array.isArray(rows)||rows.length>limit||rows.some(function(row){return !Array.isArray(row)||row.length>width||row.some(function(v){return typeof v!=='string';});}))deny_('MASTER_NOT_READY');
    return rows.map(function(row){return Array.from({length:width},function(_,i){return row[i]||'';});});
  }
  try{
    var request={ranges:["'SYNC_LOG'","'PRODUCT_MASTER'!1:1"],majorDimension:'ROWS',valueRenderOption:'FORMATTED_VALUE'};
    var response=Sheets.Spreadsheets.Values.batchGet(c.masterId,request);
    if(!response||!Array.isArray(response.valueRanges)||response.valueRanges.length!==2)deny_('MASTER_NOT_READY');
    var log=normalized_(response.valueRanges[0].values||[],14,10000);
    var header=normalized_(response.valueRanges[1].values||[],24,1);
    if(log.length<2||header.length!==1)deny_('MASTER_NOT_READY');
    ptr=SCBDIRECTCore.masterPointer(log,header[0],{minItems:c.minItems,now:now});
    var result=Sheets.Spreadsheets.Values.get(c.masterId,"'PRODUCT_MASTER'!"+ptr.first+":"+ptr.last,{majorDimension:'ROWS',valueRenderOption:'FORMATTED_VALUE'});
    var raw=SCBDIRECTCore.masterValues(normalized_(result.values||[],24,ptr.rows),ptr);
    if(digest_(JSON.stringify(raw))!==ptr.hash.replace(/=+$/,''))deny_('MASTER_HASH_MISMATCH');
    var catalog=SCBDIRECTCore.masterBuild(raw,ptr);
    delete catalog.itemList;
    return catalog;
  }catch(e){if(e.gatewayCode)throw e;deny_('MASTER_NOT_READY');}
}
function redeem_(c,request,active,now){
  var cache=CacheService.getScriptCache(),lock=LockService.getScriptLock(),record,access;
  if(!lock.tryLock(3000))deny_('SERVICE_BUSY');
  try{
    record=cacheGet_('ticket',request.ticket);access=checkRecord_(c,record,active,now);
    cache.remove(cacheKey_('ticket',request.ticket)); // consume once under lock
  }finally{lock.releaseLock();}
  if(!Number.isFinite(record.sessionExp)||record.sessionExp<=now)deny_('SESSION_EXPIRED');
  // Read and verify before granting a reusable session key.
  var catalog=readMaster_(c,now),key=randomKey_(),exp=Math.min(record.sessionExp,now+GATEWAY_SESSION_TTL*1000);
  if(!validKey_(key))deny_('SERVICE_ERROR');
  cachePut_('session',key,{email:active,exp:exp},Math.ceil((exp-now)/1000));
  return {session:key,expiresAt:exp,canManage:access.canManage,catalog:catalog};
}
function refresh_(c,request,active,now){
  var s=session_(c,request,active,now);
  return {expiresAt:s.record.exp,canManage:s.access.canManage,catalog:readMaster_(c,now)};
}
function logout_(c,request,active,now){
  session_(c,request,active,now);CacheService.getScriptCache().remove(cacheKey_('session',request.session));
  return {signedOut:true};
}
function gatewayRpc(request){
  try {
    if(!request||typeof request!=='object'||Array.isArray(request))deny_('BAD_REQUEST');
    var now=Date.now(),c=gatewayConfig_(),active=activeEmail_(),data;
    // Permission is always determined server-side, never from an email, role, or source ID in the request.
    switch(request.action){
      case 'auth.ticket': data=issue_(c,request,active,now);break;
      case 'catalog.redeem': data=redeem_(c,request,active,now);break;
      case 'catalog.refresh': data=refresh_(c,request,active,now);break;
      case 'auth.logout': data=logout_(c,request,active,now);break;
      default:deny_('BAD_REQUEST');
    }
    return {ok:true,data:data};
  }catch(e){return {ok:false,error:{code:e.gatewayCode||'SERVICE_ERROR'}};} // no IDs, logs, tokens or upstream error bodies
}
