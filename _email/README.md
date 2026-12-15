# Selah Email setup

The static website sends subscription and unsubscribe requests to the **Selah Email** web app. Its private Google Sheet is the source of truth. The signup form and the daily expiration job never send email. The optional sender runs only when the owner prepares and authorizes one individual update.

The files here contain source code, documentation and synthetic tests. Publishing a change to GitHub does not update the Apps Script deployment. Keep the Google Sheet, script editor, property values, subscriber exports and personal unsubscribe links private.

## Current release · signups paused

The homepage displays a bilingual pause notice and support links. The email form stays hidden. The web app rejects signups with `{"ok":false,"status":"paused"}` before any email lookup unless the Script property `SELAH_SIGNUPS_ENABLED` is exactly `true`. Keep this property absent while reviewing privacy. Opt-outs and the daily expiry check stay available. The web app has no route for reading the list or sending mail.

Run **previewInactiveRecords** in the editor to count unsubscribed and expired rows, including the number missing valid deactivation dates. The execution log only shows totals. It makes no edits and applies no deletion deadline. The daily job only changes status. Maintain preview-only cleanup until applicable retention requirements have been reviewed.

### Eligibility and inactive records

Selah intends to accept people aged 13 or older who can consent independently where they live, subject to review. Where permission is needed, direct a parent or guardian to subscribe with their own address. The form requires a separate unchecked declaration. The server checks `eligible=true` before processing a signup. This is a self-declaration. It cannot establish age, jurisdiction, authority or address ownership. No new Sheet column, date of birth, identity document or guardian details are needed. Do not enable worldwide collection solely on the basis of that checkbox.

If a subscriber appears too young, stop sends immediately. In the private Subscribers tab locate the exact affected address. For an active row set D to `Unsubscribed` and I to the current date and time as a fixed value. Leave already inactive rows inactive. Clear any pending send authorization for that row in the Update tab. Do not ask for age evidence or record the reason in the list. Signed unsubscribe links and status checks still work. Use the same status change for a support opt-out.

For opt-outs, suspected underage signups and expired records, remove the entire record as soon as retention obligations permit. No optional grace period or matching code is planned. Review the actual deadline and any applicable hold, copies, version history, previews and sender drafts before authorizing deletion. No timer deletes rows. The public form cannot reactivate an inactive row. Once erased, that address can be entered again as a new signup.

For an enabled test, use a separate test deployment and private test sheet. In that test copy set the property above, change `data-signups="paused"` to `data-signups="open"` on `section#novedades`, and point the preview copy of `email-api.js` to the test deployment. Keep the form's own hidden attribute. The signup checks below assume an enabled test copy. Never test expiry by changing real subscriber dates.

Before reopening production, complete the [privacy review](../PRIVACY-REVIEW.md), replace the draft and paused messages in both languages, and verify what visitors see at collection. After the approved notice is in place, set `SELAH_SIGNUPS_ENABLED` to `true` in Script properties and publish the homepage with `data-signups="open"`. Keep the form and its details hidden in HTML so only the initialized script can expose them. To pause again, remove the property first, set `data-signups="paused"` and publish the updated site. Changing a Script property alone requires no Apps Script redeployment.

The home and team footers offer analytics controls. Without permission neither page should request Clarity. Verify accept, reload, decline, and revisit both pages using a clean profile. The privacy and unsubscribe pages should never request Clarity.

## Upgrade the existing Selah Email project

