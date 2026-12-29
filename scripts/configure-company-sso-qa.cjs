/* Vercel Preview only. Never put a real gateway URL into Git. */
const fs=require('node:fs');
const expected="feat/company-sso-gateway-pilot";
if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF===expected){
 const raw=process.env.BARCODEZY_QA_GATEWAY_URL||'';
 if(raw&&!/^https:\/\/script\.google\.com\/a\/macros\/dhas\.com\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(raw))throw Error('Invalid domain-only QA gateway');
 fs.writeFileSync("assets/js/company-sso-config.js",'export const COMPANY_SSO_PILOT_URL='+JSON.stringify(raw)+';\\n'.replace('\\n','\n'));
}
