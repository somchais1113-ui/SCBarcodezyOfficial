// All records and identifiers are synthetic; no company/customer data or credentials.
import {checkDigit} from './core.mjs';
const coded = body => body + checkDigit(body);
const make = ({itemNumber,shortName,nameTH,nameEN,stem,originCode='CHN',status='Approved',active=true,levels,modifiedAt='2026-01-01T00:00:00Z'}) => ({
  itemNumber, recordId:'DEMO-' + itemNumber, shortName,nameTH,nameEN,
  ean13:coded(stem), originCode,status,active,modifiedAt,
  packaging:Object.fromEntries([2,3,4].map(level => {
    const cfg = levels[level];
    return [level, cfg ? {
      enabled:true,gtin14:coded(String(level)+stem),conversionToSKU:cfg.qty,grossWeightKg:cfg.gross ?? null
    } : {enabled:false,gtin14:null,conversionToSKU:null,grossWeightKg:null}];
  }))
});
export const MOCK_RECORDS = [
  make({itemNumber:'800101',shortName:'DEMO GEL 0.5 BLUE',nameTH:'ปากกาเจลตัวอย่าง สีน้ำเงิน 0.5 (กล่อง)',nameEN:'DEMO GEL PEN 0.5 BLUE (BOX)',stem:'200000800101',levels:{2:{qty:12},3:{qty:120},4:{qty:1200}}}),
  make({itemNumber:'000205',shortName:'DEMO MARKER GREEN',nameTH:'ปากกาเน้นข้อความตัวอย่าง สีเขียว',nameEN:'DEMO GREEN HIGHLIGHTER',stem:'200000000205',originCode:'THA',levels:{2:{qty:6},4:{qty:144,gross:4.2}}}),
  make({itemNumber:'FI800003',shortName:'DEMO FINELINER',nameTH:'ปากกาหัวเข็มตัวอย่าง',nameEN:'DEMO FINELINER BLACK',stem:'200000800103',originCode:'JPN',status:'Pending',active:false,levels:{3:{qty:48},4:{qty:240}}}),
  make({itemNumber:'800404',shortName:'',nameTH:'สินค้าตัวอย่างข้อมูลไม่ครบ',nameEN:'DEMO INCOMPLETE RECORD',stem:'200000800404',originCode:'',levels:{3:{qty:0},4:{qty:100}}})
];
