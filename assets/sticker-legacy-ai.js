// Native Illustrator 7 (PostScript representation). All native object coordinates are points.
const StickerLegacyAI = (() => {
  const num=n=>String(Number(n.toFixed(5)));
  const args=values=>values.map(num).join(' ');
  const str=s=>'('+s.replace(/[()\\]/g,'\\$&')+')';
  const box=StickerAIArt.boxPath;
  const prolog=`%%BeginProlog
/AI7Sticker 100 dict def AI7Sticker begin
/m /moveto load def /L /lineto load def /C /curveto load def
/q /gsave load def /Q /grestore load def /u {} def /U {} def
/Lb {10 {pop} repeat} def /Ln {pop} def /LB {} def
/J /setlinecap load def /j /setlinejoin load def /w /setlinewidth load def
/M /setmiterlimit load def /d /setdash load def
/O {/fo exch 1 eq def} def /R {/so exch 1 eq def} def /XR {/even exch 1 eq def} def
/g {1 array astore /fa exch def /ft /setgray load def} def
/G {1 array astore /sa exch def /st /setgray load def} def
/k {4 array astore /fa exch def /ft /setcmykcolor load def} def
/K {4 array astore /sa exch def /st /setcmykcolor load def} def
/Xa {3 array astore /fa exch def /ft /setrgbcolor load def} def
/XA {3 array astore /sa exch def /st /setrgbcolor load def} def
/spot {8 dict begin /t exch def /nm exch cvn def /k0 exch def /y0 exch def /m0 exch def /c0 exch def
[/Separation nm /DeviceCMYK [/dup load c0 /mul load /exch load /dup load m0 /mul load /exch load /dup load y0 /mul load /exch load k0 /mul load] cvx] setcolorspace 1 t sub setcolor end} def
/x {6 array astore /fa exch def /ft /spot load def} def
/X {6 array astore /sa exch def /st /spot load def} def
/compound false def /even false def /fo false def /so false def 0 g 0 G
/fillpaint {fa aload pop ft fo setoverprint even {eofill}{fill}ifelse} def
/strokepaint {sa aload pop st so setoverprint stroke} def
/F {compound {/last /F load def}{fillpaint}ifelse} def /f {closepath F} def
/S {compound {/last /S load def}{strokepaint}ifelse} def /s {closepath S} def
/B {compound {/last /B load def}{gsave fillpaint grestore strokepaint}ifelse} def /b {closepath B} def
/H {} def /h /closepath load def /N {compound {/last /N load def}{newpath}ifelse} def /n {closepath N} def
/W {compound {/isclip true def}{even {eoclip}{clip}ifelse}ifelse} def
/*u {/compound true def /isclip false def /last {} def} def
/*U {/compound false def isclip {even {eoclip}{clip}ifelse newpath}{last}ifelse} def
/XI {16 dict begin 4 {pop} repeat /nc exch def /bits exch def /ih exch def /iw exch def
4 {pop} repeat /mat exch def gsave mat concat iw ih scale
/readpixels { {currentfile 256 string readline not {stop}if dup length 1 gt {exit}if pop}loop
dup length 1 add string dup 0 60 put dup 2 index length 62 put dup 1 4 -1 roll dup length 1 sub 1 exch getinterval putinterval token pop exch pop}def
iw ih bits [iw 0 0 ih neg 0 ih] {readpixels} false nc colorimage grestore end} def
%%EndProlog
%%BeginSetup
%%EndSetup
%%Page: 1 1
`;
  function layer(name,color){return '%AI5_BeginLayer\n1 1 1 1 0 0 '+color+' Lb\n'+str(name)+' Ln\n';}
  const endLayer='LB\n%AI5_EndLayer--\n';
  function path(rings,map,paint,mask=false) {
    const result=[];
    if(rings.length>1)result.push('*u');
    for(const ring of rings){
      let start, end, closed=false;
      function closeEdge(){
        // Native AI stores the last straight edge back to the first anchor explicitly.
        // Compare the point strings at output precision so a closing cubic is never doubled.
        if(start!==undefined && end!==start)result.push(start+' L');
        end=start;
        closed=true;
      }
      for(const [op,...coords] of ring){
        if(op==='Z'){closeEdge();continue;}
        const pts=[];
        for(let i=0;i<coords.length;i+=2)pts.push(...map(coords[i],coords[i+1]));
        end=args(pts.slice(-2));
        if(op==='M')start=end;
        closed=false;
        result.push(args(pts)+' '+(op==='M'?'m':op));
      }
      if(mask)closeEdge();
      if(mask)result.push('h','W','n');
      else result.push(closed?paint.toLowerCase():paint);
    }
    if(rings.length>1)result.push('*U');
    return result.join('\n')+'\n';
  }
  function ink(c,stroke){
    return args(c.v)+(c.name?' '+str(c.name)+' '+num(c.tint):'')+' '+(stroke?c.op.toUpperCase():c.op)+'\n';
  }
  function artwork(v,j,place){
    const [ax,ay,aw,ah]=j.art,sx=aw/v.width,sy=ah/v.height;
    const map=(x,y)=>place(ax+x*sx,ay+ah-y*sy);
    let content='',active=[],style='';
    for(const obj of v.objects){
      let shared=0;
      while(shared<active.length&&shared<obj.clips.length&&active[shared]===obj.clips[shared])shared++;
      content+='Q\n'.repeat(active.length-shared);
      for(const c of obj.clips.slice(shared))content+='q\n'+Number(c.even)+' XR\n'+path(c.paths,map,'N',true);
      if(shared!==active.length||shared!==obj.clips.length)style='';
      active=obj.clips;
      let next=Number(obj.even)+' XR\n';
      if(obj.paint.includes('F'))next+=ink(obj.fill,false)+Number(obj.fillOP)+' O\n';
      if(obj.paint.includes('S')){
        const factor=sx*K;
        next+=ink(obj.stroke,true)+Number(obj.strokeOP)+' R\n'+num(obj.width*factor)+' w '+obj.cap+' J '+obj.join+' j '+num(obj.miter)+' M ['+args(obj.dash.map(v=>v*factor))+'] '+num(obj.phase*factor)+' d\n';
      }
      if(style!==next){content+=next;style=next;}
      content+=path(obj.paths,map,obj.paint==='FS'?'B':obj.paint);
    }
    return content+'Q\n'.repeat(active.length);
  }
  // Recovered V2.4.9 raster tile workflow. It crops to the same production
  // bounds as the preview, uses at most 300 ppi, and emits a native XI image.
  // Do not rasterize PDF/vector inputs or flatten partial alpha to white.
  function pngInfo(bytes){
    const u=new Uint8Array(bytes),d=new DataView(u.buffer,u.byteOffset,u.byteLength);
    if(u.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>u[i]===v))throw Error('ไม่ใช่ PNG');
    const width=d.getUint32(16),height=d.getUint32(20),bits=u[24],chunks=new Set();let density=null,end=false;
    if(!width||!height)throw Error('ขนาด PNG ไม่ถูกต้อง');
    for(let i=8;i+12<=u.length;){
      const n=d.getUint32(i),kind=String.fromCharCode(...u.subarray(i+4,i+8));
      if(n>u.length-i-12)throw Error('โครงสร้าง PNG ไม่สมบูรณ์');
      chunks.add(kind);
      if(kind==='pHYs'&&n===9&&u[i+16]===1){
        const x=d.getUint32(i+8),y=d.getUint32(i+12);
        if(x&&y)density={x,y,widthMM:width*1000/x,heightMM:height*1000/y};
      }
      if(kind==='IEND'){end=true;break;}i+=n+12;
    }
    if(!end)throw Error('PNG ไม่สมบูรณ์');
    return {width,height,bits,chunks,density};
  }
  function pngSize(bytes){
    const {density}=pngInfo(bytes);
    // The stable layout assumes square pixels. Do not infer physical size
    // from unknown-unit metadata or silently distort non-square pixels.
    if(!density||Math.abs(density.x-density.y)>Math.max(density.x,density.y)*.001)return null;
    if([density.widthMM,density.heightMM].some(v=>v<1||v>1000))return null;
    return {w:density.widthMM,h:density.heightMM,ppi:density.x*.0254};
  }
  // V2.4.9's horizontal span/vertical merge method, with explicit alpha guards.
  function encodeTile(rgba,width,height){
    if(rgba.length!==width*height*4)throw Error('ข้อมูลพิกเซลไม่ตรงขนาด');
    const hex=Array.from({length:256},(_,i)=>i.toString(16).padStart(2,'0').toUpperCase());
    const lines=[],rects=[];let block='',active=new Map(),transparent=false,opaque=false;
    for(let y=0;y<height;y++){
      const current=new Map();let start=-1;
      for(let x=0;x<=width;x++){
        const i=(y*width+x)*4,a=x===width?0:rgba[i+3];
        if(a!==0&&a!==255)throw Error('PNG มีพิกเซลกึ่งโปร่งใส · Legacy AI ไม่รองรับ Alpha แบบต่อเนื่อง');
        if(a&&start<0)start=x;
        if(!a&&start>=0){
          const id=start+'-'+x,rect=active.get(id)||[start,y,x,y];rect[3]=y+1;current.set(id,rect);start=-1;
        }
        if(x===width)break;
        if(a)opaque=true;else transparent=true;
        for(let ch=0;ch<3;ch++)block+=hex[a?rgba[i+ch]:0];
        if(block.length>=120){lines.push('%'+block+'\n');block='';}
      }
      for(const [id,r] of active)if(!current.has(id))rects.push(r);
      active=current;
      if(rects.length>100000)throw Error('หน้ากาก PNG ซับซ้อนเกินขอบเขต Legacy AI');
    }
    if(block)lines.push('%'+block+'\n');rects.push(...active.values());
    if(!opaque)throw Error('กราฟิกโปร่งใสทั้งดวง');
    if(rects.length>100000)throw Error('หน้ากาก PNG ซับซ้อนเกินขอบเขต Legacy AI');
    return {pixels:new Blob(lines),width,height,rects:transparent?rects:null};
  }
  async function pngTile(j,master){
    const info=pngInfo(master.bytes);
    if(info.bits>8||info.width*info.height>32000000)throw Error('PNG เกิน 32 ล้านพิกเซลหรือมี Bit Depth เกิน 8 บิต');
    if(['cICP','eXIf','acTL'].some(k=>info.chunks.has(k)))throw Error('PNG มี HDR/Orientation/Animation ที่ยังไม่รองรับ');
    const embedded=await PDFLib.PngEmbedder.for(new Uint8Array(master.bytes)),im=embedded.image;
    if(im.width!==info.width||im.height!==info.height||im.bitsPerComponent!==8)throw Error('อ่านพิกเซล PNG ไม่ตรงต้นฉบับ');
    const alpha=im.alphaChannel;
    // Never matte partial transparency; even one fractional source alpha
    // cannot be represented faithfully by legacy Illustrator's clipping.
    if(alpha?.some(a=>a>0&&a<255))throw Error('PNG มี Alpha กึ่งโปร่งใส · ยังสร้าง AI สอง Layer โดยรักษาความโปร่งใสไม่ได้');
    const binary=!!alpha?.some(a=>a===0);
    const w=j.w+2*j.b,h=j.h+2*j.b;
    const sourceScale=Math.min(info.width/j.art[2],info.height/j.art[3]);
    if(![w,h,sourceScale].every(v=>Number.isFinite(v)&&v>0))throw Error('ขนาดวางภาพไม่ถูกต้อง');
    const scale=Math.min(300/25.4,sourceScale);
    const width=Math.max(1,Math.ceil(w*scale)),height=Math.max(1,Math.ceil(h*scale));
    if(width*height>32000000)throw Error('ภาพต่อดวงเกิน 32 ล้านพิกเซล');
    const c=document.createElement('canvas');c.width=width;c.height=height;
    const ctx=c.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});
    if(!ctx)throw Error('สร้าง Raster Tile ไม่สำเร็จ');
    // Binary alpha uses nearest-neighbour sampling so transparent pixels do
    // not become semi-transparent during crop/scale. No background fill.
    ctx.imageSmoothingEnabled=!binary;
    if(!binary)ctx.imageSmoothingQuality='high';
    ctx.scale(width/w,height/h);ctx.translate(j.b,j.b);
    ctx.drawImage(master.img,...j.art);
    const rgba=ctx.getImageData(0,0,width,height).data;
    const tile=encodeTile(rgba,width,height);
    return {...tile,w,h,ppi:Math.min(width/w,height/h)*25.4,
      reduced:sourceScale>300/25.4+.0001,
      binary,profile:info.chunks.has('iCCP')||info.chunks.has('gAMA')||info.chunks.has('cHRM')};
  }
  // Same image-placement geometry and compound clipping as V2.4.9.
  function imageData(r,j,place){
    const loc=(x,y)=>place(-j.b+x*r.w/r.width,-j.b+y*r.h/r.height);
    const base=loc(0,r.height),x=loc(1,r.height),y=loc(0,r.height-1);
    const matrix=[x[0]-base[0],x[1]-base[1],y[0]-base[0],y[1]-base[1],...base].map(n=>String(Number(n.toFixed(10)))).join(' ');
    let clip='';
    if(r.rects)clip='q\n0 XR\n'+path(r.rects.map(boxCoords=>box(boxCoords)),loc,'N',true);
    return [clip+'%AI5_File:\n%AI5_BeginRaster\n['+matrix+'] 0 0 '+r.width+' '+r.height+' '+r.width+' '+r.height+' 8 3 0 0 0 0 XI\n',r.pixels,'%AI5_EndRaster\n'+(r.rects?'Q\n':'')];
  }
  function sheet(j,total,art){
    const edge=K*1000,size=num(edge),spots=new Map(art.v?.spots);
    if(spots.has(j.spot))throw Error('ชื่อ Spot เส้นตัดซ้ำกับหมึกในกราฟิก');
    spots.set(j.spot,[0,1,0,0]);
    const names=[...spots.keys()].map(str);
    const header='%!PS-Adobe-3.0 EPSF-3.0\n%%Creator: Adobe Illustrator(R) 7.0 (SC Barcodezy compatible writer)\n%%Title: Sticker Studio\n%%BoundingBox: 0 0 '+Math.ceil(edge)+' '+Math.ceil(edge)+'\n%%HiResBoundingBox: 0 0 '+size+' '+size+'\n%%LanguageLevel: 3\n%%Pages: 1\n%%DocumentCustomColors: '+names.join('\n%%+ ')+'\n%%CMYKCustomColor: '+[...spots].map(([n,c])=>args(c)+' '+str(n)).join('\n%%+ ')+'\n%AI5_FileFormat 3.0\n%AI3_ColorUsage: Color\n%AI3_TemplateBox: '+args([edge/2,edge/2,edge/2,edge/2])+'\n%AI3_TileBox: 0 0 '+size+' '+size+'\n%AI3_DocumentPreview: None\n%AI5_ArtSize: '+size+' '+size+'\n%AI5_RulerUnits: 1\n%AI7_ImageSettings: 1\n%AI5_NumLayers: 2\n%%EndComments\n';
    const pieces=[header,prolog,layer('Aw-Graphic','0 79 128 255')],cuts=[];
    if(!art.v&&!art.raster)throw Error("Vector or PNG artwork required");
    if(art.v&&art.raster)throw Error("Ambiguous artwork type");
    // Restored the former 1.5 GB limit; count estimated mask and image bytes.
    let approx=art.raster?total*(art.raster.pixels.size+(art.raster.rects?.length||0)*220+256):0;
    if(approx>1500e6)throw Error('ไฟล์ AI Legacy แผ่นนี้เกิน 1.5 GB · ลดจำนวนดวงต่อแผ่นหรือใช้ PDF พิมพ์–ตัด');
    const cutRings=[];for(const cmd of j.path){if(cmd[0]==='M')cutRings.push([]);cutRings[cutRings.length-1].push(cmd);}
    for(let i=0;i<total;i++){
      const left=j.left+(i%j.cols)*(j.dx+j.gap),top=j.top+Math.floor(i/j.cols)*(j.dy+j.gap);
      const place=(x,y)=>[(left+(j.rot?j.h-y:x))*K,edge-(top+(j.rot?x:y))*K];
      if(art.v){
        const body=artwork(art.v,j,place);
        pieces.push('q\n0 XR\n',path([box([-j.b,-j.b,j.w+j.b,j.h+j.b])],place,'N',true),body,'Q\n');
        approx+=body.length;if(approx>1500e6)throw Error('ขนาดงานเวกเตอร์แผ่นนี้เกิน 1.5 GB');
      }else{
        pieces.push(...imageData(art.raster,j,place));
      }
      for(const ring of cutRings)cuts.push(path([ring],place,'S'));
    }
    pieces.push(endLayer,layer('Aw-Dicut_100','5 255 0 255'),'0 1 0 0 '+str(j.spot)+' 0 X\n1 R\n0.25 w 0 J 0 j 10 M [] 0 d\n');
    return new Blob([...pieces,...cuts,endLayer,'%%PageTrailer\nshowpage\n%%Trailer\nend\n%%EOF\n'],{type:'application/postscript'});
  }
  return {sheet,pngTile,pngSize,encodeTile};
})();
