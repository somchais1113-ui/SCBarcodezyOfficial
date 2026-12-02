/* Carton integration of Barcodezy Lv3/Lv4 label template, from assets/js/app.js @ 3be8cec.
   Existing shared studio/barcode.js supplies GTIN validation and ITF encoding. */
const CartonGTIN=(()=>{
 const sizes={"3":{w:60,h:35},"4":{w:112,h:60},"manual":{w:124,h:45}};
 const outlinedCache=new Map();let parsedFont=null;
 function font(){return parsedFont||(parsedFont=opentype.parse(Uint8Array.from(atob(labelFonts["Angsana Bold"]),c=>c.charCodeAt(0)).buffer));}
 function checkInput(value,length,allowBody=false){
 const digits=onlyDigits(value);
 if(!digits)return {valid:false,empty:true,expected:'',value:''};
 if(!/^\d+$/.test(digits))return {valid:false,expected:'',value:digits};
 if(allowBody&&digits.length===length-1){const expected=digits+calcCheckDigit(digits);return {valid:true,expected,value:expected,completed:true};}
 if(digits.length!==length)return {valid:false,expected:'',value:digits};
 const expected=digits.slice(0,-1)+calcCheckDigit(digits.slice(0,-1));
 return {valid:digits===expected,expected,value:digits};
 }
 function generatedITF(gtin13,level){const check=checkInput(gtin13,13,true);if(!check.valid||!['3','4'].includes(String(level)))return '';const body=String(level)+check.value.slice(0,12);return body+calcCheckDigit(body);}
 function getITF14(data){const manual=onlyDigits(data.manualItf14);if(manual){if(!isValidGtin(manual,14))throw Error('ตรวจ Check Digit ของ ITF-14');return {value:manual};}if(!isValidGtin(data.gtin13,13))throw Error('GTIN-13 ต้องมี 13 หลักและ Check Digit ถูกต้อง');if(!['3','4'].includes(String(data.gtinLevel)))throw Error('เลือก GTIN Lv3 หรือ Lv4');const body=String(data.gtinLevel)+onlyDigits(data.gtin13).slice(0,12);return {value:body+calcCheckDigit(body)};}
 function assertValid(data){if(!['3','4'].includes(data.gtinLevel))throw Error('เลือก GTIN Lv3 หรือ Lv4');if((!data.manualItf14||data.gtin13)&&!isValidGtin(data.gtin13,13))throw Error('ตรวจ GTIN-13 และ Check Digit');getITF14(data);if(!/^(?:[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)$/.test(data.qty))throw Error('QTY ต้องเป็นจำนวนเต็มมากกว่า 0');if(data.grossWeight&&!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(data.grossWeight))throw Error('G.W. ต้องเป็นตัวเลขไม่ติดลบ');return data;}
    function fitContain(srcW, srcH, dstW, dstH, paddingMm = 0) {
      const innerW = Math.max(0.1, dstW - paddingMm * 2);
      const innerH = Math.max(0.1, dstH - paddingMm * 2);
      const scale = Math.min(innerW / srcW, innerH / srcH);
      const w = srcW * scale, h = srcH * scale;
      return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h, scale };
    }


    function labelSvg(data) {
      let itf = { value:"00000000000000", valid:false }, barcodeRects = ""; try { itf = getITF14(data); barcodeRects = encodeITF14Rects(itf.value); } catch (error) {}
      const topBarcodeText = data.gtin13?`${esc(onlyDigits(data.gtin13))} x ${esc(data.qty)}`:`QTY: ${esc(data.qty)}`;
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

    function outlineLabel(data,editable=false) {
      assertValid(data);
      const __embeddedFont=font();
      const key=(editable?"editable:":"outline:")+JSON.stringify(data);
      if(outlinedCache.has(key)) return outlinedCache.get(key);
      const doc=new DOMParser().parseFromString(labelSvg(data),"image/svg+xml");
      if(doc.querySelector("parsererror")) throw new Error("สร้าง SVG ไม่สำเร็จ");
      const svg=document.importNode(doc.documentElement,true);
      svg.removeAttribute("id");
      // Resolve this template's simple class rules explicitly. This makes outline
      // geometry independent of the page's stylesheet, zoom and browser defaults.
      const rules=[];
      for(const sheet of svg.querySelectorAll("style")) for(const match of sheet.textContent.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const declarations=Object.fromEntries(match[2].split(";").filter(x=>x.includes(":")).map(x=>{const i=x.indexOf(":");return [x.slice(0,i).trim(),x.slice(i+1).trim()];}));
        rules.push({selectors:match[1].split(",").map(x=>x.trim()),declarations});
      }
      {
        for(const node of Array.from(svg.querySelectorAll("text"))) {
          const style=Object.fromEntries(Array.from(node.attributes).map(a=>[a.name,a.value])),text=node.textContent;
          for(const rule of rules) if(rule.selectors.some(selector=>node.matches(selector)))Object.assign(style,rule.declarations);
          const size=parseFloat(style["font-size"])||12;
          const font=__embeddedFont;
          const spaceValue=style["letter-spacing"]||"0";
          const spacing=(parseFloat(spaceValue)||0)*(spaceValue.endsWith("em")?size:spaceValue.endsWith("mm")?96/25.4:1);
          const options={kerning:true,letterSpacing:spacing/size};
          const natural=font.getAdvanceWidth(text,size,options);
          let target=node.hasAttribute("textLength")?Number(node.getAttribute("textLength")):natural;
          const x=Number(node.getAttribute("x")||0),y=Number(node.getAttribute("y")||0);
          // Fit table text without changing the existing column geometry.
          if(node.classList.contains("table-header")||node.classList.contains("table-value")) {
            const widths={"31.135":43.85,"66.025":19.4,"98.33":38.15,"141.86":41.85};
            target=Math.min(target,widths[String(x)]||target);
          }
          if(node.classList.contains("ean13then-en")||node.classList.contains("ean13then-th"))target=Math.min(natural,76);
          const sx=natural>0?target/natural:1,anchor=style["text-anchor"]||"start";
          const dx=anchor==="middle"?-target/2:anchor==="end"?-target:0;
          if(editable) {
            node.setAttribute("textLength",String(target));node.setAttribute("lengthAdjust","spacingAndGlyphs");
            continue;
          }
          const path=document.createElementNS("http://www.w3.org/2000/svg","path");
          path.setAttribute("d",font.getPath(text,0,0,size,options).toPathData(4));
          path.setAttribute("fill",style.fill||"#231f20");
          path.setAttribute("transform",`${node.getAttribute("transform")||""} translate(${x+dx} ${y}) scale(${sx} 1)`);
          node.replaceWith(path);
        }
        // Inline bar colors before removing CSS to keep standalone SVG portable.
        for(const el of svg.querySelectorAll(".black")){el.setAttribute("fill","#231f20");el.removeAttribute("class");}
        if(!editable)svg.querySelectorAll("style,defs").forEach(el=>el.remove());
        svg.querySelectorAll("[id]").forEach(el=>el.removeAttribute("id"));
        const result=new XMLSerializer().serializeToString(svg);
        if(outlinedCache.size>=120)outlinedCache.clear();
        outlinedCache.set(key,result);return result;
      }
    }

 function build(data,fill=false){
  assertValid(data);const size=sizes[data.gtinLevel],src={w:172.54,h:123.01},fit=fitContain(src.w,src.h,size.w,size.h,1);
  const doc=new DOMParser().parseFromString(outlineLabel(data),'image/svg+xml');
  if(doc.querySelector('parsererror'))throw Error('สร้าง SVG ไม่สำเร็จ');
  const children=Array.from(doc.documentElement.children).map(el=>new XMLSerializer().serializeToString(el)).join('');
  // Remove unused space outside the template frame, not the barcode quiet zones.
  if(fill)return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 .95 172.54 99.22" width="172.54" height="99.22" preserveAspectRatio="none">${children}</svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.w} ${size.h}" width="${size.w}mm" height="${size.h}mm"><g transform="translate(${fit.x} ${fit.y}) scale(${fit.scale})">${children}</g></svg>`;
 }
 function placements(guides,partBox,w,h){return guides.map((q,index)=>{
 const b=partBox(q.panel,q.part),gw=q.w*b.w,gh=q.h*b.h,x=q.x*b.w,y=q.y*b.h;
 const valid=[gw,gh,x,y].every(Number.isFinite)&&gw>0&&gh>0&&x>=-.001&&y>=-.001&&x+gw<=b.w+.001&&y+gh<=b.h+.001;
 return {index,i:q.panel,part:q.part,w:gw,h:gh,x,y,valid,gw,gh,belowNominal:gw+.001<w||gh+.001<h};
 });}
 return {sizes,getITF14,assertValid,build,placements,checkInput,generatedITF};
})();