1. Keep the existing Sheet and the `SELAH_SPREADSHEET_ID` property. Check that its **Subscribers** tab still has the original seven headers and that H and I are free. Preserve any unrelated code. Replace the previous handler file in **Selah Email** with [SelahEmail.gs](SelahEmail.gs). Do not keep two copies.
2. For automatic link insertion and send dates, add [SendUpdate.gs](SendUpdate.gs) as a second script file in the same project. Omit this file if you want to send manually and avoid granting email permission.
3. Save, select **setupSubscriptions** in the editor and click **Run** using the deployment owner account. Review the requested permissions. This adds columns H and I, generates a private signing key in Script properties and creates a daily [installable trigger](https://developers.google.com/apps-script/guides/triggers/installable). Run setup from only one Google account. Check **Triggers** for a single `expireSubscriptions` timer. Never publish, replace or delete `SELAH_UNSUBSCRIBE_KEY`. Replacing it invalidates links already in emails.
4. If you previously sent updates, enter the last actual send date and time for each recipient in H before the first daily run. Otherwise leave H blank. Do not fill in today's date just because you upgraded. See the expiration rules below.
5. Choose **Deploy → Manage deployments → existing web app → Edit → New version → Deploy**. Keep **Execute as Me** and **Who has access Anyone**. Updating that deployment retains the current `/exec` address. No Sheet credentials belong in the website.
6. Publish the website changes together, including `analytics.js`, `equipo.html`, `email-api.js`, `subscribe.js`, `index.html`, `styles.css`, the `unsubscribe/` directory and the `privacy/` files. The unsubscribe page must be live at the custom domain before using links in real emails. Complete the test below with a disposable record. There is no need to recreate the Sheet.

### If Google Drive cannot open the permissions link

Open [Apps Script](https://script.google.com/home) in a private browser window with only the project owner signed in. Run the current `setupSubscriptions` from the editor. It [requests the specific permissions](https://developers.google.com/apps-script/concepts/scopes) before touching the list. Review the request, then rerun setup if authorization interrupted it. Existing records and the signing key are preserved.

If an older setup already added H and I and created `SELAH_UNSUBSCRIBE_KEY` but failed at `getProjectTriggers`, you can [install the timer manually](https://developers.google.com/apps-script/guides/triggers/installable). Open **Triggers** and check for an existing daily `expireSubscriptions` job. If missing, choose **Add Trigger → expireSubscriptions → Head → Time-driven → Day timer**, choose a daily time and save. Verify exactly one timer is listed. Keep the signing key private.

## Test an unsubscribe without sending email

1. Use an existing project test row while paused. Otherwise, in a test environment, register a unique test address at `example.com` or one you control. Copy **only its subscriber ID** from column A to a new Script property called `SELAH_PREVIEW_ID`. Never use someone else's row for testing.
2. Run `prepareUnsubscribeLink` in the editor. Refresh Project Settings and copy the generated `SELAH_PREVIEW_LINK` property privately. Keep the complete link, including everything after the #. Anyone with the link can opt out this one address. No email or signing key appears in the URL.
3. Open it in a signed-out browser. For a local preview before publication, replace only the origin with `http://127.0.0.1:4173` while the local server is running. The local site still points to the configured Google deployment. Opening the page alone must leave the row unchanged. The page clears the token from the address bar, so reopen the original link if you refresh.
4. Click **Confirmar baja** or **Confirm unsubscribe**. Verify D becomes `Unsubscribed` and I contains the time. Reopening and confirming the original link is safe. Another signup must not reactivate the row. A modified token must not change any record. Delete just the two preview properties when finished.
5. To test expiration safely, use an isolated copy of the project and a private test Sheet with synthetic records. Backdate C on one disposable active row by 13 months. On a second backdated row set H to yesterday. Run `expireSubscriptions` in that test project. Only the first should become `Expired`. Running this job in production checks **all rows**.

## Sending updates and starting the 12-month clock

**Automatic option.** Add an empty tab named `Update` to the same private spreadsheet. Put these headers in row 1 and use row 2 for one recipient at a time. Review the address for the ID and the message in the recipient's language before authorizing it.

| A | B | C | D |
| --- | --- | --- | --- |
| Subscriber ID | Subject | Plain-text message | Authorization |
| Copy column A from Subscribers | One line | Your own text and direct links | Enter `SEND` when ready |

Run `sendPreparedUpdate` in the editor **only to send a real message**. It checks the current status and deadline, adds the recipient's signed unsubscribe link and support address, then sends one plain-text message via [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app). There is no public send endpoint or recurring send job. The sender consumes `SEND` before attempting delivery. It records a timestamp in H and in the draft's D2 when Google accepts the send. This is not a delivery receipt. If a send is interrupted, verify the outcome and check H before authorizing a retry. Never reuse a personalized footer for another person.

**Manual Gmail option.** Generate the individual link using `prepareUnsubscribeLink` for that recipient. Include it and the support address in that person's email. Recheck status and expiry immediately before sending. Record the actual send time in H for that row after sending. Gmail sends outside this script cannot update the Sheet automatically.

**Expiration.** The first deadline is 12 calendar months from signup (C). A successful update restarts that recipient's timer from H. Calculation uses UTC and maps February 29 to February 28 the following year. A daily check marks due rows `Expired`, so the visible status can lag until the next run. The sender and duplicate checks enforce the deadline even between runs. Neither a retry nor an unsubscribe link preview renews the subscription. Only `Subscribed` rows are eligible. Expired and unsubscribed records remain inactive while the separate retention policy is under review. This job does not erase personal information.

## First installation

## 1. Create a private Google Sheet

1. Sign in to the Google account that will deploy **Selah Email**. Create a blank spreadsheet in a private folder in [Google Sheets](https://sheets.google.com/). Give it a recognizable name such as **Selah subscribers**.
2. Open **Share**. Set **General access** to **Restricted** and check the people with access, including inherited folder permissions. Do not publish the spreadsheet to the web. Keep the script editor restricted too.
3. In **File → Settings**, choose the time zone you want for consent and registration timestamps. Save.
4. Copy just the ID from the spreadsheet's address, between `/d/` and `/edit`. This is the value of `<YOUR_PRIVATE_SPREADSHEET_ID>`. Keep it in Google. Never put it in website code, Git, screenshots, logs or a query string.

## 2. Install the backend

1. Open the existing **Selah Email** project in [Apps Script](https://script.google.com/). Copy the entire contents of [SelahEmail.gs](SelahEmail.gs) into the editor. You can replace an empty `myFunction` stub in `Code.gs` or add a script file named `SelahEmail`. Preserve unrelated code and ensure there is only one `doPost` handler. Review the project before enabling anonymous access, particularly any existing `doGet` code or extra permissions.
2. Save. In **Project Settings → Script properties**, add the property `SELAH_SPREADSHEET_ID`. Paste the actual ID as its value, without quotes, brackets or the full URL. Save the property. [Google's Script Properties guide](https://developers.google.com/apps-script/guides/properties) explains where the setting lives.
3. Return to **Editor**, select `setupSubscriptions` and click **Run**. Review spreadsheet and trigger access for the deploying account. Only install the optional sender if you want to grant permission to send mail.
4. Look for the **Subscribers** tab and the daily trigger. Setup upgrades the original seven-column table in place and stops on unexpected header layouts. Preserve these columns in order.

| Column | Contents |
| --- | --- |
| A · Subscriber ID | Server-generated UUID, stable across duplicate requests |
| B · Email address | Trimmed, lowercase address, including any plus tag |
| C · Registration date and time | Server time when the row was created |
| D · Subscription status | Starts as `Subscribed` |
| E · Preferred language | `es` or `en` from the form at submission |
| F · Subscription source | Server-defined `Selah homepage` |
| G · Consent date and time | Server time of acceptance of the explicit opt-in |
| H · Last update sent at | Blank until an update is sent |
| I · Inactive since | Time the system marked the record unsubscribed or expired |

## 3. Deploy the web app

1. For a first deployment, choose **Deploy → New deployment**. In **Select type**, choose **Web app**. For an existing web app, choose **Deploy → Manage deployments**, select the web app, click **Edit** and select **New version**.
2. Add a description, e.g. *Selah homepage subscriptions*. Set **Execute as** to **Me**. Set **Who has access** to **Anyone** so signed-out visitors can submit. This applies to the web app only. Leave the Sheet and editor restricted.
3. Click **Deploy** and complete any authorization prompts for your own project. Copy the **Web app URL** ending in `/exec`. The deployment ID alone, editor link, testing URL ending in `/dev` and redirected URL are unsuitable. If the account only offers signed-in access, a public anonymous form cannot use that deployment. Check the account's Apps Script deployment permissions with its administrator.
4. After editing the backend, save and update the existing deployment with **New version** to keep the same URL. Follow [Google's web app guide](https://developers.google.com/apps-script/guides/web) and [deployment guide](https://developers.google.com/apps-script/concepts/deployments).

## 4. Connect and preview the homepage

1. The public `/exec` URL is configured in [email-api.js](../email-api.js) for both forms. If it changes, replace `endpoint` and bump the script version on the homepage and unsubscribe page. This is the only Google configuration the browser needs.
2. From the repository root run `python3 -m http.server 4173 --bind 127.0.0.1`. Open [Spanish](http://127.0.0.1:4173/#novedades) and [English](http://127.0.0.1:4173/?lang=en#novedades). Use the language control under the form to switch. The rest of the site stays in Spanish. The section reads the page language by default and honors `?lang=es` or `?lang=en`. It stores no preference in the browser.
3. Review the [Spanish](../privacy/index.html#novedades) and [English](../privacy/index.html#email-updates) subscription notices and the [outstanding privacy decisions](../PRIVACY-REVIEW.md). Confirm who handles requests, the retention process and who has access to subscriber records before public collection. Verify [Clarity masking](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking) with synthetic data.
4. Publish all the website files listed in upgrade step 6 through the existing GitHub Pages workflow. Keep the current assets and `app.js`. There is no build step. Treat repository contents as public.
5. Repeat the browser checks on [the production origin](https://selahunidos.com/#novedades) in a signed-out or private window. Check mobile and desktop, both themes and both languages.

## 5. Test the complete flow

Use an address you control or a unique synthetic address at `example.com` in the isolated test project. Leave production records unchanged. The checks below require a deployed backend. For offline backend tests using in-memory Google service substitutes, run `node --test _email/backend.test.cjs` with a recent Node.js version.

| Check | Expected result |
| --- | --- |
| Submit a blank or malformed address, then a valid address without eligibility confirmation, then without email consent | Localized field error and focus. No POST and no row. |
| Check eligibility and consent and submit a new mixed-case address after at least one second on the page | Loading appears. Repeated taps send one POST. A readable JSON reply with `ok: true` and `status: "subscribed"` shows the thank-you message. H and I start blank. |
| Reload and repeat with different case, surrounding spaces or a different language | `already_subscribed` and one unchanged row. |
| Submit the same new address from two tabs together | One row with one UUID. The second request sees the existing subscription or a temporary busy response. Retry safely after contention. |
| Submit a second new address from the English form | English confirmation and `en` in E. The Spanish form records `es`. |
| Change a test row's D value to `Unsubscribed`, then try it again | No reactivation or duplicate. The form explains how to contact the team. |
| Switch DevTools Network to Offline after page load, then submit | Error and retry with input preserved. Restore connectivity. If a response was lost after saving, retry returns the existing record. |

To check server-side validation independently, run the following in browser DevTools on your isolated, enabled test site. It reads the same public endpoint configured in the script. Each test uses intentionally invalid data and should leave the sheet unchanged.

```js
const source = await (await fetch(document.querySelector('script[src^="email-api.js"]').src)).text();
const endpoint = source.match(/const endpoint = '([^']+)'/)[1];
if (!endpoint.endsWith('/exec')) throw new Error('Configure the web app URL first');
for (const change of [{ eligible: 'false' }, { consent: 'false' }, { email: 'bad' }, { website: 'bot' }]) {
  const body = new URLSearchParams({
    email: 'check@example.com', language: 'es', elapsed: '2000', website: '', eligible: 'true', consent: 'true', ...change
  });
  const response = await fetch(endpoint, { method: 'POST', body, credentials: 'omit' });
  console.log(response.status, await response.json());
}
```

Expect `ok: false` with `missing_eligibility`, `missing_consent`, `invalid_email` and `rejected`, respectively. During a pause, signup attempts return `paused` before field validation. The public endpoint only supports POST. Opening the deployment link in a tab sends GET and does not test subscriptions.

### Cross-origin troubleshooting

In the browser's Network panel, filter for `exec` and `googleusercontent`. A [simple form POST](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) uses `URLSearchParams` with no custom headers or credentials to avoid an OPTIONS preflight. Google [redirects Content Service responses](https://developers.google.com/apps-script/guides/content#redirects) to a one-time URL on `script.googleusercontent.com`. The browser follows the redirect and must be allowed to read the final JSON.

- A login page or HTML response usually means the deployment requires sign-in, uses an incorrect URL or needs authorization. Verify **Anyone**, **Me**, the latest deployed version and the property name. Check **Executions** in Apps Script. Never paste private request bodies or redirected URLs into public logs.
- A CORS block, network failure, HTTP error, unexpected response or 25-second timeout cannot confirm a save. Check the Sheet and retry. A successful command-line request alone cannot verify browser CORS. Never switch to `no-cors`.
- If a Content Security Policy is added, its `connect-src` must permit `https://script.google.com` and `https://script.googleusercontent.com`. GitHub Pages cannot change Google's response headers or run a backend proxy. If anonymous JSON remains unreadable after checking deployment settings, keep collection offline until a readable route is available.

## Operating the list

- Send only to eligible rows. Use column E for language. Never expose the list to recipients. Use the UUID for internal references. The public form sends no messages.
- Monitor the project address in the privacy draft for support requests. Handle a confirmed manual opt-out by changing D to `Unsubscribed` and entering the time in I. The automatic flow verifies a [signed token](https://developers.google.com/apps-script/reference/utilities/utilities#computeHmacSha256Signature(String,String)) before processing the opt-out. The UUID alone is insufficient.
- One script project must handle all writes for the same list. The [script lock](https://developers.google.com/apps-script/reference/lock/lock) covers duplicate lookup, append and flush. Other projects and manual spreadsheet edits do not participate in this lock. Keep addresses normalized and avoid manual changes to email values. A retry never updates original consent, language or status.
- Validation accepts ordinary ASCII addresses with a dotted domain and rejects formula-leading characters. Language and source are restricted. The hidden field, elapsed-time check, request size limit and best-effort global limit of 60 validated attempts per minute deter basic spam. The global limit also affects legitimate bursts. Monitor usage before launch.
- The public form records consent as submitted. It does not verify mailbox ownership. The distinct duplicate response can disclose whether a submitted address is registered. Review this trade-off and consider verified opt-in before wider campaigns.
