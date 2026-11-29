# CoffeeCODEHub 3.22 — pehle yeh parhein

**Is release mein AI Sales Agent ka Command Center add hua hai.** Aap aik research goal dein, plan dekhein, phir us mission ka kaam aur result aik jagah monitor karein.

Release date: 29 November 2026. Source package aur local verification complete hain. Aapke production database, domain, Gmail aur Calendar par deployment acceptance alag step hai. Test results `docs/RELEASE-VERIFICATION-3.22.md` mein hain.

## 1. System ka flow

1. **Goal:** “Lahore ke 5 restaurants ke liye website-development opportunities research karo.”
2. **Plan:** City, industry, service, batch size, total limit aur draft language review karein.
3. **Research:** Worker public business websites ko limited scope mein check karta hai; observations aur source URLs record hote hain.
4. **Draft:** Selected service aur observed information se message draft banta hai.
5. **Eligibility:** Contact verification, permission evidence, suppression aur policy check hoti hai.
6. **Outreach:** Approved campaign, approved content, eligible contact, live provider aur running worker milne par sending ho sakti hai.
7. **Conversation:** Incoming reply se next action decide hota hai. Human request ya commercial decision team review mein jata hai. Confirmed available meeting slot par calendar booking ho sakti hai.

Research score ka matlab available evidence hai. Yeh customer ki buying interest, budget ya email permission ka proof nahi hai. “Draft prepared”, “enrolled”, “accepted by mail provider” aur “meeting confirmed” ke counters alag hain.

## 2. Roz ka main screen

Admin login ke baad **AI Sales Agent → Command center** kholein.

| Screen | Aap ka kaam |
| --- | --- |
| What should the agent work on? | Goal likhein aur Prepare my plan dabayein. |
| Review before starting | Targets, limits aur enrollment policy parhein. Phir Start this research plan. |
| Your missions | Research, draft, eligibility aur errors dekhein. Zaroorat par Pause mission. |
| Needs your attention | Held contacts, missing permissions, provider errors aur team-review items resolve karein. |
| Recorded results | Saved records se nikle results dekhein. Provider acceptance inbox delivery ka proof nahi hai. |
| Tools & settings | Purane Research, Companies, Prospects, Draft review, Auto sales, Website AI aur setup controls yahan hain. |

**Pause mission** linked campaign ko bhi rokta hai. **Resume mission under current rules** current policy ko use karta hai; approved-template mission eligible contacts par dobara kaam kar sakta hai. **Complete & stop mission** final action hai aur linked campaign rokta hai. Saved research rehti hai; completed mission resume nahi hota.

Research khatam hone ke baad mission conversations monitor karne ke liye running reh sakta hai. Isay sirf research-count complete hone par complete karna zaroori nahi.

## 3. Dono enrollment choices

### Review each prepared message

Yeh default hai. AI draft banata hai; owner editor mein dekhta hai. Draft ko reviewed mark karna apne aap email send nahi karta. Eligible contact aur Auto sales ke campaign controls se enrollment/sending manage hoti hai.

### Approved template for existing eligible contacts

Plan screen exact English subject/body aur substitutions dikhata hai. Mission us approved deterministic template se existing eligible contacts enroll kar sakta hai. AI-written personalized drafts phir bhi separate review mein rehte hain. Template revision, published service copy aur approved global-policy revision badalne par dobara review zaroori hai.

Live transport aur policy disabled hon to email nahi jati. Public website par mila email address apne aap eligible contact nahi ban jata.

## 4. Language support ki boundaries

Website chatbot latest meaningful customer language aur explicit language request use karta hai. Short replies conversation context se samajhe jate hain; human takeover active ho to AI reply tab tak paused reh sakta hai jab tak admin hand back na kare.

Command goals ke liye English/Roman Urdu aur structured selections available hain. Draft-language choices: English, Roman Urdu, Urdu, Arabic, French, Spanish, German, Chinese, Japanese, Portuguese aur Italian. Model unavailable ho to English evidence template aur us ka fallback reason saaf dikhaya jata hai; translation complete hone ka ghalat label nahi diya jata.

Automatic first-email template abhi English hai. Meeting/follow-up/footer templates English, Roman Urdu, Urdu, Arabic, French aur Spanish mein hain. Unsupported transactional language team review mein jati hai. Har possible language ya dialect ki quality ki guarantee nahi di gayi.

## 5. Research kahan tak supported hai?

Cities: Karachi, Lahore, Islamabad, Dubai, Abu Dhabi, London, Birmingham, New York, Austin, Riyadh aur Jeddah. Har city ka discovery scope central area ka takriban 5 km sample hai.

