# SC Barcodezy — GDB Smart Auto-Fill Phase 01
Mock-only isolated sandbox, V0.1.0. No CRM secrets, genuine company product records, network access to GDB, authentication, or production export.

## Run locally
From this directory, start any static HTTP server, e.g. `python3 -m http.server 8080`, then open `http://localhost:8080`. ES modules need HTTP; double-clicking index.html may not work. Run regression tests with `node --test tests/core.test.mjs` (Node 18+; no dependencies). The optional UI smoke test `node tests/ui.smoke.mjs` needs Playwright and installed Chromium (or set CHROMIUM_PATH).

## Approved rules
- One exact Item Number (string, leading zeros retained; accepts alphanumeric).
- Title = GDB short name; Thai/English = GDB corresponding source names.
- QTY = **selected level's Conversion to SKU**, not number of inner packages.
- LOCATION = **Country of Origin** code (no destination/warehouse substitution).
- EAN-13 and selected level GTIN-14 are authoritative source strings; never synthesize a missing GTIN in GDB mode.
- Missing codes, unavailable level, invalid check digit, missing required facts, inactive/not Approved, duplicate or mismatched ID block data readiness. Missing Gross Weight is a warning; lot and weight are optional job-dependent inputs in this mock. No production readiness claim.
- SKU change clears all mapped and job-dependent data; request generation prevents a late response overwriting another SKU. Level change remaps the same product without extra request. All demo data are synthetic, check digits merely illustrate validation, and do not assert allocation or registration.

## Adapter contract
`lookup(itemNumber)` returns one of:
```js
{status:"found",record:{
  itemNumber:"...",recordId:"...",shortName:"...",
  nameTH:"...",nameEN:"...",ean13:"...",originCode:"CHN",
  status:"Approved",active:true,modifiedAt:"...",
  packaging:{
    2:{enabled:true,gtin14:"...",conversionToSKU:12,grossWeightKg:null},
    3:{enabled:true,gtin14:"...",conversionToSKU:120,grossWeightKg:null},
    4:{enabled:true,gtin14:"...",conversionToSKU:1200,grossWeightKg:null}
  }
}}
// or {status:"not-found"|"duplicate"|"invalid"}
```
Display-label mapping is agreed, not actual database/API names. Phase 02 must discover official field names from Products metadata and validate record scope, units, actual values, permission and modified-time semantics. Secure approved server-side connection and secret injection required; **no existing personal Access Key is stored or used here**. Do not connect public client page directly to GDB. Revalidate latest relevant fields and approvals before a later production export. Existing Barcodezy pages are untouched.

## Phase 01 acceptance criteria
- Search synthetic product and populate all expected fields without manual entry.
- LV2/3/4 results reflect the selected level; zero extra lookups for switching.
- Leading-zero and alphanumeric identifiers preserved.
- Missing/inactive/invalid/mismatch/duplicate cases cannot copy payload.
- Cross-SKU race and stale-data reset verified.
- Mock latency is labeled separately from actual GDB observations.
- No credentials or real business data in this repository folder.
