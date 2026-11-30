'use strict';
function makeDetector(){
 const normalized=s=>String(s||"").toLowerCase().replace(/[\s_-]+/g,"");
 const isCutName=s=>/^(?:aw)?(?:dicut|diecut|cutcontour)(?:100)?$/.test(normalized(s))||/ไดคัท/.test(s||"");
 const isGraphicName=s=>/^(?:aw)?(?:artwork|graphic)$/.test(normalized(s));
 // Exact red, with a small tolerance for PDF decimal rounding. No hue-based guessing.
 const close=(a,b)=>Math.abs(a-b)<=.005;
 function red(space,values){
  const v=values.map(Number);if(v.some(x=>!Number.isFinite(x)))return false;
  return space==="DeviceRGB"&&v.length===3&&close(v[0],1)&&close(v[1],0)&&close(v[2],0)||
   space==="DeviceCMYK"&&v.length===4&&close(v[0],0)&&close(v[1],1)&&close(v[2],1)&&close(v[3],0);
 }
 function candidates(model,resolveSpace=(_,name)=>name,safeState=()=>false){
  const result=new Set(),graphic=new Set(model.layers.filter(l=>isGraphicName(l.label)).map(l=>l.id));
  function walk(tree,initial){
   if(!tree.ops)return;
   let state={...initial},stack=[],sub=false,closed=true,allClosed=true,segments=0,any=false,clip=false;
   const reset=()=>{sub=false;closed=true;allClosed=true;segments=0;any=false;clip=false};
   for(const c of tree.ops){
    const op=c.op,a=c.args||[];
    if(op==="q")stack.push({...state});
    else if(op==="Q")state=stack.pop()||{...initial};
    else if(op==="RG"||op==="K"||op==="G"){state.space={RG:"DeviceRGB",K:"DeviceCMYK",G:"DeviceGray"}[op];state.red=red(state.space,a)}
    else if(op==="CS"){const name=String(a[0]||"").replace(/^\//,"");state.space=resolveSpace(tree,name);state.red=false}
    else if(op==="SC"||op==="SCN")state.red=red(state.space,a);
    else if(op==="d")state.dashed=String(a[0]||"").replace(/\s/g,"")!=="[]";
    else if(op==="gs"&&!safeState(tree,String(a[0]||"").replace(/^\//,"")))state.uncertain=true; // unknown opacity/soft mask: require explicit layer instead
    if(c.child)walk(c.child,state);
    if(op==="m"){if(sub&&!closed)allClosed=false;sub=true;closed=false;segments=0;any=true;}
    else if(op==="l"||op==="c"||op==="v"||op==="y"){if(sub)segments++;}
    else if(op==="re"){if(sub&&!closed)allClosed=false;sub=true;closed=true;segments=4;any=true;}
    else if(op==="h"){if(sub){if(segments<1)allClosed=false;closed=true;}}
    else if(op==="W"||op==="W*")clip=true;
    if(c.entry&&(op==="S"||op==="s")&&state.red&&!state.dashed&&!state.uncertain&&!clip&&any&&allClosed&&segments>0&&(closed||op==="s")&&!c.entry.tags.some(t=>graphic.has(t)))result.add(c.entry);
    if(c.path||op==="n"||/^(?:S|s|f|F|f\*|B|B\*|b|b\*)$/.test(op))reset();
   }
  }
  walk(model,{space:"DeviceGray",red:false,dashed:false,uncertain:false});
  return [...result];
 }
 function tagRed(model,resolveSpace,safeState){
  const entries=candidates(model,resolveSpace,safeState);
  if(!entries.length)return null;
  const id="smart-red";
  entries.forEach(e=>{if(!e.tags.includes(id))e.tags.push(id)});
  const layer={id,label:"ตรวจพบ Stroke สีแดง · "+entries.length+" Path object(s)"};
  if(!model.layers.some(l=>l.id===id))model.layers.push(layer);
  return layer;
 }
 function preferred(model){
  const named=model.layers.filter(l=>isCutName(l.label)&&!l.id.startsWith("spot")&&l.id!=="smart-red");
  if(named.length>1){
   const ids=new Set(named.map(l=>l.id)),id="smart-named";
   model.entries.filter(e=>e.tags.some(t=>ids.has(t))).forEach(e=>{if(!e.tags.includes(id))e.tags.push(id)});
   if(!model.layers.some(l=>l.id===id))model.layers.push({id,label:"Aw-Dicut · รวม "+named.length+" Layers"});
   return id;
  }
  return named[0]?.id||model.layers.find(l=>l.id.startsWith("spot"))?.id||model.layers.find(l=>l.id==="smart-red")?.id||"";
 }
 return {isCutName,isGraphicName,red,candidates,tagRed,preferred};
}
const StickerDiecut=makeDetector();
if(typeof module!=='undefined'&&module.exports)module.exports=StickerDiecut;
