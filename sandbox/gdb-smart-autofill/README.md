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

## Phase 02A — Batch Lookup (V0.2.0)
- Batch mode is the default; Single Lookup remains available with LV2–LV4.
- Paste Item Numbers separated by whitespace, comma or semicolon (pilot limit 50 unique codes per run; over-limit input is rejected). Leading zeroes stay intact. Duplicate pasted codes are counted and deduplicated; duplicate source records are blocked.
- Select LV3 and LV4 independently or together. One mock bulk adapter request returns exact product records, keyed by code; current selected levels are derived from those records without re-querying.
- A missing, duplicate, mismatched or malformed response cannot be mapped to another SKU. Invalid entries and incomplete levels remain visible as blocked. Late results are discarded if input changes.
- Mock output count is per SKU × selected level. Demo 800101 + 000205: four requested outputs, three ready, one blocked (000205 LV3). Partial payload requires explicit acknowledgement and includes exclusion reasons. No actual artwork or production export.
- Batch adapter contract: `lookupMany(codes)` returns an array of `{code,status,record?}` results, one per requested code. UI mock request count is not evidence that the actual CRM supports equivalent bulk queries. Phase 02B needs to test API capability, field metadata, security and latency in the real environment.
- Run all unit tests: `node --test tests/*.test.mjs`. The optional browser smoke test supports batch and single.

## Phase 02B / 03 — local connected pilot + artwork proofs (V0.3.0)

### Start
- **Offline preview:** only synthetic mock data; select Batch, paste two sample item codes, search, inspect the three available proofs; acknowledge exclusion before downloading SVG ZIP.
- **Local connector:** extract this sandbox folder. Requires Node.js 18+ (recommend supported Node 22+). macOS: run `START_GDB_LOCAL.command` (if Gatekeeper blocks, use Terminal: `bash START_GDB_LOCAL.command`). Choose mode 1 (metadata), 3 (interactive field mapping), or 2 (serve workbench). Open the printed loopback address (default http://127.0.0.1:8768). Enter the HTTPS webservice endpoint, username and access key locally. The key is hidden in the terminal, passed to the child process, not saved to disk or sent to the browser. Do not paste a real key in chat or commit config/credentials.
- For Windows or other platforms, use an approved secure environment-variable launcher and run `node server.mjs --describe`, `node server.mjs --map`, or `node server.mjs`. Variables: GDB_WEBSERVICE_URL (HTTPS URL ending /webservice.php), GDB_USERNAME, GDB_ACCESS_KEY, GDB_FIELD_MAP (reviewed mapping JSON path). Do not pass secrets as command-line arguments.
- GDB endpoint **must be HTTPS with a valid trusted certificate**. No insecure HTTP fallback, redirect, certificate bypass or writing to GDB. If only HTTP is presently available, have your internal secure HTTPS gateway configured; do not try to solve this by putting your personal Access Key or session token into the public SPA. Do not deploy this local bridge publicly.
- Mode 3 reads the actual Products Describe metadata and guides selection of exact fields. Confirm your business semantics (especially short name, origin code, and level conversion). It creates a new mapping file only; no guessing cf_* identifiers. Gross Weight is optional; LV2 remains Mock Single only. Verify units/values against known products. Restart with the reviewed map, choose GDB Live, click Check, then enter real Item Numbers. Do not upload real record outputs to public GitHub.
- Live request contract: Vtiger legacy challenge/login then Products describe, sequential exact IN queries with a fixed 20 codes per query, at most 50 codes per run, no joins or SELECT *. The documented 100-record response limit is treated as a possible truncation and blocked. Actual GDB version, custom fields, permission, IN support, network and performance stay unverified until a real HTTPS connection and metadata check succeed. See https://community.vtiger.com/help/vtigercrm/developers/third-party-app-integration.html.
- Session reused for up to 8 min; upstream failure clears session for a subsequent user-initiated retry. No background sync or cache of real records. HTTP bridge is bound to loopback and rejects cross-origin POST, does not serve server-side files. Never use it as multi-user/cloud server. Live query count is actual connector calls; auth/metadata are separate. Mock uses no network.

### Artwork proof
- Existing SC Barcodezy renderer geometry and ITF encoder (assets/js/app.js, assets/studio/barcode.js) extracted at commit c28d47920479939e5af05f929c75502bb2b166e5. Original app uses one Level per old batch; new per-item jobs allow LV3 and LV4 mixed. Old main pages untouched.
- Output mapped into existing renderer data shape: title, subtitle, thaiName, gtin13, gtinLevel, manualItf14, location, qty, grossWeight, lotNo. GTIN must be the validated exact source value, never calculate missing GTIN. Duplicate GTINs within selected jobs are blocked until reviewed.
- Preview and ZIP one vector SVG per valid item/level, exact legacy LV3 60 x 35 mm / LV4 112 x 60 mm print canvas, unique names, provenance and exclusions in GDB_PROOF_MANIFEST.json. The Proof is visibly marked NOT FOR PRODUCTION and has live or synthetic provenance. Text is editable, uses fallback fonts on machines without Angsana; final outlined/PDF production rendering, font geometry, quiet zones, actual size and scan quality require separate verification. Current sizes are inherited, not a claim of GS1 print-grade compliance. GS1 ITF-14 structure: https://support.gs1.org/support/solutions/articles/43000733402-what-is-the-itf-14-symbol-structure-.
- No production export or write-back. This pilot remains isolated under sandbox/gdb-smart-autofill. Real live credentials have not been used in development. Unit/contract tests use synthetic records and mock HTTPS responses.
- Run `node --test tests/*.test.mjs`. Optional Chromium smoke via `node tests/ui.smoke.mjs` (requires Playwright + Chromium).

## V0.3.1 — exact batch EAN-13
- Batch accepts Item Numbers and valid 13-digit EAN identifiers, including mixed input. Exact identifier matching only; no suffix inference.
- One query per homogeneous group of up to 20; mixed input groups by field, restores input order, and blocks duplicate GTIN outputs (including item/EAN aliases).
- GDB UI snapshot proofs can be generated separately from verified records; their provenance is explicit and never presented as a live API test. No actual product data or credentials are included in this repository.
