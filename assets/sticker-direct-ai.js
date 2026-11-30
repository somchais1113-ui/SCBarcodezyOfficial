'use strict';
const StickerDirectAI=(()=>{
 function encode(bytes){let s='';for(let i=0;i<bytes.length;i+=24576)s+=btoa(String.fromCharCode.apply(null,bytes.subarray(i,i+24576)));return s;}
 async function exportSheet(j,i,production){
  const count=Math.min(j.cap,j.qty-i*j.cap);
  if(!Number.isInteger(count)||count<=0)throw Error('ไม่มีแผ่นงานให้ส่งออก');
  const {cols,dx,dy,gap,left,top,rot,w,h,path,spot}=j;
  const graphic=await production({...j,qty:count,pages:1},'print');
  const bytes=new Uint8Array(await graphic.arrayBuffer());
  if(bytes.length>90*1024*1024)throw Error('ไฟล์พิมพ์ใหญ่เกินข้อจำกัดของ Bridge รุ่นทดลอง');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),255000);
  try{
   let res;
   try{res=await fetch('http://127.0.0.1:18743/export',{method:'POST',headers:{'Content-Type':'application/json','X-SC-Bridge':'1'},body:JSON.stringify({job:{count,cols,dx,dy,gap,left,top,rot,w,h,path,spot},pdf:encode(bytes)}),signal:controller.signal,credentials:'omit',redirect:'error'});}
   catch(e){throw Error('เชื่อมต่อ AI Bridge ไม่ได้หรือหมดเวลา · ตรวจ Terminal, สิทธิ์ Automation และ Local Network ของเบราว์เซอร์');}
   if(!res.ok){let msg='HTTP '+res.status;try{msg=(await res.json()).error||msg}catch{}throw Error(msg);}
   const out=await res.blob();if(!out.size||await out.slice(0,5).text()!=='%PDF-')throw Error('Bridge ส่งคืนไฟล์ไม่ถูกต้อง');
   return out;
  }finally{clearTimeout(timer);}
 }
 return {exportSheet};
})();