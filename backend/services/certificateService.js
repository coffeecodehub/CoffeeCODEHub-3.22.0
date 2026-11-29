const Site=require('../models/SiteSettings');
const Application=require('../models/TeamApplication');
const {brandLogo}=require('./documentAssets');
const {fail,validId}=require('../utils/validation');
const DEFAULT_CERTIFICATE_SETTINGS={
 stampImage:'/brand/coffeecodehub-stamp-v40.png',
 ceoName:'Ghaliya Zahra',
 ceoTitle:'CEO',
 ceoSignatureImage:'/brand/ceo-signature-ghaliya.png',
 founderName:'Hafiz Muhammad',
 founderTitle:'Founder',
 founderSignatureImage:'/brand/founder-signature-hafiz.png',
 stampEnabled:true,
 companyDisplayName:'coffeeCODEhub',
 subtitle:'Certificate of Appreciation',
 watermarkText:'coffeeCODEhub'
};
async function documentSettings(){
 const site=await Site.findOne({key:'global'}).lean();
 const current=site?.certificateSettings||{};
 return {
  ...DEFAULT_CERTIFICATE_SETTINGS,
  ...current,
  stampImage:!current.stampImage||/\/coffeecodehub-stamp(?:-v3[67])?\.png$/.test(current.stampImage)?DEFAULT_CERTIFICATE_SETTINGS.stampImage:current.stampImage,
  ceoName:String(current.ceoName||DEFAULT_CERTIFICATE_SETTINGS.ceoName).trim()||DEFAULT_CERTIFICATE_SETTINGS.ceoName,
  ceoTitle:String(current.ceoTitle||DEFAULT_CERTIFICATE_SETTINGS.ceoTitle).trim()||DEFAULT_CERTIFICATE_SETTINGS.ceoTitle,
  ceoSignatureImage:String(current.ceoSignatureImage||DEFAULT_CERTIFICATE_SETTINGS.ceoSignatureImage).trim()||DEFAULT_CERTIFICATE_SETTINGS.ceoSignatureImage,
  founderName:String(current.founderName||DEFAULT_CERTIFICATE_SETTINGS.founderName).trim()||DEFAULT_CERTIFICATE_SETTINGS.founderName,
  founderTitle:String(current.founderTitle||DEFAULT_CERTIFICATE_SETTINGS.founderTitle).trim()||DEFAULT_CERTIFICATE_SETTINGS.founderTitle,
  founderSignatureImage:String(current.founderSignatureImage||DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImage).trim()||DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImage,
  logo:site?.brandVersion==='approved-wordmark-v37'?brandLogo(site?.logo):'/brand/coffeecodehub-wordmark-v37.png'
 };
}
async function publicCertificate(id){
 if(!validId(id))throw fail(404,'Certificate not found.');
 const app=await Application.findById(id).lean();
 if(!app?.certificate?.issued||app.certificate.revokedAt)throw fail(404,'This certificate is unavailable or has been revoked.');
 const c=app.certificate;return {application:{_id:app._id,fullName:c.recipientName||app.fullName,desiredRole:c.roleLabel||app.desiredRole,employmentType:app.employmentType,certificate:{issued:true,layoutVersion:c.layoutVersion,recipientName:c.recipientName||app.fullName,roleLabel:c.roleLabel,certificateNumber:c.certificateNumber,certificateType:c.certificateType,issuedAt:c.issuedAt}},settings:c.settingsSnapshot||await documentSettings()};
}
module.exports={documentSettings,publicCertificate,DEFAULT_CERTIFICATE_SETTINGS};
