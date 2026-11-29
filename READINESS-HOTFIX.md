# CoffeeCODEHub 3.21.0 - readiness startup hotfix

Date: 25 November 2026. This is a narrow correction to the readiness checker and root command forwarding. Application features, UI, credentials and database data are unchanged.

## Reproduced failure

A fresh source download without installed backend dependencies produced the exact generic error reported by the user for both deploy:check and sales:check. main() tried to require dotenv before building its report; a broad catch hid MODULE_NOT_FOUND. Missing .env alone does not cause this generic error when dependencies are installed. This reproduces a concrete cause, but does not inspect the user's actual machine.

## Fix

- Missing/unloadable dotenv or mongoose now yields a structured failing check with the package name, safe errorCode and install instructions.
- Environment-file read errors and unexpected startup exceptions retain an explicit safe category/stage, without raw exceptions, secrets or private paths.
- Missing Mongo configuration is distinguished from an attempted database connection. Authentication and read-permission failures get specific safe guidance.
- Root sales:check runs the Node entrypoint directly so --config-only reaches the script.
- Genuine failures still exit nonzero. Config-only never claims database or live readiness.

## Apply the small patch on Windows PowerShell

Download CoffeeCODEHub-3.21.0-Readiness-Fix.zip into Downloads. Open PowerShell in the existing project root (the folder containing backend, frontend and package.json):

```powershell
$patch = Join-Path $env:USERPROFILE 'Downloads\CoffeeCODEHub-3.21.0-Readiness-Fix.zip'
if (-not (Test-Path -LiteralPath $patch)) { throw 'Download the readiness patch into Downloads first.' }
Expand-Archive -LiteralPath $patch -DestinationPath . -Force
npm pkg set "scripts.sales:check=node backend/scripts/sales-agent-preflight.js"
npm run setup
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Share the npm install error before continuing.' }
npm run deploy:check
npm run sales:check
```

The patch ZIP contains two checker files, a new regression test file and this note. Existing .env files remain in place. npm run setup installs the lockfile dependencies for backend and frontend; it does not configure live accounts. If backend/.env is absent, retain/copy the existing working environment from the previous project or configure the required values privately. Never paste private credentials into a chat log.

You can resolve the reproduced missing-dependency condition even before applying the patch by running npm run setup from the project root. The patch makes future startup failures actionable.

Website deployment checks intentionally require production settings and HTTPS origins. A development environment may therefore produce structured requiredFailures after the startup problem is fixed; those are configuration findings, not the previous checker crash. Do not enable live sending merely to make a check green.

## Verification of this hotfix

- Readiness suite: 20/20 pass (12 existing plus 8 new meaningful startup regressions).
- Fresh source without dependencies: website/sales targets, root/backend working directories, paths containing spaces and an apostrophe; all emit structured DEPENDENCIES_MISSING with no raw secret/stack output.
- Missing mongoose: correctly identified as a dependency failure, not a network/credentials failure.
- Root npm run sales:check -- --config-only: argument forwarding verified.
- Updated API ZIP: independently extracted; npm ci installed 162 packages; both actual npm readiness commands passed configuration-only checks with synthetic settings. Database readiness correctly stayed false and no provider request was sent.
- Frontend deployment ZIP bytes are unchanged from the original verified 3.21.0 release.

Exact hotfix results and the current API SHA-256 are in docs/validation-v321/readiness-hotfix/. Parent validation files and the PDF record the original full 3.21.0 verification before this narrow hotfix; the original API hash there is superseded by readiness-hotfix/package.json. The full 850-test, Mongo and browser suites were not rerun for this diagnostic-only hotfix.
