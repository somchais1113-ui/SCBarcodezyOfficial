/* Pin the actual gateway only for the approved preview or official production build. Never commit the live URL. */
const fs=require('node:fs');
const expected="feat/company-sso-gateway-pilot";
const qa=process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF===expected;
const prod=process.env.VERCEL_ENV==='production'&&process.env.VERCEL_GIT_COMMIT_REF==='main';
if(qa||prod){
 const raw=(prod?process.env.BARCODEZY_PROD_GATEWAY_URL:process.env.BARCODEZY_QA_GATEWAY_URL)||'';
 if(raw&&!/^https:\/\/script\.google\.com\/a\/macros\/dhas\.com\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(raw))throw Error('Invalid domain-only gateway');
 fs.writeFileSync("assets/js/company-sso-config.js",'export const COMPANY_SSO_PILOT_URL='+JSON.stringify(raw)+';\\n'.replace('\\n','\n'));
}
