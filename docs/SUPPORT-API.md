# CoffeeCODEHub support chat

The website chat and the Support inbox use the Express API under `/api/support`. Admin → AI Sales → website AI tests uses the same published-content answer engine as the visitor chat when `SUPPORT_WEBSITE_ONLY=true`.

## Visitor flow

1. Open the assistant, enter an email address and phone number, and agree to follow-up. A new chat creates one support lead.
2. Ask “How long does an app take?” The reply includes the published planning range and a link to the app service page. Questions without a confirmed answer can go to the team using **Talk to the team**.
3. Ask “Can we book a call?” The request appears in Admin → Support. If a booking page is configured, **Choose a meeting time** opens it. Complete the provider’s appointment flow to receive its confirmation. The chat records a request and the admin can continue the conversation there.

## Website knowledge

Use `SUPPORT_AI_PROVIDER=knowledge` and `SUPPORT_WEBSITE_ONLY=true` to answer from approved public content without model credentials. The optional Ollama selector chooses relevant public excerpts. A missing model falls back to retrieval. The answer includes public website links where applicable. An approved standalone FAQ can answer a question without having a public page to link.

Run `npm run website:train` from the project root with your site’s MongoDB configured. The command fits the retrieval index using that database’s published content. The title-matching self-check measures retrieval on indexed titles. Review actual visitor questions separately. The corpus includes active catalog services, their timing notes, approved FAQs, public contact details, About, published projects, blog posts, and active team profiles. Unpublishing content removes it from future answers after cache invalidation.

## Session and messages

| Method and path | Behavior |
| --- | --- |
| POST `/conversations` | Body includes `email`, `phone`, `consent: true`, and optional `name` and `pageUrl`. Returns a conversation ID and one secret session token. |
| POST `/conversations/:id/messages` | Send `text` and a unique `clientMessageId`. A new saved message returns 202. Retrying the same message ID with identical text returns the existing message. |
| GET `/conversations/:id` | Returns the latest messages, queue progress, human-mode flag, and applicable public source or booking links. |
| GET `/conversations/:id/events` | Server-sent updates for the active chat. The widget also polls while visible. |

Visitor reads and writes to a conversation require `X-Support-Token`. Messages accept 1–1,800 characters. The browser keeps the visitor token in session storage. Only a token hash is persisted on the server. Contact lead page references exclude query strings and fragments.

## Admin settings and handoff

Authenticate using an existing admin JWT. In **Admin → Support → Meeting booking page**, paste a public HTTPS Calendly URL or a Google Calendar appointment schedule URL and save. Use a direct link without query parameters. The initial default comes from `SUPPORT_BOOKING_URL`. Saving an empty field disables the visitor booking link. The separate admin sales agent books approved appointments through its connected Google Calendar.

| Method and path | Behavior |
| --- | --- |
| GET / PUT `/admin/config` | Read or set global human availability, holding-message delay, notification settings and optional `bookingUrl`. |
| GET `/admin/conversations?status=open&q=alice` | List recent conversations, unread counts and flags for human attention. |
| GET `/admin/conversations/:id` | Read the visitor, AI, system and admin transcript, including any recorded meeting request. |
| POST `/admin/conversations/:id/reply` | Send `text` as the human agent. |
| PUT `/admin/conversations/:id/handoff` | Choose `human`, `ai` or `auto`. Auto follows global availability. |
| GET `/admin/events` | Subscribe to inbox updates. |
| GET `/admin/notifications` | View queued notification delivery statuses. |
| POST `/admin/test-notification` | Queue a test notification. Delivery depends on the configured transport and worker. |

A human takeover pauses automatic replies in that conversation. To resume, choose **Hand back to AI**. Booking-link changes apply when visitors refresh their transcript, including earlier meeting requests.
