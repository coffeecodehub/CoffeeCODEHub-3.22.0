# CoffeeCODEHub V3.9 — setup aur zaroori notes

## Is release mein

Latest uploaded ZIP par kaam hua hai. Hero navbar ke neeche properly fit hota hai; heading, buttons, showcase aur dono badges normal desktop screen mein visible hain. Baqi theme aur approved logo retain hain. Back-button gaps, icon-only agent aur continuous chat typing fix hain. Home ka repeated last CTA useful information se replace hua hai.

Services ki 8 categories ke liye 8 alag real Pexels footage sources hain. About mein design, coding aur team collaboration ke clips hain. Purani 3 image-animation videos remove hain. Yeh clients/hamari team ki recordings ka claim nahi.

## Videos ke bare mein clear baat

Is ZIP mein nayi footage ke researched MP4 URLs hain, downloaded MP4 binaries nahi. Yahan internet se binary download DNS error ki wajah se nahi ho saka. Website internet available ho to publisher CDN se load karne ki koshish karti hai. Project ke andar permanent local copy ke liye root folder mein:

```bash
npm run media:download
npm run media:check
```

Yeh command Node aur internet se actual videos download karti hai. Har successful file ke baad manifest update hota hai; failed download ko success nahi dikhati. FFmpeg installed ho to smaller files ke liye `npm run media:download -- --compact` use karein. Complete cache ke liye check mein 9/9 aana chahiye. Failed clip ka source page docs/STOCK-VIDEO-SOURCES.md mein hai. New CDN videos ki live playback is environment mein verify nahi hui.

## Existing project par apply

Apna backend/.env, frontend/.env.local, database aur uploads ka backup rakhein. Real values ko placeholders se overwrite na karein. Database reset ki zaroorat nahi.

```bash
npm run setup
npm run media:download
npm run check
npm test
npm run build
```

Do terminals: `npm run dev:backend` aur `npm run dev:frontend`. Pehle local/staging mein verify karein, phir live deploy.

## Tests

212 Node tests pass. 178 source syntax checks pass. Isolated browser mein 34 layout scenarios, 12 chat interactions aur 5 local-fixture player checks pass. Ordinary desktop/mobile screen sizes par no horizontal overflow. Bohat chhoti/landscape screen ya extra-long admin text par content cut karne ke bajaye naturally scroll karega.

Full Next.js build yahan run nahi ho saka (`next: not found`), aur real DB/AI/WhatsApp/email delivery test nahi hui. Browser QA isolated React 18 harness thi, complete Next.js React 19 website nahi. Existing backend logic is release mein change nahi kiya.
