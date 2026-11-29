# Windows quick start — 3.18.1

Read **START-HERE-BUILD-FIX.md**.

Extract into a fresh folder in Downloads and open **CoffeeCODEHub-3.18.1** in VS Code.
You do not need to change your Windows username or move the project to C:\\.
Copy the working local-test environment files into backend/.env and frontend/.env.local.
Keep secrets, database and uploads stable. Never copy an old .next folder.

```powershell
npm run setup
npm run test:buildfix
npm run build:diagnose
npm run verify:release
```

Start two separate terminals with `npm run dev:backend` and `npm run dev:frontend`.
Keep real sending off until the actual build and owned-account acceptance pass.
