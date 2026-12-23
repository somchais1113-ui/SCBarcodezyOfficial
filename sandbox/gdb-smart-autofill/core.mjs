// SC GDB Connect — Phase 01 / mock-only contract. No network or credentials.
export const LEVELS = [2, 3, 4];
export const normalizeCode = value => String(value ?? '').trim().toUpperCase();
export const validItemCode = code => /^[A-Z0-9]{6,12}$/.test(normalizeCode(code));
export function checkDigit(body) {
  if (!/^\d+$/.test(body)) throw new TypeError('Numeric body required');
  const sum = [...body].reverse().reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 1 : 3), 0);
  return String((10 - sum % 10) % 10);
}
export function validGTIN(value, length) {
  return typeof value === 'string' && value.length === length && /^\d+$/.test(value) && !/^0+$/.test(value) &&
    checkDigit(value.slice(0, -1)) === value.at(-1);
}
// EAN-13 is matched as a complete assigned identifier, never as an Item Number suffix.
export function lookupCodeType(value) {
  const code=normalizeCode(value);
  return /^\d{13}$/.test(code) ? (validGTIN(code,13)?'ean13':null) : validItemCode(code)?'itemNumber':null;
}
export const validLookupCode=value=>lookupCodeType(value)!==null;
export function recordMatchesLookup(record,value){
  const code=normalizeCode(value),type=lookupCodeType(code);
  return type==='ean13'?record?.ean13===code:type==='itemNumber'?normalizeCode(record?.itemNumber)===code:false;
}
const clean = value => String(value ?? '').trim();
function positiveNumber(value, integer = false) {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value.trim())) return null;
  const normalized = typeof value === 'string' ? value.replaceAll(',', '').trim() : value;
  if (typeof normalized !== 'number' && !/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number) || number <= 0 || (integer && !Number.isSafeInteger(number))) return null;
  return number;
}
function approved(value) { return clean(value).toLowerCase() === 'approved'; }
function active(value) { return value === true || clean(value).toLowerCase() === 'yes'; }
export const formatQty = value => value == null ? '—' : new Intl.NumberFormat('en-US').format(value);

export function mapProduct(record, level) {
  if (!LEVELS.includes(Number(level))) throw new RangeError('Unsupported level');
  const selected = record.packaging?.[Number(level)];
  const issues = [];
  const add = (code, label, severity = 'error') => issues.push({code, label, severity});
  const fields = {
    item: normalizeCode(record.itemNumber),
    recordId: clean(record.recordId),
    title: clean(record.shortName),
    thaiName: clean(record.nameTH),
    englishName: clean(record.nameEN),
    ean13: clean(record.ean13),
    gtin14: '',
    qty: null,
    location: clean(record.originCode).toUpperCase(),
    grossWeightKg: null,
    lot: '',
    level: Number(level),
    status: clean(record.status),
    active: active(record.active),
    modifiedAt: clean(record.modifiedAt)
  };
  if (!validItemCode(fields.item)) add('item', 'Item Number ไม่ถูกต้อง');
  if (!fields.recordId) add('reference', 'ไม่พบรหัสอ้างอิงต้นทาง');
  if (!fields.title) add('title', 'ไม่มีชื่อย่อสินค้าใน GDB');
  if (!fields.thaiName) add('nameTH', 'ไม่มีชื่อสินค้าไทย');
  if (!fields.englishName) add('nameEN', 'ไม่มีชื่อสินค้าอังกฤษ');
  if (!validGTIN(fields.ean13, 13)) add('ean13', 'EAN-13 ไม่ถูกต้องหรือไม่พบข้อมูล');
  if (!/^[A-Z]{3}$/.test(fields.location)) {
    fields.location = '';
    add('origin', 'ไม่พบ Country of Origin ที่ใช้ได้');
  }
  if (!approved(fields.status)) add('approval', 'สถานะสินค้าไม่ใช่ Approved');
  if (!fields.active) add('active', 'สินค้าไม่ Active');
  // Never calculate/substitute ITF-14 or quantities in GDB mode.
  if (!selected || selected.enabled !== true) {
    add('level', 'GTIN LV' + level + ' ไม่ได้เปิดใช้งาน');
  } else {
    fields.gtin14 = clean(selected.gtin14);
    fields.qty = positiveNumber(selected.conversionToSKU, true);
    fields.grossWeightKg = positiveNumber(selected.grossWeightKg);
    if (!validGTIN(fields.gtin14, 14)) add('gtin14', 'GTIN-14 จากต้นทางไม่ถูกต้องหรือไม่พบข้อมูล');
    if (fields.qty === null) add('qty', 'Conversion to SKU ไม่ถูกต้องหรือไม่พบข้อมูล');
  }
  if (fields.grossWeightKg === null) add('weight', 'ไม่พบ Gross Weight — ระบุเพิ่มเติมเมื่อจำเป็น', 'warning');
  return { fields, issues, ready: issues.every(issue => issue.severity !== 'error') };
}

export function createMockAdapter(records) {
  let calls = 0;
  const copy = value => JSON.parse(JSON.stringify(value));
  function find(value, batch=false) {
    const key = normalizeCode(value);
    if (!(batch?validLookupCode(key):validItemCode(key))) return {status:'invalid'};
    const hits = records.filter(r => batch?recordMatchesLookup(r,key):normalizeCode(r.itemNumber) === key);
    if (!hits.length) return {status:'not-found'};
    if (hits.length > 1) return {status:'duplicate'};
    return {status:'found', record:copy(hits[0])};
  }
  return {
    kind: 'mock',
    get calls() { return calls; },
    async lookup(value) { calls += 1; return find(value); },
    async lookupMany(codes) {
      calls += 1;
      return codes.map(code => ({code:normalizeCode(code), ...find(code,true)}));
    }
  };
}
export function createLookupSession(adapter, onChange = () => {}, now = () => performance.now()) {
  let serial = 0;
  let state = {input:'', level:3, status:'idle', record:null, mapped:null, elapsedMs:null, requests:0, error:null};
  const publish = patch => {state = {...state,...patch}; onChange(state); return state;};
  return {
    get state() {return state;},
    setCode(input) {
      if (String(input) === state.input) return state;
      serial += 1;
      return publish({input:String(input), status:'idle', record:null, mapped:null, elapsedMs:null, error:null});
    },
    setLevel(value) {
      const level = Number(value);
      if (!LEVELS.includes(level)) throw new RangeError('Unsupported level');
      return publish({level, mapped:state.record ? mapProduct(state.record, level) : null});
    },
    async lookup() {
      const current = ++serial;
      const code = normalizeCode(state.input);
      if (!validItemCode(code)) return publish({status:'invalid',record:null,mapped:null,elapsedMs:null,error:null});
      publish({status:'loading',input:code,record:null,mapped:null,elapsedMs:null,error:null,requests:state.requests+1});
      const start = now();
      try {
        const result = await adapter.lookup(code);
        if (current !== serial) return state;
        const elapsedMs = Math.max(0, now()-start);
        if (result.status !== 'found') return publish({status:result.status,elapsedMs,record:null,mapped:null});
        if (normalizeCode(result.record.itemNumber) !== code) return publish({status:'mismatch',elapsedMs,record:null,mapped:null});
        return publish({status:'found',record:result.record,mapped:mapProduct(result.record,state.level),elapsedMs});
      } catch {
        if (current !== serial) return state;
        return publish({status:'error',record:null,mapped:null,elapsedMs:Math.max(0, now()-start),error:'Lookup failed'});
      }
    }
  };
}
