// Run under the approved company Google account. Do not log OAuth tokens.
function syncBarcodezy() {
  const url = 'https://jgyzpnkeqwfgbodkzqxq.supabase.co/functions/v1/scb-admin';
  const result = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
    payload: JSON.stringify({action: 'sync'}),
    muteHttpExceptions: true
  });
  if (result.getResponseCode() !== 200) throw new Error('SC Barcodezy sync HTTP ' + result.getResponseCode());
}
function installBarcodezyTrigger() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'syncBarcodezy')) return;
  ScriptApp.newTrigger('syncBarcodezy').timeBased().everyMinutes(5).create();
}
