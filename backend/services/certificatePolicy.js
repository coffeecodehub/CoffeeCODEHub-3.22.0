function eligibility(application){
 if(!['approved','joined'].includes(application.status))return 'Approve the application before issuing a certificate.';
 if(!['employee','intern'].includes(application.employmentType))return 'Choose employee or intern as the employment type.';
 if(application.assignedTest?.status!=='reviewed')return 'Review the submitted assessment before issuing a certificate.';
 if(application.certificate?.issued)return 'This certificate has already been issued. Download, send, or revoke it instead.';
 return '';
}
module.exports={eligibility};
