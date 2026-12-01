importScripts('carton-halftone-engine.js?v=1');
self.onmessage=e=>{const {id,kind,source,values,ppi}=e.data;try{const result=ProductHalftone.render(source,values,ppi);self.postMessage({id,kind,result},[result.data.buffer]);}catch(err){self.postMessage({id,kind,error:err.message});}};
