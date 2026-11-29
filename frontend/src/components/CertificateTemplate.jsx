'use client';
import {brandLogo,BRAND_STAMP} from '../lib/brand';
import { mediaUrl } from '../lib/media';

/**
 * Reference-faithful 907x678 certificate. Its immutable frame, seal and
 * decorative elements come from the user's reference image, cleaned of the
 * original sample text so content can be personalized without artifacts.
 * Dynamic overlays are positioned as percentages to match the supplied art.
 */
export default function CertificateTemplate({ application = {}, settings = {} }) {
  const certificate = application.certificate || {};
  const recipientName = String(certificate.recipientName || application.fullName || 'Recipient Name').trim();
  const ceoSignature = mediaUrl(settings.ceoSignatureImage || '');
  const founderSignature = mediaUrl(settings.founderSignatureImage || '');
  const watermarkText = String(settings.watermarkText || 'coffeeCODEhub').replace(/Hub$/, 'hub');

  return (
    <div className="cch-cert-document" role="img" aria-label={`Certificate of appreciation presented to ${recipientName} by coffeeCODEhub`}>
      <img className="cch-cert-art" src="/certificate-reference-clean.png" alt="" aria-hidden="true" />
      <img className="cch-cert-brand" src={brandLogo(settings.logo)} alt="coffeeCODEhub" />
      <div className="cch-cert-watermark" aria-hidden="true">{watermarkText}</div>
      <div className="cch-cert-recipient" style={{fontSize:`${Math.max(2.8, Math.min(8.8, 140/Math.max(recipientName.length, 11)))}cqw`}}>{recipientName}</div>
      <div className="cch-cert-signature cch-cert-signature-ceo">
        {ceoSignature && <img className="cch-cert-signature-image" src={ceoSignature} alt="CEO signature" />}
        <span className="cch-cert-role">{settings.ceoTitle||'CEO'}</span>
        {settings.ceoName && <span className="cch-cert-signer-name">{settings.ceoName}</span>}
      </div>
      <div className="cch-cert-signature cch-cert-signature-founder">
        {founderSignature && <img className="cch-cert-signature-image" src={founderSignature} alt="Founder signature" />}
        <span className="cch-cert-role">{settings.founderTitle||'Founder'}</span>
        {settings.founderName && <span className="cch-cert-signer-name">{settings.founderName}</span>}
      </div>
      {settings.stampEnabled!==false&&<img className="cch-cert-stamp" src={mediaUrl(settings.stampImage||BRAND_STAMP)} alt="CoffeeCODEHub stamp"/>}
      {certificate.certificateNumber && <div className="cch-cert-number">{certificate.certificateNumber}</div>}
    </div>
  );
}
