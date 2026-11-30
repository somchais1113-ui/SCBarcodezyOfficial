'use strict';
async function layerProbe(P) {
  // R&D: only synthetic geometry. Never attach this native stream to customer artwork.
  const {PDFDocument,PDFName,PDFString}=P,doc=await PDFDocument.create(),ctx=doc.context,key=PDFName.of,reg=x=>ctx.register(ctx.obj(x));
  const size=1000*72/25.4,n=x=>String(+x.toFixed(6)),f=x=>x.map(n).join(" "),r=120*72/25.4;
  const items=[[80,80],[220,80],[80,220],[220,220]].map(([x,y])=>[x*72/25.4,y*72/25.4]);
  const geometry=items.map(([x,y])=>{
    const a=x+r/2,b=y+r/2,k=r/2*.5522847498307936,t=r/2;
    return {rect:[x+12,y+12,r-24,r-24],circle:[["M",a+t,b],["C",a+t,b+k,a+k,b+t,a,b+t],["C",a-k,b+t,a-t,b+k,a-t,b],["C",a-t,b-k,a-k,b-t,a,b-t],["C",a+k,b-t,a+t,b-k,a+t,b],["Z"]]};
  });
  const pdfPaths=geometry.map(g=>g.circle.map(([op,...v])=>f(v)+" "+({M:"m",C:"c",Z:"h"}[op])).join("\n")).join("\n");
  const print=geometry.map(g=>f(g.rect)+" re f").join("\n");
  const graphic=reg({Type:"OCG",Name:PDFString.of("Aw-Graphic")}),cut=reg({Type:"OCG",Name:PDFString.of("Aw-Dicut_100")});
  const tint=reg({FunctionType:2,Domain:[0,1],C0:[0,0,0,0],C1:[0,1,0,0],N:1});
  const page=doc.addPage([size,size]);
  page.node.set(key("Resources"),ctx.obj({Properties:{Graphic:graphic,Cut:cut},ColorSpace:{Knife:["Separation",key("CutContour"),"DeviceCMYK",tint]},ExtGState:{Over:{Type:"ExtGState",OP:true,op:false,OPM:1}}}));
  page.node.set(key("Contents"),ctx.register(ctx.flateStream(`/OC /Graphic BDC\nq 1 0 0 -1 0 ${n(size)} cm .85 .55 0 .25 k\n${print}\nQ EMC\n/OC /Cut BDC\nq 1 0 0 -1 0 ${n(size)} cm /Over gs /Knife CS 1 SCN .25 w\n${pdfPaths}\nS Q EMC`)));
  doc.catalog.set(key("OCProperties"),ctx.obj({OCGs:[cut,graphic],D:{Order:[cut,graphic],ON:[cut,graphic]}}));
  const header=["%!PS-Adobe-3.0 ","%%Creator: SC Barcodezy R&D","%%AI8_CreatorVersion: 30.0.0","%%Title: (Layer Probe V03)",`%%BoundingBox: 0 -${Math.ceil(size)} ${Math.ceil(size)} 0`,`%%HiResBoundingBox: 0 -${n(size)} ${n(size)} 0`,"%%DocumentProcessColors: Cyan Magenta Yellow Black","%%DocumentCustomColors: (CutContour)","%%CMYKCustomColor: 0 1 0 0 (CutContour)","%AI5_FileFormat 14.0","%AI12_BuildNumber: 1","%AI3_ColorUsage: Color","%AI7_ImageSettings: 0",`%AI3_Cropmarks: 0 -${n(size)} ${n(size)} 0`,"%AI3_DocumentPreview: None","%AI5_ArtSize: 14400 14400","%AI5_RulerUnits: 4","%AI24_LargeCanvasScale: 1","%AI9_ColorModel: 2","%AI5_ArtFlags: 0 0 0 1 0 0 1 0 0","%AI5_TargetResolution: 800","%AI5_NumLayers: 2","%AI5_OpenViewLayers: 77","%%EndComments"].join("\r")+"\r";
  const setup=["%%BeginProlog","%%EndProlog","%%BeginSetup","%AI9_BeginDocumentData","%_/Document :","%_/Dictionary :","%_/Array :","%_/Dictionary :","%_0 /Int (DisplayMark) ,","%_0 0 /RealPointRelToROrigin","%_ (PositionPoint1) ,","%_(Sheet 1) /UnicodeString (Name) ,",`%_${n(size)} -${n(size)} /RealPointRelToROrigin`,"%_ (PositionPoint2) ,","%_1 /Real (PAR) ,","%_0 /Bool (IsArtboardLocked) ,","%_0 /Bool (IsArtboardDefaultName) ,","%_0 /Bool (IsArtboardSelected) ,","%_; ,","%_; (ArtboardArray) ,","%_0 /Int (CropAreaActive) ,","%_; /Recorded ,","%_;","%AI9_EndDocumentData","%%EndSetup"];
  const nativeRect=geometry.flatMap(({rect:[x,y,w,h]})=>["0 A","0 O",".85 .55 0 .25 k","0 XR",`${n(x)} ${n(-y)} m`,`${n(x+w)} ${n(-y)} L`,`${n(x+w)} ${n(-y-h)} L`,`${n(x)} ${n(-y-h)} L`,"f"]);
  const nativeCut=geometry.flatMap(g=>["0 A","1 R","0 1 0 0 (CutContour) 0 0 XX","0 J 0 j .25 w 10 M [] 0 d","0 XR",...g.circle.filter(p=>p[0]!=="Z").map(([op,...v])=>f(v.map((z,i)=>i%2?-z:z))+" "+(op==="M"?"m":"c")),"s"]);
  const native=header+[...setup,"%AI5_BeginLayer","1 1 1 1 0 0 1 0 79 128 255 0 50 0 Lb","(Aw-Graphic) Ln","0 AE",...nativeRect,"LB","%AI5_EndLayer--","%AI5_BeginLayer","1 1 1 1 0 0 1 1 255 79 79 0 50 0 Lb","(Aw-Dicut_100) Ln","0 AE",...nativeCut,"LB","%AI5_EndLayer--","%%PageTrailer","gsave annotatepage grestore showpage","%%Trailer","%%EOF"].join("\r")+"\r";
  const ascii=s=>Uint8Array.from(s,c=>c.charCodeAt(0)),tag=ascii("%AI12_CompressedData"),compressed=ctx.flateStream(native).contents,payload=new Uint8Array(tag.length+compressed.length);payload.set(tag);payload.set(compressed,tag.length);
  const meta=ctx.register(ctx.stream(ascii(header))),data=ctx.register(ctx.stream(payload)),date=PDFString.of("D:20261130170000+07'00'");
  const priv=reg({AIMetaData:meta,AIPrivateData1:data,ContainerVersion:12,CreatorVersion:30,NumBlock:1,RoundtripStreamType:1,RoundtripVersion:24});
  page.node.set(key("PieceInfo"),ctx.obj({Illustrator:reg({LastModified:date,Private:priv})}));page.node.set(key("LastModified"),date);
  doc.setTitle("SC Barcodezy Native Layer R&D Probe V03");doc.setCreator("SC Barcodezy R&D");
  return {bytes:await doc.save({useObjectStreams:false}),native,geometry};
}
module.exports={layerProbe};
