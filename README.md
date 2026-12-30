# ConsoleDen

This Cloudflare Worker serves the rental site at / and the partner workspace at /room-7f42c9. A SQLite-backed Durable Object stores enquiries, transactions, inventory and item history. Each physical unit has a unique item ID. Registering an item is independent of spending. Reuse its ID when recording a purchase or write-down.

## Local setup

Use Node 22.13 or newer. Run `npm install`, `npm test` and `npm run dev`. For local access, supply a random LOGIN_DEEPAK secret of at least 16 characters in the ignored .dev.vars file using the variable names below. The build reassembles the embedded customer website from its ordered parts.

## Cloudflare

Connect this repository to Workers Builds with production branch main, repository root, build command `npm run build` and deploy command `npm run deploy`. The Worker migration creates a new SQLite-backed Durable Object. Keep the owner password in an encrypted Worker runtime secret. Existing Cloudflare accounts take precedence over invitations. Use the partner's first name as the username.

- Deepak uses LOGIN_DEEPAK
- Mayur uses LOGIN_MAYUR
- Suraj uses LOGIN_SURAJ
- Karan uses LOGIN_KARAN

For CLI deployment use `npm run deploy` and `npx wrangler secret put LOGIN_DEEPAK` for each corresponding secret. Use different, randomly generated passphrases. The public enquiry form operates independently of partner access.

The cloud database starts empty. Keep the existing local database and credentials private. Existing local records require a separate transfer before retiring the local server.

## Mobile customer experience

Run `node build.mjs` to assemble the responsive site and hashed images in public/. Deploy the generated assets with worker.mjs. The Worker serves only the named PNG/WebP files under /art/ and the existing routes. No changes to the partner credentials or stored records are required.

The build reads the desktop artwork and original game catalogue from the ordered customer parts. The Worker embeds the most recently saved public settings in each customer page. The independent mobile.html, mobile.css and mobile.js files provide the phone layout. It activates at page load below 700 CSS pixels, for tall viewports up to 1024 pixels wide at a ratio of 2:3 or narrower, and for short touch screens in landscape. Rotate an open page to change its layout without losing the enquiry.

Run `node build.mjs --preview && node preview.mjs` to write a self-contained ConsoleDen-Preview.html one level above this directory. The responsive preview uses sample settings and local demo enquiries. Login is view-only. Production enquiries use the original POST /api/enquiries route.

For the optional gesture test, install Python Playwright and its Chromium browser, generate the preview, then run `python mobile-gestures.py`. This test does not contact production.

## Partner controls

On a phone open More, then Website settings. On a computer choose Website settings in the sidebar. Use Sessions to edit included controllers, quantity limits and prices. A blank extra charge requires a quote. A zero fee means included. The customer chooses their quantity and sees the known total. The Worker recalculates all charges before saving. Each request keeps its own price breakdown and settings version.

Extra equipment, time windows, games, delivery areas and enquiry questions can be changed in the same place. The demo suggests a screen and a racing wheel. Live extras start empty until partners publish the equipment they can offer. Add-ons do not reserve serial numbers. Confirm stock in Inventory before promising a slot. New game names without existing artwork use the controller image.

Open a rental request and choose Manage request to assign a partner, schedule a time in IST and record an agreed price. Record money separately when a transaction occurs. Use a correction for journal mistakes and mark retired hardware in Inventory. Changes appear in Activity and the request history. To restore site settings, review the previous version under Change history. Download records exports private JSON for safekeeping. Do not share that export publicly.

The preview uses mock data in memory. Reloading clears it. It does not connect to Cloudflare. Never enter real contact details in the demo. No live payments are collected by this app.

## Partner sessions

Visit /room-7f42c9 and sign in as Deepak with LOGIN_DEEPAK. The old entry and its APIs return 404. The address is public information and access depends on authentication.

In the account menu or More, open Partner access. Create a link for Mayur, Suraj or Karan and send it privately to that person. The link is valid once for 24 hours. The recipient enters and confirms a password of at least 15 characters, then taps Sign in. Existing generated passwords still work. If lost, use Reset password and privately share the one-hour link. Replacing or cancelling the link leaves the current password intact. Saving a new password ends that member’s existing sessions. The valid session count includes unexpired sessions on idle devices. Revocation ends sessions for that member. All partners have access to the business records. Only Deepak controls invites. Accounts configured through Cloudflare retain their original login and must still be managed there.

For Cloudflare-managed accounts only, follow these steps. Use an independent random password with at least 16 characters and keep it in a password manager. Sign out from the account menu on desktop or More on mobile. If a device is lost, choose Sign out on all devices. To replace a password, change the corresponding Worker secret in the production environment. Existing sessions for that partner stop working when the password changes.

The server issues an opaque cookie on successful login. Sessions expire after 30 minutes without activity or 12 hours in total. Failed attempts trigger temporary rate limits by source and account. Authenticated writes require the same origin and JSON. Basic authentication is disabled. Session and rate limit tables are separate from business records and exports. Use HTTPS for development with the secure cookie. Run npm test before deploying. No secret values belong in this repository.

## Delivery

Under Website settings, choose Distance pricing. Enter the public dispatch area, included one-way kilometres and whole rupees per additional kilometre. Do not use a private home address. Set one-way distances in Popular places. A configured rate replaces fixed charges. Without a rate, a saved fixed fee still applies. Unknown routes receive a quote. There is no map API or automatic route lookup.

In Manage request, enter the verified one-way distance in whole kilometres, check the estimate and record the agreed price separately. Original quotes and all previously saved requests stay intact.
