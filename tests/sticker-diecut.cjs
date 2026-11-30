'use strict';
function detectorTests(D){
 let n=0;const assert=(ok,label)=>{if(!ok)throw Error(label);n++};
 const cmd=(op,...args)=>({op,args:args.map(String)});
 const entry=(id,tags=[])=>({id,tags});
 const paint=(e,op="S")=>({...cmd(op),entry:e,path:true});
 const rect=()=>cmd("re",0,0,20,10);
 const model=(ops,entries=[],layers=[])=>({ops,entries,layers});
 const a=entry("a"),b=entry("b"),c=entry("c"),d=entry("d"),e=entry("e"),f=entry("f"),g=entry("g"),h=entry("h",["art"]),i=entry("i");
 const m=model([cmd("RG",1,0,0),rect(),paint(a),rect(),paint(b,"B"),cmd("m",0,0),cmd("l",10,10),paint(c),cmd("q"),cmd("K",0,1,1,0),rect(),paint(d),cmd("Q"),rect(),paint(e),cmd("RG",.8,0,0),rect(),paint(f),cmd("RG",1,0,0),rect(),cmd("W"),paint(g),rect(),paint(h),cmd("m",0,0),cmd("l",4,0),cmd("c",5,1,5,4,0,0),cmd("h"),paint(i)],[a,b,c,d,e,f,g,h,i],[{id:"art",label:"Aw-Graphic"}]);
 assert(D.candidates(m).map(x=>x.id).join(",")==="a,d,e,i","red strokes, no fill/open/clip/graphic");
 assert(D.tagRed(m).id==="smart-red"&&D.preferred(m)==="smart-red","fallback selection");
 assert(!b.tags.includes("smart-red")&&!h.tags.includes("smart-red"),"print retained");
 const x=entry("x"),y=entry("y"),z=entry("z"),j=entry("j");
 const child=model([rect(),paint(x),cmd("q"),cmd("RG",0,0,0),rect(),paint(y),cmd("Q"),rect(),paint(z)],[x,y,z]);
 const nested=model([cmd("CS","/Alias"),cmd("SC",1,0,0),{...cmd("Do","/Form"),child},rect(),paint(j)],[x,y,z,j]);
 assert(D.candidates(nested,(_,name)=>name==="Alias"?"DeviceRGB":name).map(x=>x.id).join(",")==="x,z,j","nested state and alias");
 const dashed=entry("dash"),normal=entry("normal"),unknown=entry("unknown");
 assert(D.candidates(model([cmd("RG",1,0,0),cmd("q"),cmd("d","[2 2]",0),rect(),paint(dashed),cmd("Q"),rect(),paint(normal),cmd("gs","/alpha"),rect(),paint(unknown)],[dashed,normal,unknown])).map(x=>x.id).join(",")==="normal","exclude dashed and unknown graphics state");
 assert(D.isCutName("Aw-Dicut_100")&&D.isCutName("Aw-Dicut")&&D.isCutName("Die-cut")&&D.isGraphicName("Aw-Graphic"),"layer aliases");
 const l=entry("l",["l1"]),l2=entry("l2",["l2"]),named=model([],[l,l2],[{id:"l1",label:"Aw-Dicut_100"},{id:"l2",label:"Aw-Dicut"},{id:"spot0",label:"Spot · CutContour"},{id:"smart-red",label:"red"}]);
 assert(D.preferred(named)==="smart-named"&&l.tags.includes("smart-named")&&l2.tags.includes("smart-named"),"named union over spot");
 assert(D.preferred(model([],[],[{id:"spot0",label:"Spot · CutContour"},{id:"smart-red",label:"red"}]))==="spot0","spot priority");
 assert(D.red("DeviceRGB",[".999","0",".001"])&&!D.red("DeviceCMYK",[0,1,.9,0])&&!D.red("DeviceRGB",[1,.1,0]),"color tolerance");
 const opaque=entry("opaque"),masked=entry("masked");
 assert(D.candidates(model([cmd("RG",1,0,0),cmd("gs","/Opaque"),rect(),paint(opaque),cmd("gs","/Masked"),rect(),paint(masked)],[opaque,masked]),undefined,(_,name)=>name==="Opaque").map(x=>x.id).join(",")==="opaque","allow explicitly verified opaque graphics state");
 return n;
}
console.log('Sticker die-cut detector: '+detectorTests(require('../assets/sticker-diecut.js'))+' checks passed');
