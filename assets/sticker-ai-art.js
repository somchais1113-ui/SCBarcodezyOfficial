// Translate the print-only PDF, retaining its process inks and outlining supported fonts.
const StickerAIArt = (() => {
  const identity = [1,0,0,1,0,0];
  const multiply = (a,b) => pdfjsLib.Util.transform(a,b);
  const point = (m,x,y) => [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const get = (dict,key) => dict?.lookup(PDFLib.PDFName.of(key));
  function unsupported(detail) { throw new Error(detail); }

  function glyphPath(data, matrix) {
    const rings=[]; let ring=[],x=0,y=0;
    for(let i=0;i<data.length;){
      const op=data[i++];
      if(op===4){ring.push(['Z']);continue;}
      if(op===0){if(ring.length)rings.push(ring);ring=[];}
      if(op===3){
        const qx=data[i++],qy=data[i++],ex=data[i++],ey=data[i++];
        ring.push(['C',...point(matrix,(x+2*qx)/3,(y+2*qy)/3),
          ...point(matrix,(ex+2*qx)/3,(ey+2*qy)/3),...point(matrix,ex,ey)]);
        x=ex;y=ey;continue;
      }
      if(op!==0&&op!==1&&op!==2)unsupported('รูปทรงฟอนต์');
      const cmd=[['M','L','C'][op]];
      for(let n=0;n<(op===2?3:1);n++){x=data[i++];y=data[i++];cmd.push(...point(matrix,x,y));}
      ring.push(cmd);
    }
    if(ring.length)rings.push(ring);return rings;
  }
  async function textRuns(page) {
    const list=await page.getOperatorList(),runs=[];let font;
    for(let i=0;i<list.fnArray.length;i++){
      const op=list.fnArray[i],args=list.argsArray[i];
      if(op===pdfjsLib.OPS.setFont)font=page.commonObjs.get(args[0]);
      if(op===pdfjsLib.OPS.showText)runs.push({font,glyphs:args[0]});
    }
    return runs;
  }
  async function vector(bytes) {
    const task=pdfjsLib.getDocument({data:bytes.slice(),disableFontFace:true,fontExtraProperties:true,
      isEvalSupported:false,useSystemFonts:false,useWorkerFetch:false,BinaryDataFactory:CartonPDF.Resources});
    try{
      const pg=await (await task.promise).getPage(1);
      const runs=await textRuns(pg),pdf=await PDFLib.PDFDocument.load(bytes);
      const tree=CartonPDF.analyze(pdf,pdf.getPage(0)),objects=[],spots=new Map();
      let runIndex=0;
      function walk(node,initial){
        if(!node.ops)unsupported('รูปภาพภายใน PDF');
        let s={...initial},stack=[],rings=[],ring=[],last=null,pendingClip=false;
        let lineMatrix=identity,textMatrix=identity;
        const reset=()=>{rings=[];ring=[];last=null;};
        function addRing(){if(ring.length){rings.push(ring);ring=[];}}
        function addPath(op,args){
          const cmd=[op];for(let i=0;i<args.length;i+=2)cmd.push(...point(s.m,args[i],args[i+1]));
          ring.push(cmd);if(args.length)last=cmd.slice(-2);
        }
        function emit(paths,paint,even=false){
          if(!paths.length)return;
          const stroking=paint.includes('S');
          const sx=Math.hypot(s.m[0],s.m[1]),sy=Math.hypot(s.m[2],s.m[3]);
          if(stroking&&(Math.abs(sx-sy)>1e-5*Math.max(sx,sy)||Math.abs(s.m[0]*s.m[2]+s.m[1]*s.m[3])>1e-5*sx*sy))
            unsupported('สโตรกที่ยืดต่างสัดส่วน');
          objects.push({paths,paint,even,fill:s.fill,stroke:s.stroke,width:s.width*sx,
            cap:s.cap,join:s.join,miter:s.miter,clips:s.clips,fillOP:s.fillOP,strokeOP:s.strokeOP,
            dash:s.dash.map(v=>v*sx),phase:s.phase*sx});
        }
        for(const cmd of node.ops){
          const {op,args}=cmd,v=args.map(Number);
          switch(op){
            case 'q': stack.push({...s});break;
            case 'Q': s=stack.pop();if(!s)unsupported('สถานะ PDF');break;
            case 'cm':s.m=multiply(s.m,v);break;
            case 'rg':case 'RG':case 'k':case 'K':case 'g':case 'G':{
              const fill=op===op.toLowerCase();
              s[fill?'fill':'stroke']={op:({rg:'Xa',k:'k',g:'g'})[op.toLowerCase()],v};break;
            }
            case 'cs':case 'CS':s[op==='cs'?'fc':'sc']=args[0];break;
            case 'scn':case 'SCN':case 'sc':case 'SC':{
              const fill=op===op.toLowerCase(),space=s[fill?'fc':'sc'];
              const process={'/DeviceRGB':'Xa','/DeviceCMYK':'k','/DeviceGray':'g'}[space];
              let color;
              if(process)color={op:process,v};
              else{
                const cs=space&&get(get(node.resources,'ColorSpace'),space.slice(1));
                if(!cs||String(cs.get?.(0))!=='/Separation'||String(cs.get(2))!=='/DeviceCMYK')unsupported('โปรไฟล์สีหรือ Pattern');
                const fn=cs.lookup(3),c0=get(fn,'C0')?.asArray().map(Number),c1=get(fn,'C1')?.asArray().map(Number);
                if(Number(get(fn,'FunctionType'))!==2||Number(get(fn,'N'))!==1||!c0?.every(x=>x===0)||c1?.length!==4)unsupported('ฟังก์ชันสี Spot');
                const name=cs.lookup(1).decodeText();if(!/^[ -~]+$/.test(name))unsupported('ชื่อ Spot');
                color={op:'x',v:c1,name,tint:1-v[0]};spots.set(name,c1);
              }
              s[fill?'fill':'stroke']=color;break;
            }
            case 'gs':{
              const gs=get(get(node.resources,'ExtGState'),args[0].slice(1));
              for(const key of gs.keys()){
                const name=key.decodeText(),value=gs.lookup(key);
                if(name==='Type'||(name==='ca'||name==='CA')&&Number(value)===1||
                   name==='BM'&&String(value)==='/Normal'||name==='SMask'&&String(value)==='/None'||name==='OPM')continue;
                if(name==='OP'||name==='op'){s[name==='OP'?'strokeOP':'fillOP']=String(value)==='true';continue;}
                unsupported('เอฟเฟกต์หรือความโปร่งใส');
              }break;
            }
            case 'w':s.width=v[0];break;case 'J':s.cap=v[0];break;case 'j':s.join=v[0];break;case 'M':s.miter=v[0];break;
            case 'd':s.dash=args[0].slice(1,-1).trim().split(/\s+/).filter(Boolean).map(Number);s.phase=v[1];break;
            case 'm':addRing();addPath('M',v);break;case 'l':addPath('L',v);break;case 'c':addPath('C',v);break;
            case 'v':ring.push(['C',...last,...point(s.m,v[0],v[1]),...point(s.m,v[2],v[3])]);last=ring[ring.length-1].slice(-2);break;
            case 'y':addPath('C',[...v,v[2],v[3]]);break;
            case 'h':if(ring.length&&ring[ring.length-1][0]!=='Z')ring.push(['Z']);break;
            case 're':{addRing();const [x,y,w,h]=v;for(const [i,p] of [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].entries())addPath(i?'L':'M',p);ring.push(['Z']);break;}
            case 'W':case 'W*':pendingClip=op;break;
            case 'n':case 's':case 'S':case 'f':case 'F':case 'f*':case 'B':case 'b':case 'B*':case 'b*':{
              if(['s','b','b*'].includes(op))ring.push(['Z']);addRing();
              if(op!=='n')emit(rings,/[bB]/.test(op)?'FS':/[sS]/.test(op)?'S':'F',op.endsWith('*'));
              if(pendingClip){s.clips=[...s.clips,{paths:rings,even:pendingClip==='W*'}];pendingClip=false;}
              reset();break;
            }
            case 'Do':{
              if(!cmd.child)unsupported('ภาพฝังใน PDF');
              const dict=node.forms.get(args[0]).source.dict;
              const m=multiply(s.m,get(dict,'Matrix')?.asArray().map(Number)||identity),box=get(dict,'BBox')?.asArray().map(Number);
              const clips=box?[...s.clips,{paths:[boxPath(box,m)],even:false}]:s.clips;
              walk(cmd.child,{...s,m,clips});break;
            }
            case 'BT':lineMatrix=textMatrix=identity;break;case 'ET':break;
            case 'Tf':s.size=v[1];break;case 'Tm':lineMatrix=textMatrix=v;break;
            case 'Td':case 'TD':if(op==='TD')s.leading=-v[1];lineMatrix=textMatrix=multiply(lineMatrix,[1,0,0,1,...v]);break;
            case 'T*':lineMatrix=textMatrix=multiply(lineMatrix,[1,0,0,1,0,-s.leading]);break;
            case 'TL':s.leading=v[0];break;case 'Tc':s.char=v[0];break;case 'Tw':s.word=v[0];break;
            case 'Tz':s.scale=v[0]/100;break;case 'Ts':s.rise=v[0];break;case 'Tr':s.tr=v[0];break;
            case 'TJ':case 'Tj':{
              const run=runs[runIndex++];if(!run||run.font.vertical||run.font.isType3Font||![0,3].includes(s.tr))unsupported('รูปแบบข้อความ');
              let advance=0;
              for(const g of run.glyphs){
                if(typeof g==='number'){advance-=g*s.size/1000;continue;}
                const id=run.font.loadedName+'_path_'+g.fontChar;
                if(g.accent||!pg.commonObjs.has(id))unsupported('เส้น Outline ของฟอนต์');
                const data=pg.commonObjs.get(id).path;
                if(s.tr!==3&&data?.length){
                  const matrix=multiply(multiply(s.m,textMatrix),[s.size*s.scale,0,0,s.size,advance*s.scale,s.rise]);
                  emit(glyphPath(data,matrix),'F');
                }
                advance+=g.width*s.size/1000+s.char+(g.isSpace?s.word:0);
              }
              textMatrix=multiply(textMatrix,[1,0,0,1,advance*s.scale,0]);break;
            }
            case 'i':case 'ri':case 'BMC':case 'BDC':case 'EMC':break;
            default:unsupported('คำสั่ง PDF '+op);
          }
        }
      }
      const black={op:'g',v:[0]};
      walk(tree,{m:identity,fill:black,stroke:black,width:1,cap:0,join:0,miter:10,dash:[],phase:0,clips:[],
        size:12,char:0,word:0,scale:1,rise:0,tr:0,leading:0,fillOP:false,strokeOP:false});
      if(runIndex!==runs.length||!objects.length)unsupported('จำนวนวัตถุหรือข้อความ');
      return {objects,spots,width:pg.view[2]-pg.view[0],height:pg.view[3]-pg.view[1]};
    }finally{await task.destroy();}
  }
  function boxPath([l,b,r,t],m=identity){
    return [['M',...point(m,l,b)],['L',...point(m,r,b)],['L',...point(m,r,t)],['L',...point(m,l,t)],['Z']];
  }
  return {vector,boxPath};
})();
