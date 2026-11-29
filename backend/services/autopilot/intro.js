"use strict";
const crypto=require('node:crypto');
const p=require('./policy');
/** Freeze the exact preview; later draft edits do not silently change enrolled messages. */
function introSnapshot({company,service,draft,expectedRevision}){
 let value;
 if(draft){
  if(String(draft.company?._id||draft.company)!==String(company._id)||draft.serviceSlug!==service.slug)throw p.error('Reviewed draft must belong to this company and service.',409);
  if(draft.status!=='reviewed'||draft.reviewRequired!==false)throw p.error('Mark this draft Reviewed before using it.',409);
  if(draft.revision!==expectedRevision)throw p.error('Draft changed. Reload and preview the latest revision.',409);
  if(!draft.subject?.trim()||/[\r\n]/.test(draft.subject)||!draft.body?.trim())throw p.error('Draft subject/body is invalid.');
  value={subject:p.text(draft.subject,180),body:p.text(draft.body,5000),evidenceIds:draft.evidenceIds||[],serviceSlug:service.slug,generationMode:'reviewed-draft-snapshot',draftId:String(draft._id),draftRevision:draft.revision};
 }else value={...require('../salesResearch').buildDraft(company,service),generationMode:'evidence-template-preview'};
 const fingerprint=crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
 return {...value,fingerprint};
}
module.exports={introSnapshot};