Industries: restaurants, salons/hairdressers, travel agencies, hotels aur dentists. Services aapke published CoffeeCODEHub content se aati hain.

- Batch: 1–20 businesses; mission total: 1–100.
- Discovery once ya daily; provider coverage ki wajah se requested count se kam businesses mil sakte hain.
- Existing public website research ke liye zaroori hai; “businesses without a website” automatic filter supported nahi hai.
- Unsupported city/industry ko silently replace nahi kiya jata. Targets select karein ya existing Research tool mein reviewed public website URLs import karein.

## 6. Existing Windows installation upgrade

Complete ZIP ko naye sibling folder mein extract karein. Purane project par files overwrite na karein.

Naye extracted folder ke andar se:

```powershell
node .\scripts\upgrade-from.cjs --from "C:\path\to\your\old\CoffeeCODEHub-3.21.0" --install --verify
```

Chat mein diya gaya single PowerShell block actual current folder aur downloaded ZIP locate karta hai; us mein placeholder edit karne ki zaroorat nahi. Sirf code block copy karein, `(base) PS ...` prompt aur output copy na karein.

Installer:

- Release manifest verify karta hai.
- Purani `backend/.env`, `frontend/.env.local` aur default `backend/uploads` nayi copy mein lata hai.
- Database URL aur encryption keys preserve karta hai; database ko copy, reset ya connect nahi karta.
- Custom upload directory ho to usi existing location ko retain karta hai.
- Nayi copy mein outgoing delivery disabled, workers cron mode, seeding/password sync off rakhta hai.
- Lockfiles se dependencies install aur isolated code/build verification karta hai.
- Purani installation ko preserve karta hai. Kisi running Node process ko khud stop nahi karta.

Installer mein failure ho to usi extracted folder se command dobara chal sakti hai. Staged policy manually change ki gayi ho to installer use silently reset nahi karega.

Purane frontend/backend terminals Ctrl+C se stop karne ke baad naye folder mein do terminals:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

Local staged copy mein jobs cron mode mein hain. Research/website queues ka bounded pass:

```powershell
npm run jobs:once
```

Har pass kuch queued work karta hai. Complete discovery → research → draft ke liye aglay scheduled passes lag sakte hain. Local continuous processing ke liye `CCH_BACKGROUND_WORKER=in-process` set karke backend restart karein, ya schedule use karein. Dono ek sath configure na karein.

## 7. Deployment files

Complete source ZIP local development/backup ke liye hai. Hostinger upload ke liye frontend aur API ke separate ZIP diye gaye hain. Dono ka project directory archive root hai. API ZIP mein `backend/` aur `knowledge/` saath rehna chahiye.

Detailed instructions: `docs/HOSTINGER-DEPLOYMENT.md`. Website launch se pehle actual domain/origins, private environment, persistent uploads, MongoDB aur scheduler verify honge. Existing Google vault/encryption keys preserve karein.

Hostinger managed Node hosting ke liye scheduled `managed-jobs.js` use karein. VPS persistent worker chala sakta hai. Sirf env mein `cron` likhna schedule create nahi karta.

## 8. Useful commands

| Command | Maqsad |
| --- | --- |
| `npm run verify:release` | Isolated backend/frontend tests, imports, simulations, production build. Real delivery test nahi. |
| `npm run ai:check` | Current AI configuration/public knowledge check, no model request. |
| `npm run ai:diagnose` | Synthetic live model request; quota use ho sakti hai. |
| `npm run sales:missions` | Mission worker ka aik bounded pass; research separately process hoti hai. |
| `npm run jobs:once` | Configured cron-mode queues ka aik pass. Live env ho to authorized outbound jobs bhi chal sakte hain. |
| `npm run deploy:check -- --config-only` | Website deployment configuration review. |
| `npm run test:integration:missions` | Disposable local MongoDB par fixture integration; `CCH_TEST_MONGO_URI` chahiye. |

`npm run ai:check` mein Groq ab supported hai. Configuration available ka matlab real provider request pass hona nahi; `ai:diagnose` actual inference ko separately report karta hai.

## 9. Deployment acceptance jo abhi baqi hai

Asli MongoDB workflow, Hostinger scheduler, current account ka Groq request, owned test inbox par Gmail receipt, Calendar event/invitation aur public domain par complete browser flow verify karna baqi hai. Existing tested code aur fixture checks in live checks ko replace nahi karte. Production outreach is upgrade package se automatically enable nahi hoti.
