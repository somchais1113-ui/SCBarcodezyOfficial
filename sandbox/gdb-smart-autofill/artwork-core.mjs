// Existing SC Barcodezy LV3/LV4 geometry and ITF encoder, extracted from
// assets/js/app.js and assets/studio/barcode.js at c28d47920479939e5af05f929c75502bb2b166e5.
// GDB mode requires an assigned GTIN-14; no generated fallback. Proof only.
import {validGTIN,validItemCode,formatQty} from './core.mjs';
import {createBatchPayload} from './batch-core.mjs';
import {makeZip} from './zip-store.mjs';
    function onlyDigits(value) { return String(value ?? "").trim().replace(/[\s-]/g, ""); }
    function esc(value) { return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;"); }
    function calcCheckDigit(value) { const digits = onlyDigits(value); if (!/^\d+$/.test(digits)) throw new Error("รหัสต้องเป็นตัวเลขเท่านั้น"); let sum = 0; for (let i=digits.length-1,p=0;i>=0;i--,p++) sum += Number(digits[i])*(p%2===0?3:1); return String((10-sum%10)%10); }
    function isValidGtin(value, length) { const digits=onlyDigits(value); return new RegExp(`^\\d{${length}}$`).test(digits) && calcCheckDigit(digits.slice(0,-1))===digits.slice(-1); }
    function encodeITF14Rects(value, options = {}) {
      const digits = onlyDigits(value); if (digits.length !== 14) throw new Error("ITF-14 ต้องมี 14 หลัก");
      const patterns = { "0":"nnwwn", "1":"wnnnw", "2":"nwnnw", "3":"wwnnn", "4":"nnwnw", "5":"wnwnn", "6":"nwwnn", "7":"nnnww", "8":"wnnwn", "9":"nwnwn" };
      const x = options.x ?? 24.5, y = options.y ?? 48.21, height = options.height ?? 16.53, maxWidth = options.width ?? 123.55, wideRatio = options.wideRatio ?? 2.55;
      const sequence = []; const addBar = (size) => sequence.push({ type:"bar", size }); const addSpace = (size) => sequence.push({ type:"space", size }); const sizeOf = (char) => char === "w" ? wideRatio : 1;
      addBar(1); addSpace(1); addBar(1); addSpace(1);
      for (let i = 0; i < digits.length; i += 2) { const barPattern = patterns[digits[i]], spacePattern = patterns[digits[i + 1]]; for (let j = 0; j < 5; j++) { addBar(sizeOf(barPattern[j])); addSpace(sizeOf(spacePattern[j])); } }
      addBar(wideRatio); addSpace(1); addBar(1); const unit = maxWidth / sequence.reduce((sum, item) => sum + item.size, 0); let cursor = x, rects = "";
      for (const item of sequence) { const width = item.size * unit; if (item.type === "bar") rects += `<rect class="black" x="${cursor.toFixed(2)}" y="${y}" width="${width.toFixed(2)}" height="${height}"/>`; cursor += width; }
      return rects;
    }


function legacyLabelSvg(data) {
 const itf={value:data.manualItf14};const barcodeRects=encodeITF14Rects(itf.value);
      const topBarcodeText = `${onlyDigits(data.gtin13)} x ${esc(data.qty)}`;
      // Lv2 omits the large title row but keeps subtitle + thai
      const isLv2 = String(data.gtinLevel) === "2";
      const titleEl = isLv2 ? "" : `<text class="title center-title" x="86.27" y="15.92" textLength="155" lengthAdjust="spacingAndGlyphs">${esc(data.title)}</text>`;
      // Lv2 uses a shorter frame on top (no empty space where title used to be).
      // Outer frame: top edge moved from y=0.95 down to y=15.00; bottom edge stays at 100.17.
      const framePath = isLv2
        ? `M172.54,100.17H0V15.00h172.54v85.17ZM.76,99.42h171.02V15.75H.76v83.67Z`
        : `M172.54,100.17H0V.95h172.54v99.21ZM.76,99.42h171.02V1.7H.76v97.72Z`;
      return `<svg id="label-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 172.54 123.01" width="100%" height="auto"><defs><style>.black{fill:#231f20}.title,.subtitle,.thai,.bold-small,.barcode-text{fill:#231f20;font-family:"Angsana New Embedded","Angsana New","Times New Roman",serif;font-weight:700}.title{font-size:22.16px;letter-spacing:-.02em}.subtitle{font-size:10.5px;letter-spacing:-.02em}.thai{font-size:9.75px}.small{fill:#231f20;font-family:"Angsana New Embedded","Angsana New","Times New Roman",serif;font-size:11.45px}.bold-small{font-size:11.45px}.table-header{text-anchor:middle}.barcode-text{font-size:13.5px;letter-spacing:.05em}.top-barcode-text{fill:#231f20;font-family:"Angsana New Embedded","Angsana New","Times New Roman",serif;font-size:11.25px;text-anchor:end}.center-title,.center-subtitle,.center-thai{text-anchor:middle;dominant-baseline:alphabetic}.table-value{text-anchor:middle}</style></defs><path class="black" d="${framePath}"/>${titleEl}<text class="subtitle center-subtitle" x="86.27" y="25.56" textLength="152" lengthAdjust="spacingAndGlyphs">${esc(data.subtitle)}</text><text class="thai center-thai" x="86.27" y="35.62" textLength="135" lengthAdjust="spacingAndGlyphs">${esc(data.thaiName)}</text><text class="top-barcode-text" x="148.05" y="44.26">${topBarcodeText}</text><path class="black" d="M164.4,66.05H8.14v-19.16h156.26v19.16ZM9.5,64.74h153.55v-16.53H9.5v16.53Z"/><g id="barcode-bars">${barcodeRects}</g><text class="barcode-text" transform="translate(7.49 74.88)">${esc(itf.value)}</text><text class="small table-header" x="31.135" y="84.50">LOCATION</text><text class="small table-header" x="66.025" y="84.50">QTY</text><text class="small table-header" x="98.330" y="84.50">G.W.(Kg)</text><text class="small table-header" x="141.860" y="84.50">LOT NO.</text><path class="black" d="M164.55,93.9H7.71v-16.74h156.84v16.74ZM8.23,93.39h155.78v-15.71H8.23v15.71Z"/><rect class="black" x="54.56" y="77.43" width=".53" height="16.22"/><rect class="black" x="77.49" y="77.43" width=".53" height="16.22"/><rect class="black" x="119.17" y="77.43" width=".53" height="16.22"/><text class="bold-small table-value" x="31.135" y="92.11">${esc(data.location)}</text><text class="bold-small table-value" x="66.025" y="92.11">${esc(data.qty)}</text><text class="bold-small table-value" x="98.330" y="92.11">${esc(data.grossWeight)}</text><text class="bold-small table-value" x="141.860" y="92.11">${esc(data.lotNo)}</text></svg>`;
    }

export const ARTWORK_SIZES=Object.freeze({3:{w:60,h:35},4:{w:112,h:60}});
export function toArtworkData(fields){
  if(!fields||!validItemCode(fields.item)||!ARTWORK_SIZES[fields.level]||
    !validGTIN(fields.ean13,13)||!validGTIN(fields.gtin14,14)||
    !Number.isSafeInteger(fields.qty)||fields.qty<=0||!fields.title?.trim()||
    !fields.thaiName?.trim()||!fields.englishName?.trim()||!/^[A-Z]{3}$/.test(fields.location)||
    fields.status?.toLowerCase()!=='approved'||fields.active!==true||!fields.recordId?.trim())throw Error('Artwork data did not pass validation');
  if([fields.title,fields.thaiName,fields.englishName,fields.lot||''].some(v=>/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v)))throw Error('Illegal XML character in source field');
  return {title:fields.title,subtitle:fields.englishName,thaiName:fields.thaiName,gtin13:fields.ean13,gtinLevel:String(fields.level),manualItf14:fields.gtin14,location:fields.location,qty:formatQty(fields.qty),grossWeight:fields.grossWeightKg==null?'':String(fields.grossWeightKg),lotNo:fields.lot||''};
}
// Exact existing label geometry and print canvas sizes. Editable text proof;
// font outlining, print scan grading, and production release are not performed.
export function createProofSVG(fields,source='synthetic-mock-only'){
  const data=toArtworkData(fields),size=ARTWORK_SIZES[fields.level],src={w:172.54,h:123.01};
  const scale=Math.min((size.w-2)/src.w,(size.h-2)/src.h),x=(size.w-src.w*scale)/2,y=(size.h-src.h*scale)/2;
  const inner=legacyLabelSvg(data).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replace(/ id="[^"]*"/g,'');
  const note=source==='gdb-read-only'?'GDB DATA PROOF - NOT FOR PRODUCTION':source==='gdb-ui-snapshot'?'GDB UI SNAPSHOT - NOT FOR PRODUCTION':'DEMO DATA - NOT FOR PRODUCTION';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.w} ${size.h}" width="${size.w}mm" height="${size.h}mm"><title>GTIN LV${fields.level} proof - ${esc(fields.item)}</title><rect width="${size.w}" height="${size.h}" fill="white"/><g transform="translate(${x} ${y}) scale(${scale})">${inner}<text x="86.27" y="110" text-anchor="middle" font-family="sans-serif" font-size="5.5" fill="#a52f2f" font-weight="bold">${note}</text><text x="86.27" y="118" text-anchor="middle" font-family="sans-serif" font-size="5.5" fill="#555">ITEM ${esc(fields.item)} / GTIN LV${fields.level}</text></g></svg>`;
}
export function prepareArtworkBatch(state,{allowPartial=false}={}){
  const payload=createBatchPayload(state,{allowPartial});
  const jobs=payload.items.map(fields=>{
    const data=toArtworkData(fields),size=ARTWORK_SIZES[fields.level];
    const name=`${fields.item}_LV${fields.level}_${fields.gtin14}_PROOF.svg`;
    return {name,item:fields.item,level:fields.level,gtin14:fields.gtin14,size,sourceRecordId:fields.recordId,sourceModifiedAt:fields.modifiedAt,data,svg:createProofSVG(fields,payload.source)};
  });
  if(new Set(jobs.map(j=>j.name)).size!==jobs.length)throw Error('Duplicate artwork names');
  const manifest={schema:'sc-gdb-artwork-proof-v1',source:payload.source,productionReady:false,requested:state.stats.planned,generated:jobs.length,excluded:payload.excluded,jobs:jobs.map(({svg,...job})=>job)};
  return {jobs,manifest};
}
export function buildArtworkZip(state,options={}){
  const {jobs,manifest}=prepareArtworkBatch(state,options),enc=new TextEncoder();
  return makeZip([...jobs.map(j=>({name:j.name,data:enc.encode(j.svg)})),{name:'GDB_PROOF_MANIFEST.json',data:enc.encode(JSON.stringify(manifest,null,2))}]);
}
