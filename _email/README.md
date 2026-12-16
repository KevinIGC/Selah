# Selah Email

Visitors enter their own email and tick one consent box. There is no account, age field or confirmation email. The list is only for Selah updates and launch announcements. Contact [selah.app.unidos@gmail.com](mailto:selah.app.unidos@gmail.com).

## Open or pause signups

After the one-time installation, use **Selah Email → Project Settings → Script properties → SELAH_EMAIL_NOTICE**. Paste the following as a single JSON value, filling in only the approved **public** controller and address. Leave both blank until ready.

```json
{"legalResponsibleParty":"","legalAddress":"","effectiveDate":"","privacyContactEmail":"selah.app.unidos@gmail.com"}
```

- The name and address are the controller’s public information. Never ask subscribers for either. Never place personal IDs, a private home address, the Sheet ID or a signing key in this setting.
- Saving the real public details opens collection. An optional effective date in YYYY-MM-DD format delays opening until midnight in central Mexico (UTC−06:00). The fixed official contact is also available without the configuration.
- To pause again, clear this one property. Leave the Sheet ID, signing key and deployment alone. New requests are refused even on old tabs. Unsubscribe links still work.
- No site rebuild, new release or additional confirmation is needed for a property change. Reload the homepage to see the change. Visiting the section sends only a request for public notice information. The form stays disabled if the response cannot be read.

## One-time installation or upgrade

1. Use the existing private Google Sheet. For a new installation, create an empty spreadsheet. Set **General access** to **Restricted** and check inherited permissions. Keep the Sheet and editor owner-only. Never publish the Sheet to the web.
2. Open the existing [Apps Script](https://script.google.com/) project **Selah Email**. Update the handler file with [SelahEmail.gs](SelahEmail.gs), preserving other project files. Keep just one doPost handler. The optional [SendUpdate.gs](SendUpdate.gs) is separate. Collection, expiry and opt-out require no permission to send email.
3. Keep the existing private SELAH_SPREADSHEET_ID in [Script properties](https://developers.google.com/apps-script/guides/properties). If missing, set it to the ID between /d/ and /edit in the private spreadsheet URL. Preserve SELAH_UNSUBSCRIBE_KEY so existing personal links keep working.
4. For a new Sheet or a seven-column layout run **setupSubscriptions** once as owner. It prepares the Subscribers tab, fills missing headers through I, creates an empty notice setting and a private signing key if missing, and installs a daily expireSubscriptions trigger. An existing nine-column Sheet with that key and trigger needs no migration. The script accepts a missing notice property as closed.
5. Choose **Deploy → Manage deployments → existing web app → Edit → New version → Deploy**, running as the owner with access for **Anyone**. Only the web handler is public. Editing GitHub alone does not deploy Google code. Keep the existing /exec URL in [email-api.js](../email-api.js). See [Google’s guide](https://developers.google.com/apps-script/guides/web).
6. Verify a signed-out visit to [the homepage](https://selahunidos.com/#novedades). A form-encoded POST with action=notice returns paused until the public details are filled. The same endpoint serves both language versions and opt-outs. Google [redirects JSON responses](https://developers.google.com/apps-script/guides/content). Never assume an unreadable response means success.

## Operation

The existing A–I columns hold a random ID for signed links, normalized email, registration timestamp, status, language, signup source, consent timestamp, last update and deactivation. The source for the single-checkbox form is Selah homepage v3. No additional personal fields are requested. A script lock covers lookup, append and flush. Use one writer. A neutral receipt preserves existing preferences without disclosing list membership. It does not verify mailbox ownership.

Each update needs its own personal unsubscribe link. For a manual send put the subscriber ID from A into the private property SELAH_PREVIEW_ID, run prepareUnsubscribeLink, copy SELAH_PREVIEW_LINK into that person's email, then remove both preview properties. Do not share links with others. After a successful manual send, record its date and time in H. The optional sender performs this for one recipient using the private Update tab. Put ID, subject, body and SEND into A2 through D2 and run sendPreparedUpdate only to send a real email. There is no automatic campaign.

A confirmed unsubscribe marks D as Unsubscribed and records the time in I. For requests to the official mailbox, honor the opt-out with the same status and timestamp. Records expire after 12 calendar months from signup or last send. The daily job marks them Expired and the sender checks the deadline again. No automatic reactivation or deletion occurs. The previewInactiveRecords function reports counts only. Review inactive records and remove them manually as soon as permitted.

## Local tests

Run **node --test _email/backend.test.cjs**. With Chrome and Playwright installed, **node _email/browser.test.cjs** serves the actual pages on loopback with in-memory Google substitutes and fictitious data. External requests are blocked in the browser tests. A normal local server uses the real endpoint.
