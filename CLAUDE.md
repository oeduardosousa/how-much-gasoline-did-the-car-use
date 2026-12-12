# Project rules

Fuel-use estimator for Brazilian cars (en, pt-BR, es). Product and scope: BRIEF.md. Design context: PRODUCT.md, DESIGN.md.

- Use the stack documented in BRIEF.md (Next.js App Router, TypeScript, Tailwind, next-intl, static JSON car data). Changing it needs my approval.
- Test before committing: lint, typecheck, unit tests, and the build once it exists. Commit each completed, verified step with a clear message.
- Never push or force-push. Never commit .env files or secrets.
- `.env*` stays in .gitignore. Only safe example templates (`.env.example`, placeholder values) are allowed.
- Never expose secrets in code, logs, browser bundles or chat. The only key allowed in the browser is a Google Maps key restricted by website and by API. Gemini and Routes keys stay server-side.
- Never invent car data, prices or claims. Every figure cites its source. Label every estimate as an estimate.
- Gemini only extracts trip details. Deterministic, tested code does all math.
- All interface text goes through translation files in en, pt-BR and es. No hard-coded UI strings.
- Use emil-design-eng for animations and interactions, and Impeccable for design and UI audits.
- Get my approval before any production deploy or production setting change.
