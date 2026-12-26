# ConsoleDen

This Cloudflare Worker serves the rental site at / and the partner workspace at /admin. A SQLite-backed Durable Object stores enquiries, transactions, inventory and item history. Each physical unit has a unique item ID. Registering an item is independent of spending. Reuse its ID when recording a purchase or write-down.

## Local setup

Use Node 22.13 or newer. Run `npm install`, `npm test` and `npm run dev`. For local access, supply four independent random passphrases of at least 16 characters in the ignored .dev.vars file using the variable names below. The build reassembles the embedded customer website from its ordered parts.

## Cloudflare

Connect this repository to Workers Builds with production branch main, repository root, build command `npm run build` and deploy command `npm run deploy`. The Worker migration creates a new SQLite-backed Durable Object. Keep all partner passphrases in encrypted Worker runtime secrets. Each login is unavailable until its own secret is set. Use the partner's first name as the username.

- Deepak uses LOGIN_DEEPAK
- Mayur uses LOGIN_MAYUR
- Suraj uses LOGIN_SURAJ
- Karan uses LOGIN_KARAN

For CLI deployment use `npm run deploy` and `npx wrangler secret put LOGIN_DEEPAK` for each corresponding secret. Use different, randomly generated passphrases. The public enquiry form operates independently of partner access.

The cloud database starts empty. Keep the existing local database and credentials private. Existing local records require a separate transfer before retiring the local server.
