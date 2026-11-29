# CoffeeCODEHub AI Agent — API Setup (Roman Urdu)

Is project ka AI agent do external services use karta hai:

1. **OpenAI Responses API** — visitor ke valid questions answer karne aur inquiry details ko structured fields mein samajhne ke liye.
2. **Meta WhatsApp Cloud API** — visitor ki confirmed details ko CoffeeCODEHub ke configured WhatsApp number par direct bhejne ke liye.

Secrets sirf **backend/.env** ya Render ke backend Environment Variables mein jayengi. Vercel/frontend mein `OPENAI_API_KEY`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET` ya doosri secret values kabhi mat rakhna.

## 1) OpenAI API

OpenAI Platform par API key create karein. Backend environment:

```dotenv
ASSISTANT_AI_ENABLED=true
OPENAI_API_KEY=YOUR_REAL_OPENAI_API_KEY
OPENAI_MODEL=gpt-6-luna
```

`gpt-6-luna` fast/cost-sensitive conversational workload ke liye achha default hai. Zyada reasoning/quality chahiye ho to apne API account mein available compatible Responses API model, for example `gpt-6.1-sol`, test kar sakte hain. Project hard-coded model use nahi karta; `OPENAI_MODEL` environment variable se model change hota hai.

Code direct server-side request karta hai:

```text
POST https://api.openai.com/v1/responses
Authorization: Bearer OPENAI_API_KEY
```

Agent Structured Outputs / JSON Schema use karta hai. User ke messages ko blindly WhatsApp par nahi bhejta: server extracted values dobara validate karta hai, visitor review karta hai, phir explicit confirmation ke baad delivery hoti hai.

## 2) Meta WhatsApp Cloud API

Meta Developers / WhatsApp Business setup se sender ka **Phone Number ID**, server token aur supported Graph API version lein.

```dotenv
WHATSAPP_NOTIFY_TO=923114909975
WHATSAPP_ACCESS_TOKEN=YOUR_META_SERVER_TOKEN
WHATSAPP_PHONE_NUMBER_ID=YOUR_SENDER_PHONE_NUMBER_ID
WHATSAPP_API_VERSION=YOUR_CURRENT_GRAPH_VERSION
WHATSAPP_TEMPLATE_NAME=coffeecodehub_project_inquiry
WHATSAPP_TEMPLATE_LANGUAGE=en
```

Important:
- `WHATSAPP_NOTIFY_TO` recipient number hai.
- `WHATSAPP_PHONE_NUMBER_ID` recipient phone nahi; Meta ka sender resource ID hai.
- Production ke liye temporary developer token par depend na karein.
- Approved WhatsApp template ka **name aur language exactly environment variables se match** hona chahiye.

Backend message send endpoint:

```text
POST https://graph.facebook.com/{WHATSAPP_API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages
```

Current project seven positional template values bhejta hai:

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

## 3) WhatsApp delivered/read webhook (recommended)

```dotenv
WHATSAPP_APP_SECRET=YOUR_META_APP_SECRET
WHATSAPP_VERIFY_TOKEN=YOUR_RANDOM_VERIFY_TOKEN
```

Meta webhook callback:

```text
https://YOUR-BACKEND-DOMAIN/api/whatsapp/webhook
```

Subscribe to the WhatsApp **messages** field. Project signed webhook payload verify karta hai aur accepted/sent/delivered/read status track karta hai.

## 4) Render backend mein kya set karna hai

Render → Backend Web Service → Environment mein minimum AI/WhatsApp values:

```dotenv
ASSISTANT_AI_ENABLED=true
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-6-luna
WHATSAPP_NOTIFY_TO=923114909975
WHATSAPP_ACCESS_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
WHATSAPP_API_VERSION=...
WHATSAPP_TEMPLATE_NAME=coffeecodehub_project_inquiry
WHATSAPP_TEMPLATE_LANGUAGE=en
WHATSAPP_APP_SECRET=...
WHATSAPP_VERIFY_TOKEN=...
```

Existing MongoDB/JWT/email/Cloudinary variables bhi preserve karein.

## 5) Local verification

Project root se:

```bash
npm run doctor
npm test
```

Phir backend + frontend run karke:
- Agent se normal service question poochein.
- Roman Urdu question test karein.
- Project brief mein multiple details ek reply mein dein.
- Invalid email/phone test karein.
- Final review edit karein.
- Confirm send ke baad destination WhatsApp phone par actual message verify karein.
- Sirf HTTP “accepted” ko delivery confirmation na samjhein; webhook delivered/read status alag hai.

## Official references

OpenAI API quickstart:
https://developers.openai.com/api/docs/quickstart

OpenAI Responses API:
https://developers.openai.com/api/reference/resources/responses/methods/create

OpenAI Structured Outputs:
https://developers.openai.com/api/docs/guides/structured-outputs

Meta WhatsApp Business Platform Messages:
https://www.postman.com/meta/whatsapp-business-platform/folder/o48mro7/messages
