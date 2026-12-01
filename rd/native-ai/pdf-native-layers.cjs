'use strict';
function nativeLayerWriter(P, ops, decoded) {
 const key=P.PDFName.of,get=(d,k)=>d?.lookup(key(k)),num=x=>{const v=Number(x);if(!Number.isFinite(v))throw Error("Nonfinite operand");return v},nums=a=>a.map(num),fmt=x=>String(+x.toFixed(8)),line=(a,op)=>a.map(fmt).join(" ")+" "+op;
 const mat=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const identity=[1,0,0,1,0,0],clone=s=>({...s,m:s.m.slice(),fill:s.fill.slice(),stroke:s.stroke.slice(),clip:s.clip.slice()});
 const rect=(m,x,y,w,h)=>[line(point(m,x,y),"m"),line(point(m,x+w,y),"L"),line(point(m,x+w,y+h),"L"),line(point(m,x,y+h),"L")];
 const name=s=>{if(!/^[\x20-\x7e]{1,100}$/.test(s)||/[()\\]/.test(s))throw Error("Unsupported spot name");return "("+s+")"};
 const asNums=a=>a.asArray().map(x=>x.asNumber());
 async function write(bytes){
  const doc=await P.PDFDocument.load(bytes);if(doc.getPageCount()!==1)throw Error("One sheet required");const page=doc.getPage(0),ctx=doc.context,size=page.getWidth(),h=page.getHeight();
  if(Math.abs(size-1000*72/25.4)>.01||Math.abs(h-size)>.01||page.getRotation().angle!==0)throw Error("Unexpected sheet geometry");
  const layers={"Aw-Graphic":[],"Aw-Dicut_100":[]},counts={"Aw-Graphic":0,"Aw-Dicut_100":0};let spot=null,visited=0;
  const fail=op=>{throw Error("Unsupported native conversion: "+op)};
  function walk(content,res,initial,active,depth=0){
   if(depth>24)fail("nested form depth");let s=clone(initial),stack=[],path=[],closed=false,clip=null,scopes=[],current=null,start=null;
   function reset(){path=[];closed=false;clip=null;current=null;start=null}
   function segment(v,op){path.push(line(v,op));}
   function endPath(op){
    if(clip){if(!closed||path.filter(x=>x.endsWith(" m")).length!==1)fail("compound/open clipping mask");s.clip.push({path:[...path],rule:clip});}
    if(op==="n"){reset();return}
    const target=active;if(!target||!(target in layers))fail("unassigned artwork");
    if(!path.length||path.filter(x=>x.endsWith(" m")).length!==1)fail("compound path");
    const fill=/^[fFbB]/.test(op),stroke=/^[sSbB]/.test(op),close=closed||/^[fsb]/.test(op);
    if(target==="Aw-Dicut_100"&&(!stroke||fill||!close||!s.knife||!s.over||s.tint!==1))fail("invalid cut stroke");
    if(target==="Aw-Graphic"&&s.knife)fail("spot color in artwork");
    const sx0=Math.hypot(s.m[0],s.m[1]);
    let clips=s.clip;
    if(target==="Aw-Dicut_100"){
     // Avoid any extra clipping objects on the cutter layer. Only discard a clip
     // if it is a rectangular enclosure of the complete stroked Bezier hull.
     const points=path.flatMap(l=>{const a=l.split(" ").slice(0,-1).map(Number);const p=[];for(let i=0;i<a.length;i+=2)p.push([a[i],a[i+1]]);return p;});
     let joinFactor=1;
     if(s.join===0){
      // Compute actual miter ratio from adjacent segment tangents.
      const seg=path.map(l=>({op:l.split(" ").at(-1),v:l.split(" ").slice(0,-1).map(Number)}));
      const vectors=[];let prev=seg[0].v;
      for(const z of seg.slice(1)){const end=z.v.slice(-2),a=z.op==="C"?z.v.slice(0,2):end,b=z.op==="C"?z.v.slice(2,4):prev;
       vectors.push({incoming:[a[0]-prev[0],a[1]-prev[1]],outgoing:[end[0]-b[0],end[1]-b[1]]});prev=end;}
      const first=seg[0].v;if(Math.hypot(prev[0]-first[0],prev[1]-first[1])>1e-6){const v=[first[0]-prev[0],first[1]-prev[1]];vectors.push({incoming:v,outgoing:v});}
      for(let i=0;i<vectors.length;i++){const a=vectors[i].outgoing,b=vectors[(i+1)%vectors.length].incoming,la=Math.hypot(...a),lb=Math.hypot(...b);if(la<1e-9||lb<1e-9)fail("degenerate cut tangent");
       const dot=Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1])/(la*lb)));const ratio=1/Math.sqrt(Math.max(1e-12,(1+dot)/2));joinFactor=Math.max(joinFactor,ratio<=s.miter?ratio:1);}
     }
     const margin=s.width*sx0/2*joinFactor;
     for(const c of clips){
      if(c.path.length!==4)fail("nonrectangular cut clip");
      const p=c.path.map(l=>l.split(" ").slice(0,-1).map(Number));
      if(p.some((v,i)=>v.length!==2||!v.every(Number.isFinite)||!(v[0]===p[(i+1)%4][0]||v[1]===p[(i+1)%4][1])))fail("nonrectangular cut clip");
      const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]),l=Math.min(...xs),r=Math.max(...xs),bot=Math.min(...ys),top=Math.max(...ys);
      // Curves or miter joins can extend beyond the nominal box. Conservatively
      // reject uncertain clipping instead of removing an effective clip.
      if(points.some(([x,y])=>x<l+margin-1e-5||x>r-margin+1e-5||y<bot+margin-1e-5||y>top-margin+1e-5))fail("cut clip may affect geometry");
     }
     clips=[];
    }
    let out=[];for(const c of clips)out.push("q");
    const color=(v,upper)=>line(v,v.length===4?(upper?"K":"k"):(upper?"G":"g"));
    out.push("0 A","0 Xw","0 O",s.over?"1 R":"0 R",color(s.fill,false),s.knife?"0 1 0 0 "+name(s.knife)+" 0 0 XX":color(s.stroke,true));
    const sx=Math.hypot(s.m[0],s.m[1]),sy=Math.hypot(s.m[2],s.m[3]);
    if(stroke&&(Math.abs(sx-sy)>1e-5||Math.abs(s.m[0]*s.m[2]+s.m[1]*s.m[3])>1e-5||s.width<=0))fail("nonuniform or hairline stroke");
    out.push(`${s.cap} J ${s.join} j ${fmt(s.width*sx)} w ${fmt(s.miter)} M [] 0 d`,`${op.endsWith("*")?1:0} XR`,...path);
    out.push(fill&&stroke?(close?"b":"B"):fill?"f":close?"s":"S");
    for(const c of [...clips].reverse())out.push(c.rule==="W*"?"1 XR":"0 XR",...c.path,"W","n","Q");
    layers[target].push(...out);counts[target]++;if(++visited>100000)fail("too many paths");reset();
   }
   for(const {op,args} of ops(content)){
    const v=()=>nums(args),p=(x,y)=>point(s.m,x,y);
    switch(op){
     case "q":stack.push(clone(s));break;case "Q":if(!stack.length)fail("unbalanced Q");s=stack.pop();break;
     case "cm":s.m=mat(s.m,v());break;
     case "BDC":{scopes.push(active);if(args[0]==="/OC"){const o=get(get(res,"Properties"),args[1]?.slice(1));const n=get(o,"Name")?.decodeText();if(!(n in layers))fail("unknown layer");active=n;}break;}
     case "BMC":scopes.push(active);break;case "EMC":if(!scopes.length)fail("unbalanced EMC");active=scopes.pop();break;
     case "Do":{const form=get(get(res,"XObject"),args[0]?.slice(1));if(String(get(form?.dict,"Subtype"))!=="/Form")fail("image or unsupported XObject");if(get(form.dict,"Group"))fail("transparency group");const state=clone(s),m=get(form.dict,"Matrix");state.m=mat(state.m,m?asNums(m):identity);const [x,y,x2,y2]=asNums(get(form.dict,"BBox"));state.clip.push({path:rect(state.m,x,y,x2-x,y2-y),rule:"W"});walk(decoded(form),get(form.dict,"Resources")||res,state,active,depth+1);break;}
     case "k":case "g":s.fill=v();break;case "K":case "G":s.stroke=v();s.knife=null;break;
     case "CS":{const col=get(get(res,"ColorSpace"),args[0]?.slice(1));if(!col||String(col.get(0))!=="/Separation"||String(col.get(2))!=="/DeviceCMYK")fail("color space");const fn=col.lookup(3);if(String(get(fn,"FunctionType"))!=="2"||asNums(get(fn,"C0")).join(",")!=="0,0,0,0"||asNums(get(fn,"C1")).join(",")!=="0,1,0,0"||String(get(fn,"N"))!=="1")fail("nonstandard spot");s.knife=col.lookup(1).decodeText();name(s.knife);if(spot&&spot!==s.knife)fail("multiple spots");spot=s.knife;s.tint=0;break;}
     case "SCN":case "SC":if(!s.knife||args.length!==1)fail("stroke space");s.tint=num(args[0]);break;
     case "gs":{const g=get(get(res,"ExtGState"),args[0]?.slice(1));if(!g||g.keys().some(k=>!["/Type","/OP","/op","/OPM"].includes(String(k)))||String(get(g,"op"))!=="false"||String(get(g,"OPM"))!=="1")fail("graphics state");s.over=String(get(g,"OP"))==="true";break;}
     case "w":s.width=v()[0];break;case "J":s.cap=v()[0];break;case "j":s.join=v()[0];break;case "M":s.miter=v()[0];break;case "d":if(args[0]!=="[]"||num(args[1])!==0)fail("dash");break;
     case "m":if(path.length)fail("compound path");current=start=p(...v());segment(current,"m");break;
     case "l":if(!current)fail("path without start");current=p(...v());segment(current,"L");break;
     case "c":{if(!current)fail("curve without start");const a=v();current=p(a[4],a[5]);segment([...p(a[0],a[1]),...p(a[2],a[3]),...current],"C");break;}
     case "v":case "y":{if(!current)fail("curve without start");const a=v(),end=p(a[2],a[3]);segment(op==="v"?[...current,...p(a[0],a[1]),...end]:[...p(a[0],a[1]),...end,...end],"C");current=end;break;}
     case "h":closed=true;current=start;break;case "re":if(path.length)fail("compound rect");path=rect(s.m,...v());closed=true;break;
     case "W":case "W*":clip=op;break;
     case "n":case "f":case "F":case "f*":case "S":case "s":case "B":case "B*":case "b":case "b*":endPath(op);break;
     default:fail(op);
    }
   }
   if(stack.length||scopes.length||path.length)fail("unfinished graphics state");
  }
  const stream=page.node.Contents(),content=(stream instanceof P.PDFArray?stream.asArray().map(x=>ctx.lookup(x)):[stream]).map(decoded).join("\n");
  // Native AI coordinates use the same x as the PDF and y relative to the sheet top.
  walk(content,page.node.Resources(),{m:[1,0,0,1,0,-h],fill:[0,0,0,1],stroke:[0,0,0,1],clip:[],knife:null,over:false,tint:0,width:1,cap:0,join:0,miter:10},null);
  if(!counts["Aw-Graphic"]||!counts["Aw-Dicut_100"]||!spot)fail("missing artwork or cut layer");
  const n=fmt(size),header=["%!PS-Adobe-3.0 ","%%Creator: Adobe Illustrator(R) 24.0","%%AI8_CreatorVersion: 30.0.0","%%Title: (SC Barcodezy native layer test)",`%%BoundingBox: 0 -${Math.ceil(h)} ${Math.ceil(size)} 0`,`%%HiResBoundingBox: 0 -${n} ${n} 0`,"%%DocumentProcessColors: Cyan Magenta Yellow Black","%%DocumentCustomColors: "+name(spot),"%%CMYKCustomColor: 0 1 0 0 "+name(spot),"%AI5_FileFormat 14.0","%AI12_BuildNumber: 7","%AI3_ColorUsage: Color","%AI7_ImageSettings: 0",`%AI3_Cropmarks: 0 -${n} ${n} 0`,"%AI3_DocumentPreview: None","%AI5_ArtSize: 14400 14400","%AI5_RulerUnits: 4","%AI24_LargeCanvasScale: 1","%AI9_ColorModel: 2","%AI5_ArtFlags: 0 0 0 1 0 0 1 0 0","%AI5_TargetResolution: 800","%AI5_NumLayers: 2","%AI5_OpenViewLayers: 77","%%EndComments"].join("\r")+"\r";
  const setup=["%%BeginProlog","%%EndProlog","%%BeginSetup","%AI9_BeginDocumentData","%_/Document :","%_/Dictionary :","%_/Array :","%_/Dictionary :","%_0 /Int (DisplayMark) ,","%_0 0 /RealPointRelToROrigin","%_ (PositionPoint1) ,","%_(Sheet 1) /UnicodeString (Name) ,",`%_${n} -${n} /RealPointRelToROrigin`,"%_ (PositionPoint2) ,","%_1 /Real (PAR) ,","%_0 /Bool (IsArtboardLocked) ,","%_0 /Bool (IsArtboardDefaultName) ,","%_0 /Bool (IsArtboardSelected) ,","%_; ,","%_; (ArtboardArray) ,","%_0 /Int (CropAreaActive) ,","%_; /Recorded ,","%_;","%AI9_EndDocumentData","%%EndSetup"];
  const layer=(id,lb)=>["%AI5_BeginLayer",lb,`(${id}) Ln`,"0 AE",...layers[id],"LB","%AI5_EndLayer--"];
  const native=header+[...setup,...layer("Aw-Graphic","1 1 1 1 0 0 1 0 79 128 255 0 50 0 Lb"),...layer("Aw-Dicut_100","1 1 1 1 0 0 1 1 255 79 79 0 50 0 Lb"),"%%PageTrailer","gsave annotatepage grestore showpage","%%Trailer","%%EOF"].join("\r")+"\r";
  const ascii=s=>Uint8Array.from(s,c=>c.charCodeAt(0)),tag=ascii("%AI12_CompressedData"),compressed=ctx.flateStream(native).contents,payload=new Uint8Array(tag.length+compressed.length);payload.set(tag);payload.set(compressed,tag.length);
  const reg=o=>ctx.register(ctx.obj(o)),meta=ctx.register(ctx.stream(ascii(header))),priv={AIMetaData:meta,ContainerVersion:12,CreatorVersion:30,RoundtripStreamType:1,RoundtripVersion:24};
  let i=0;for(let p=0;p<payload.length;p+=65536)priv["AIPrivateData"+(++i)]=ctx.register(ctx.stream(payload.subarray(p,p+65536)));priv.NumBlock=i;
  const date=P.PDFString.of("D:20261201000000Z");
  page.node.set(key("PieceInfo"),ctx.obj({Illustrator:reg({LastModified:date,Private:reg(priv)})}));page.node.set(key("LastModified"),date);
  return {bytes:await doc.save({useObjectStreams:false}),counts,native};
 }
 return {write};
}
module.exports={nativeLayerWriter};
