# CoffeeCODEHub — Self-hosted AI and Admin Knowledge (Roman Urdu)

## Concept

Do independent cheezein hain:

1. **Knowledge base:** Admin → AI Knowledge me verified company FAQs, service details aur policies add karo. Yeh instant Q&A replies de sakta hai, bina kisi external LLM key ke. Isay model training nahi kehte.
2. **Self-hosted model:** Apne PC ya private server pe local model run karo. Backend is model ko context bhej kar visitor ke naye questions ka contextual answer mangta hai. Model ka original training kisi aur ka ho sakta hai; apne data par fine-tuning alag project hai.

## Development setup (optional)

- Official Ollama install karein: https://ollama.com
- Computer mein `ollama pull qwen2.5:3b` chalayein; model availability/hardware compatibility verify karein.
- `ollama serve` se inference process chalayen (some platforms background service already start kar dete hain).
- Backend `backend/.env`:

```dotenv
ASSISTANT_AI_ENABLED=true
ASSISTANT_PROVIDER=self-hosted
ASSISTANT_LOCAL_URL=http://127.0.0.1:11434
ASSISTANT_LOCAL_MODEL=qwen2.5:3b
```

If Ollama on another **private** server, `ASSISTANT_LOCAL_URL` is that server's trusted internal URL. Do not expose unauthenticated Ollama ports publicly; add network firewall, authentication at the reverse proxy and TLS where appropriate. Do not put these values or API tokens in `NEXT_PUBLIC_*`.

## Inference workflow

Visitor message → existing consent/token-safe session → public CMS + admin knowledge → trusted answer match → optional local model (if running and enabled) → validated inquiry flow → user confirms → separate WhatsApp delivery endpoint. The model is never authorized to send WhatsApp or access private applicant records directly.

## Improving accuracy

- For every service, add high-quality answers to genuine user questions.
- Maintain service/portfolio/policy content in CMS; unpublished material must not enter public context.
- Create a test set of 100+ representative English/Roman Urdu questions with expected answers.
- Include "I don't know" behavior for private, unknown or unverified claims.
- Track answer precision, incorrect claims, safety, latency and escalation rates; do not silently auto-learn from private visitor chats.
- Separate evaluation, retrieval improvement and actual fine-tuning. Fine-tuning needs curated permissioned training examples and GPU/compute.

## Hosting constraint

Vercel can host the Next.js frontend, and Render can host the Express API. A free-tier instance may not have the RAM/compute to run an LLM, so use a separate machine/private model server, or start with FAQ retrieval-only mode. Avoid promises of millisecond model responses without latency testing.

## Existing WhatsApp integration

The existing Meta Cloud API setup remains separate (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, etc.). No inquiry is sent until user explicitly reviews and confirms the details. A Meta sender and approved WhatsApp template are still required for automatic delivery.
