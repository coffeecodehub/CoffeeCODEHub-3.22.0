# V3.9.6 security and certificate changes

Exactly three security issues were addressed without changing the public UI:

1. **Sensitive certificate asset exposure** — public `GET /api/settings` no longer returns certificate signatures/stamp settings. The authenticated admin view is now `GET /api/settings/admin`.
2. **Applicant token leakage surface** — application portal credentials are accepted only through `X-Application-Token`, not URL query parameters or JSON body token fallbacks.
3. **Public lead abuse / resource amplification** — project-request creation now has a dedicated hourly limiter plus bounded, validated fields and bounded custom form data before database/email processing.

Certificate changes: the supplied `Elegant Blue and Gold Certificate Template(1).png` is the immutable certificate base for previews, PNG exports, PDF exports and emailed certificates. The Certificates admin section now includes an authenticated **Preview template** button.
