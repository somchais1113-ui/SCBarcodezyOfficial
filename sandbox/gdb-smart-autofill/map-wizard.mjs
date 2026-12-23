// Interactive local metadata mapping, no guessing or product-data export.
import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {writeFile} from 'node:fs/promises';
import {requiredFields,inspectFieldMap} from './gdb-live.mjs';
const hints={
  itemNumber:'Item Number(Auto gen)',recordId:'CRM record ID (not item number)',shortName:'ชื่อย่อ from GDB, not the full product name',
  nameTH:'Item Name Thai(47)',nameEN:'Item Name Eng(70)',ean13:'Barcode (EAN13)',originCode:'Country of origin (Code)',
  status:'Status New Item',active:'Active',modifiedAt:'Modified Time',enabled:'GEN GTIN14 LEVEL [LV]',gtin14:'GTIN 14 LEVEL [LV] (14 Digit)',conversionToSKU:'LEVEL [LV] CONVERSION TO SKU',grossWeightKg:'LEVEL [LV] G.W. (kg, optional)'
};
export async function runMapWizard(metadata){
  if(!stdin.isTTY)throw Error('Interactive terminal required');
  const rl=createInterface({input:stdin,output:stdout});
  const map={packaging:{3:{},4:{}}},fields=metadata.fields,used=new Set();
  try{
    console.log('Products API field metadata (no product records):');
    fields.forEach((f,i)=>console.log((i+1)+'. '+f.label+' ['+f.name+']'));
    for(const path of requiredFields()){
      const k=path.at(-1),hint=hints[k].replace('[LV]',path[1]||'');
      while(true){
        const answer=(await rl.question(path.join('.')+' — '+hint+' → field #'+(k==='grossWeightKg'?' (Enter to skip)':'')+': ')).trim();
        if(!answer&&k==='grossWeightKg')break;
        const f=fields[Number(answer)-1];
        if(!/^\d+$/.test(answer)||!f||used.has(f.name)){console.log('Choose an unused field number from metadata.');continue;}
        const accept=await rl.question('Confirm '+f.label+' ['+f.name+'] for '+path.join('.')+'? (y/N): ');
        if(accept.toLowerCase()!=='y')continue;
        path.slice(0,-1).reduce((o,x)=>o[x],map)[k]=f.name;used.add(f.name);break;
      }
    }
    if(!inspectFieldMap(map,metadata).valid)throw Error('Invalid mapping');
    const save=(await rl.question('New path for reviewed field-map JSON [field-map.local.json]: ')).trim()||'field-map.local.json';
    // Exclusive write prevents silently replacing an already reviewed configuration.
    await writeFile(save,JSON.stringify(map,null,2)+'\n',{mode:0o600,flag:'wx'});
    console.log('Saved field mapping: '+save+' (no credentials)');
  }finally{rl.close();}
}
