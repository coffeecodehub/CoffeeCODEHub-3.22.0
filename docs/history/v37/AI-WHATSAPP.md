# Direct AI-to-WhatsApp inquiry — V3.7

## Exact flow

**Visitor opens Project assistant → accepts privacy notice → agent collects the brief → visitor reviews/edits → explicitly confirms → backend sends directly to WhatsApp 923114909975 → visitor sees the real transport status.**

No assistant Lead, admin inbox or notification queue is created. The `AssistantManager` screen and WhatsApp outbox worker have been removed. Normal contact-form leads and the separate recruitment/certificate/email features have not been removed.

Collected fields: full name, email, phone/WhatsApp, optional business name, city/country, service, project requirements, budget/currency, timeline, optional reference links and preferred contact. All eleven are included in the confirmed outbound message (optional omissions are identified). Validation rejects excess input rather than silently truncating the project requirements. Chat transcripts and private applicant links are not forwarded.

## AI configuration

Use server-side `ASSISTANT_AI_ENABLED=true`, `OPENAI_API_KEY` and `OPENAI_MODEL`. The example model name is configurable; confirm availability in your own API account. The agent uses Responses API strict structured extraction, not a locally trained model. It can extract several fields from a natural-language reply in English/Roman Urdu, then asks for the next missing field. A successful model response containing no facts is not saved as a person's name.

Only the current reply and current-question label are sent to the model, with `store:false`, no tools and no link fetching. Every extracted field is server-validated. The server, never the model or visitor, selects the WhatsApp destination. The model cannot send messages or write CRM records. Provider failure falls back to guided questions and is labelled truthfully. AI requires consent at session creation; enabling the key later does not silently opt an existing guided session in.

`store:false` is not a promise of zero provider retention. Review your provider agreement and public privacy notice. Do not collect passwords, payment-card data or identity documents in this assistant.

## Meta configuration

Set in backend/.env:

```dotenv
WHATSAPP_NOTIFY_TO=923114909975
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_API_VERSION=
WHATSAPP_TEMPLATE_NAME=coffeecodehub_project_inquiry
WHATSAPP_TEMPLATE_LANGUAGE=en
WHATSAPP_APP_SECRET=
WHATSAPP_VERIFY_TOKEN=
```

Use your eligible Meta business sender, a suitable server-side token and a currently supported API version from your app (`vNN.N` format). The Phone Number ID is the numeric **sender resource**, not the destination phone. Arrange a sender/recipient setup that can actually deliver to the supplied phone; do not assume a number can notify itself. Complete applicable test-recipient, opt-in and production requirements in your account. This code does not approve templates or provision accounts.

The backend makes one template request directly to `POST https://graph.facebook.com/{version}/{phone-number-id}/messages` inside the visitor's confirmed submit operation. No admin action is needed. Secrets never appear in public configuration or NEXT_PUBLIC variables.

### Proposed text-body template

Create/approve exactly seven positional body parameters, without mandatory header/media/button parameters. Match the environment language exactly (for example en and en_US are not interchangeable). This is proposed text, NOT a claim of approval:

```text
New CoffeeCODEHub website inquiry.
Reference: {{1}}
Client: {{2}}
Contact: {{3}}
Service / business / location: {{4}}
Requirements: {{5}}
Budget / timeline: {{6}}
References / preferred contact: {{7}}
The visitor confirmed sharing these details for follow-up on WhatsApp.
```

| Parameter | Contents |
|---|---|
| 1 | Generated reference |
| 2 | Full name |
| 3 | Email and phone |
| 4 | Service, business and city/country |
| 5 | Project requirements |
| 6 | Budget/currency and timeline |
| 7 | Reference links and preferred contact |

Supply representative sample parameters during approval. Template category, eligibility and fees are determined by your provider, not by this code. Updating an old approved template that mentions the admin workspace may require resubmission/approval.

### Delivered/read webhooks

Configure a public HTTPS backend URL ending `/api/whatsapp/webhook`, set a strong WHATSAPP_VERIFY_TOKEN and the correct Meta app secret, and subscribe to the **messages** field. GET verifies the subscription token. POST verifies `x-hub-signature-256` against the raw body using SHA-256 HMAC and timing-safe comparison. Only your configured sender ID and expected recipient can advance a receipt.

A unique per-attempt opaque callback value correlates events that arrive before the HTTP response. A late event from an earlier failed attempt cannot overwrite a newer retry. Duplicate/out-of-order events do not downgrade delivered/read. Webhook bodies are not logged. Webhook processing errors return 503 so the provider can retry; events for expired receipts are not retained indefinitely.

## Status and retry rules

| State | Meaning and action |
|---|---|
| unconfigured | No automatic request made. Correct server configuration or explicitly use manual WhatsApp. |
| processing | Confirmed request is being sent; no admin queue. |
| accepted | Meta returned a message ID; not a delivery confirmation. |
| sent | Provider reports sent; not yet confirmed delivered. |
| delivered / read | Verified signed event reported delivery/read. |
| failed | Definite rejection/delivery failure. Explicit retry is offered only when the confirmed fields remain available. |
| unknown | Timeout, interruption, missing message ID or provider server failure. No automatic or blind retry. Check the destination before creating another inquiry. |

A database-backed short lock serializes chat mutations, and a durable processing marker is saved before provider contact. Repeated successful submissions return the existing receipt. A stale processing marker becomes unknown, not queued. Lock release checks its ownership. If acceptance was recorded, fields are purged; a later delivery failure may therefore require a new explicitly confirmed inquiry rather than retaining personal data indefinitely. This is not an exactly-once guarantee across all possible external failures.

## Temporary data, not an admin inbox

A private IntakeSession stores the draft/transport state with hashed access token and a 24-hour expiry. Every access checks expiry. MongoDB TTL deletion is asynchronous; backups may have their own retention. Fields/messages are cleared when provider acceptance or delivered/read is recorded. After that, only limited receipt metadata remains until expiry. Abandoned/failed/unknown drafts expire instead of becoming CRM records.

Old V3.6 assistant Leads are hidden from normal admin list/get/update/delete/export/dashboard queries but are **not deleted from your existing database**. No destructive migration runs automatically. Old V3.6 chats are not silently submitted; a versioned new session is required.

## Manual fallback

When sending is unconfigured or definitely failed and details remain available, Open WhatsApp with my details uses a prefilled message to the supplied phone. The visitor must press Send in WhatsApp. Opening the link alone is not delivery. Manual fallback is not displayed for uncertain sends because it could duplicate an already accepted request.

## Staging test before production

1. Use a clearly labelled dummy inquiry and correct privacy/confirmation handling. Verify all eleven fields in the received message.
2. Enable the actual AI key; test multiple details in one reply, corrections, optional skips, invalid email and model failure. Check the displayed mode.
3. Configure the approved template and test recipient. Confirm the direct send needs no admin inbox or approval. Inspect the destination phone, not only the HTTP result.
4. Configure signed webhooks and verify accepted → sent → delivered/read. Reject bad signatures and events for other sender IDs.
5. Test repeated clicks, token expiry, 4xx rejection, timeout, 5xx, process interruption and explicit retry. An uncertain send must not be blindly duplicated.
6. Confirm no new Lead/source:assistant document is created, and temporary fields are scrubbed after acceptance. Do not use real sensitive customer details for testing.

## Official external contracts

OpenAI structured outputs: https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses

Meta official Cloud API collection: https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api

Meta official Messages collection: https://www.postman.com/meta/whatsapp-business-platform/folder/o48mro7/messages

These references describe external integration requirements; they do not establish that your credentials or account were tested. Provider calls were mocked in this release's automated tests.
