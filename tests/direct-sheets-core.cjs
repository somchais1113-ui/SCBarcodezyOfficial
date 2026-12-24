const assert=require('node:assert/strict'),core=require('../assets/js/direct-sheets-core.js');
const check=s=>{let n=0;for(let i=s.length-1,j=0;i>=0;i--,j++)n+=Number(s[i])*(j%2?1:3);return s+(10-n%10)%10};
const fields={item:[1,"Item"],ean:[2,"EAN"],eanAlt:[3,"EAN Alt"],title:[4,"Title"],thai:[5,"Thai"],english:[6,"English"],country:[7,"Origin"],q3:[8,"QTY"],g3:[9,"GTIN"],a3:[10,"GTIN Alt"]};
const r=(id,ean,qty="10",opts={})=>[id,ean,opts.eanAlt||"","TEST ONLY","ทดสอบ","Synthetic","Thailand",qty,opts.gtin||check("3"+ean.slice(0,-1)),opts.alt||""];
function tab(rs){return {fields,columns:Object.entries(fields).map(([k,[n,h]])=>[h,...rs.map(x=>x[n-1]||"")])};}
const ea=check("200000000001"),eb=check("200000000002"),ec=check("200000000003");
const a=r("000001",ea),b=r("000002",eb,"20"),c=r("000002",ec,"30");
let data=core.build([tab([a,b,c,a])],{minItems:2});
assert.equal(data.items,2);assert.equal(data.ean,3);assert.equal(data.ambiguous,1);assert.equal(data.rows.find(x=>x.ean===ea).levels[3].qty,"10");
assert.equal(data.rows.find(x=>x.ean===ec).levels[3].qty,"30");
data=core.build([tab([a,r("000001",ea,"99")])]);assert.deepEqual(data.rows[0].levels[3],{});
data=core.build([tab([a,r("000002",ea)])]);assert.ok(data.rows.every(x=>x.blocked));
data=core.build([tab([r("000003",ea,"10",{eanAlt:eb})])]);assert.ok(data.rows.every(x=>x.blocked));
data=core.build([tab([r("000001",ea,"10",{alt:check("4"+ea.slice(0,-1))})])]);assert.deepEqual(data.rows[0].levels[3],{});
const bad=tab([a]);bad.columns[0][0]="Changed";assert.throws(()=>core.build([bad]),/หัวคอลัมน์เปลี่ยน/);
assert.throws(()=>core.build([tab([a])],{minItems:2}));assert.throws(()=>core.build([tab([a])],{previousItems:["000002"]}));
assert.deepEqual(core.ranges({fields:{item:[27,"Item"]}},"O'Brien"),["'O''Brien'!AA:AA"]);
assert.throws(()=>core.config({clientId:"bad",sourceId:"bad",ownerEmail:"wrong"}));
console.log("Direct Sheets core passed: exact mappings, duplicate EAN/Item, packaging conflicts, scope config and missing records blocked.");
