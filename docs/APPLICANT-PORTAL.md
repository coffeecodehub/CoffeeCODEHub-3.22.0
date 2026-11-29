# Applicant assessments and certificates

## Application and quiz

1. Open **Team → Join our team**. Enter the applicant’s details, role and email. After submission the quiz opens in the same form. The applicant can also keep the private application link and resume in the portal.
2. The server saves a copy of the questions and answer key when it creates the application. Frontend, backend, mobile, SEO and social media applicants get specialty questions. Other known roles use their department quiz. Unrecognized roles use General teamwork. Under **Admin → Quizzes**, an administrator can edit these templates. A saved department template applies to its roles until a more specific one is saved. Existing attempts keep their questions.
3. The applicant chooses an answer to each question and submits. The server scores the saved questions. Recruitment shows the submitted answers and the score. With the certificate portal enabled, the submission also opens the certificate request.
4. Both the instant quiz and the certificate portal start enabled on a fresh installation. An existing installation keeps its saved settings. To reopen them, use **Admin → Recruitment → Enable instant quiz & certificate portal**.

## Review and delivery

1. Sign in to **Admin → Recruitment**, select **Quiz awaiting review**, and open the applicant. Review each answer, select the employment type and record any review notes.
2. Choose **Approve review & open certificate** or **Decline after review**. An approval opens Certificates with that applicant selected.
3. Check the applicant’s saved email, recipient name and role. Choose **Preview certificate** and then **Issue & email certificate**. Newly issued PDFs include the recipient’s role and issue date. Each certificate has a unique number and verification page.
4. **Email accepted** means the configured mail provider accepted the PDF for the email on the application. If email is blocked or unavailable, the issued document stays available. Configure SMTP or Resend, check the notification settings, open the existing certificate and choose **Email certificate**. If an earlier delivery was accepted or uncertain, check the mail provider and recipient before confirming a resend.
5. In **Portal**, the applicant can see the review status, certificate download and email status. Revoking the certificate disables public verification and future downloads.

## Private links and returning applicants

The private portal link grants access to that application. The applicant can copy it, save it on a personal device for 30 days, or remove it from the browser. An assessment email reminder preserves a currently valid application link. If existing access has expired, the admin can generate a fresh assessment link while the quiz is open.

From another device, open **Portal → Email my secure access link** and enter the email originally used to apply. The response is the same for known and unknown addresses. The recovery email's link expires after 20 minutes. Choosing **Restore my applications** rotates private access for the ten most recent applications on the address and invalidates their earlier links. Copy the new private link before leaving if browser storage is unavailable.

Set `FRONTEND_URL` to the public frontend origin. Applicant acknowledgements and recovery messages need SMTP or Resend, a configured sender and a running assessment email worker. Keep `OUTBOX_ENCRYPTION_KEY` stable (or the existing `JWT_SECRET` if a separate key is absent). `CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true` blocks delivery. Owner notifications use the configured owner email and notification worker. The quiz, review and certificate record remain available without mail delivery.
