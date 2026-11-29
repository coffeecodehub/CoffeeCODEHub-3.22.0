// Display helpers only. These do not infer email validity, buying intent or totals.
export const SALES_TABS = Object.freeze([
  {key:'today',label:'Overview'}, {key:'companies',label:'Companies'},
  {key:'prospects',label:'Prospects'}, {key:'outbox',label:'Draft review'},
  {key:'conversations',label:'Conversations'}, {key:'sending',label:'Sender state'},
  {key:'setup',label:'Setup checks'}
]);
export function rowsFrom(value, resource) {
  let rows = null;
  if (Array.isArray(value)) rows = value;
  else if (value && typeof value === 'object') {
    for (const key of [resource,'items','rows','data','emails','contacts']) {
      if (Array.isArray(value[key])) { rows = value[key]; break; }
    }
    if (!rows && value.data && typeof value.data === 'object' && !Array.isArray(value.data)) {
      return rowsFrom(value.data, resource);
    }
  }
  if (!rows) return {rows:[],recognized:false,limited:false,loaded:0};
  return {rows:rows.slice(0,200),recognized:true,limited:rows.length>200,loaded:rows.length};
}
export function textOf(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.slice(0,4).map(textOf).filter(Boolean).join(', ');
  if (typeof value === 'object') return textOf(value.name || value.company_name || value.email || value.label || '');
  return '';
}
export function describeRow(row, index = 0) {
  const r = row && typeof row === 'object' && !Array.isArray(row) ? row : {summary:row};
  const first = (...keys) => keys.map(key=>textOf(r[key])).find(Boolean) || '';
  return {
    title:first('company_name','business_name','company','name','full_name','contact_name','recipient_name','subject') || `Record ${index+1}`,
    contact:first('email','email_address','recipient','to','website','domain'),
    state:first('status','state','email_status','verification_status','intent') || 'Not provided',
    summary:first('subject','summary','personalization','opportunity','observation','preview'),
    // The upstream company API expects its own company ID, not a contact's ID.
    companyId:textOf(r.company_id || (r.company && typeof r.company === 'object' ? r.company.id : '')),
    id:textOf(r.id || r._id)
  };
}
export function jsonText(value) {
  try { return JSON.stringify(value,null,2) || ''; } catch { return 'Unable to display this record.'; }
}
