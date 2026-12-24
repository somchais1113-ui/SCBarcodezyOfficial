"""Build a self-contained Apps Script HTML payload. No company data or configuration."""
import re, gzip, base64, pathlib, hashlib
root=pathlib.Path(__file__).resolve().parents[1]
s=(root/'internal-barcode.html').read_text()
c=(root/'assets/js/internal-live.js').read_text()
c=c.replace('const $=id=>document.getElementById(id), NS="SCB_INTERNAL_V1";','const $=id=>document.getElementById(id);')
c=re.sub(r'const allowedParentDigest=.*?;\n','',c)
c=c.replace('let parentOrigin="",nonce="",state=null,summary=null,seq=0,pending=null;','let state=null,summary=null,seq=0,pending=null;')
c=c.replace('function send(type,extra={}){if(parentOrigin&&nonce)window.parent.postMessage({ns:NS,type,nonce,...extra},parentOrigin);}', '''function send(type,extra={}){
 const test=window.SCB_SYNTHETIC_TEST===true;
 const runner=google.script.run.withSuccessHandler(value=>handle(type==="lookup"?{type:"lookupResult",id:extra.id,result:value}:{type:"status",status:value})).withFailureHandler(()=>handle(type==="lookup"?{type:"lookupResult",id:extra.id,result:null}:{type:"status",status:null}));
 if(type==="lookup"){if(test)runner.internalEngineTestLookup(extra.code,extra.level,extra.choice);else runner.internalLookup(extra.code,extra.level,extra.choice);}
 else{if(test)runner.internalEngineTestStatus();else runner.internalCatalogStatus();}
}''')
c=c.replace('window.addEventListener("message",e=>{\n if(!parentOrigin||e.source!==window.parent||e.origin!==parentOrigin)return;\n const m=e.data;if(!m||m.ns!==NS||m.nonce!==nonce)return;','function handle(m){')
c=c.replace('});\n$("internalCode").addEventListener("input"','}\n$("internalCode").addEventListener("input"',1)
c=re.sub(r' if\(window.parent===window.*?parentOrigin=value;nonce=crypto.randomUUID\(\);send\("ready"\);',' if(!window.google?.script?.run)throw Error();\n send("status");',c,flags=re.S)
c=c.replace('$( "internalStatus")','$( "internalStatus")')
c=c.replace('summary=s;$("internalStatus").textContent=s.items+', 'summary=s;$("internalStatus").textContent=(window.SCB_SYNTHETIC_TEST?"TEST ONLY · ":"")+s.items+')
assert 'parentOrigin' not in c and 'postMessage' not in c and 'internalLookup' in c
(root/'internal-company/direct.js').write_text(c)
def script(m):
 path=m.group(1)
 code=c if path=='assets/js/internal-live.js' else (root/path).read_text()
 # Preserve JS literals without allowing the HTML parser to terminate a script tag.
 code=re.sub(r'</script',r'<\\/script',code,flags=re.I)
 return '<script>\n'+code+'\n</script>'
s=re.sub(r'<script src="([^"]+)"></script>',script,s)
def style(m):
 css=(root/m.group(1)).read_text()
 assert '@import' not in css and not re.search(r'url\(\s*[\'"]?https?',css)
 return '<style>\n'+css+'\n</style>'
s=re.sub(r'<link rel="stylesheet" href="([^"]+)">',style,s)
s=re.sub(r'<link rel="(?:icon|apple-touch-icon)"[^>]*>', '',s)
s=s.replace('<head>','<head><meta name="referrer" content="no-referrer"><script>window.SCB_SYNTHETIC_TEST=false;</script>',1)
from html.parser import HTMLParser
class Inspector(HTMLParser):
 def handle_starttag(self,tag,attrs):
  if tag in ('script','link'): assert not dict(attrs).get('src') and not dict(attrs).get('href'), (tag, attrs)
Inspector().feed(s)
(root/'internal-company/engine.html').write_text(s)
raw=s.encode()
gz=base64.b64encode(gzip.compress(raw,mtime=0)).decode()
lines=[gz[i:i+50000] for i in range(0,len(gz),50000)]
payload='// Generated self-contained original engine assets. No company records. SHA-256 '+hashlib.sha256(raw).hexdigest()+'\nfunction companyEngineHtml_(){return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode([\n'+',\n'.join('"'+x+'"' for x in lines)+'\n].join("")),"application/gzip","engine.html.gz")).getDataAsString("UTF-8");}\n'
(root/'internal-company/EngineData.gs.txt').write_text(payload)
print('HTML bytes',len(raw),'payload bytes',len(payload),'lines',len(lines),'digest',hashlib.sha256(raw).hexdigest())
