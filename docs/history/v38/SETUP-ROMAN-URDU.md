# CoffeeCODEHub V3.8 — Setup aur changes

## Is ZIP mein kya hai?

Poora Next.js frontend, Express backend, admin panels, tests aur assets. Approved logo wohi retained hai; naya logo concept nahi banaya. Latest upload V3.6 tha, is liye V3.7 ke approved logo aur direct WhatsApp corrections bhi carry forward kiye hain.

Hero video screen ke mutabiq cover hoti hai, muted autoplay/loop hai aur Pause control nahi. Hero card mein image/text overlap alag layout regions se fix kiya. Team photos contain mode mein poori visible hain, cards compact hain. Already cropped saved images ki missing sides wapas nahi aa sakti; originals dobara upload karein.

About/Services mein 3 local illustrative animated previews aur subtle animations hain. Yeh existing project imagery se banaye hain, Instagram/LinkedIn ki downloaded videos nahi. Admin → About & Media se videos/cover/placement change karein. Existing custom gallery ko overwrite nahi kiya.

Agent mein generated headset icon aur chat Q&A hai. Configured AI website/project sawalon ka jawab de kar details collect karta hai. AI key ke baghair limited website FAQ + guided inquiry available hai. User details review/edit karke confirm kare to complete brief seedha WhatsApp 923114909975 par send request hoti hai. Assistant ka admin inbox/lead nahi banta.

## Backup aur environment

Purane project, database, backend/.env, frontend/.env.local aur local uploads ka backup rakhein. Real env files ko examples se overwrite mat karein. Existing DB ke liye SEED_DEFAULTS=false rakhein.

Fresh setup mein root folder se:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

MongoDB, strong JWT secret, admin credentials aur URL values apni configure karein. Frontend defaults localhost:3000 aur backend localhost:5000 hain.

## Install aur run

Node.js >=22.16.0 use karein. Extracted folder ke root mein:

```bash
npm run setup
npm run check
npm test
npm run doctor
```

Pehle terminal mein `npm run dev:backend`, doosre mein `npm run dev:frontend`. Admin /login/admin aur applicant portal /application par hain. Deployment se pehle `npm run build` successful hona zaroori hai.

## AI aur automatic WhatsApp — important

Sirf phone number likhne se automatic sending authorize nahi hoti. backend/.env mein OPENAI_API_KEY/OPENAI_MODEL aur ASSISTANT_AI_ENABLED=true chahiye; Meta ke WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID (sender resource ID), supported WHATSAPP_API_VERSION aur approved template chahiye. Destination WHATSAPP_NOTIFY_TO=923114909975 retained hai.

Exact seven-parameter template, consent, retries aur signed webhook setup docs/AI-WHATSAPP.md mein hain. Backend restart karein. Keys frontend ya chat mein share na karein. WhatsApp API set na ho to manual fallback mein visitor ko Send press karna hoga; woh automatic delivery nahi hai.

## Purane features

Join → information submit → foran quiz. Admin → Quizzes se edit. Portal se wapas aa kar Apply for Certificate aur status/download. Recovery aur certificate emails ke liye SMTP/Resend configured hona chahiye. Certificates aur Employee Cards ke alag panels retained hain. Images ke liye Cloudinary ya persistent upload directory chahiye.

401 login ho to npm run doctor; intended admin password reset ke liye MONGO_URI/ADMIN_EMAIL/ADMIN_PASSWORD verify karke npm run admin:reset karein. DB delete na karein.

## Actual validation

199 tests pass:145 backend +54 frontend, zero skips. 174 source files syntax-parse pass; source/local-import checks pass. Six viewport sizes par isolated layout checks aur five videos ki actual native browser play/loop checks pass.

Full Next.js production build complete nahi hua: `sh: 1: next: not found`; dependencies install ke liye registry error `EAI_AGAIN registry.npmjs.org`. Is wajah se complete Next.js hydration/end-to-end, aapka MongoDB/login, cloud upload, live AI/WhatsApp/email delivery verified nahi hain. Unit/provider tests mocks use karte hain. Production-tested ka claim nahi hai.

Live replace karne se pehle apne configured staging par: build → login/upload/save → home video and chat → WhatsApp delivery → application/instant quiz → leave/return/recovery → certificate request/issue/email ko test karein. docs/VALIDATION.md mein detailed checklist hai.
