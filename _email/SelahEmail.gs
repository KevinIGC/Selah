// Selah Email · run setupSubscriptions in the editor once per installation/upgrade.
// Paste only the approved public notice into the SELAH_EMAIL_NOTICE script property.
// An absent or incomplete notice leaves signups closed, including direct POSTs.
const NOTICE_PROPERTY = 'SELAH_EMAIL_NOTICE';
const CONTACT = 'selah.app.unidos@gmail.com';
const TAB = 'Subscribers';
const KEY_PROPERTY = 'SELAH_UNSUBSCRIBE_KEY';
const HEADERS = [
  'Subscriber ID', 'Email address', 'Registration date and time', 'Subscription status',
  'Preferred language', 'Subscription source', 'Consent date and time',
  'Last update sent at', 'Inactive since'
];

function spreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SELAH_SPREADSHEET_ID');
  if (!id) throw new Error('Set SELAH_SPREADSHEET_ID in Script properties first.');
  return SpreadsheetApp.openById(id.trim());
}

function checkHeaders_(sheet, expected = HEADERS) {
  if (!sheet) throw new Error('Run setupSubscriptions first.');
  const actual = sheet.getRange(1, 1, 1, expected.length).getValues()[0];
  if (expected.some((name, index) => actual[index] !== name)) {
    throw new Error('Check the Subscribers header row. Existing data was left intact.');
  }
}

function subscribers_() {
  const sheet = spreadsheet_().getSheetByName(TAB);
  checkHeaders_(sheet);
  return sheet;
}

function locked_(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('List is busy. Retry later.');
  try {
    const result = work();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

// Extend known layouts only. Never backfill consent, reset a key or duplicate a trigger.
function setupSubscriptions() {
  // Ask in the editor before writing anything or acquiring the list lock.
  ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/script.scriptapp'
  ]);
  locked_(() => {
    const book = spreadsheet_();
    const sheet = book.getSheetByName(TAB) || book.insertSheet(TAB);
    const width = sheet.getLastRow() === 0 ? 0 : sheet.getLastColumn();
    if ([0, 7].includes(width)) {
      if (width) checkHeaders_(sheet, HEADERS.slice(0, width));
      if (sheet.getMaxColumns() < HEADERS.length) {
        sheet.insertColumnsAfter(sheet.getMaxColumns(), HEADERS.length - sheet.getMaxColumns());
      }
      sheet.getRange(1, width + 1, 1, HEADERS.length - width).setValues([HEADERS.slice(width)]);
    }
    checkHeaders_(sheet);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange('B2:B').setNumberFormat('@');
    ['C2:C', 'G2:I'].forEach(range => sheet.getRange(range).setNumberFormat('yyyy-mm-dd hh:mm:ss'));
    sheet.autoResizeColumns(1, HEADERS.length);

    const props = PropertiesService.getScriptProperties();
    if (!props.getProperty(NOTICE_PROPERTY)) {
      props.setProperty(NOTICE_PROPERTY, JSON.stringify({
        legalResponsibleParty: '', legalAddress: '', effectiveDate: '', privacyContactEmail: CONTACT
      }));
    }
    if (!props.getProperty(KEY_PROPERTY)) {
      props.setProperty(KEY_PROPERTY, Utilities.getUuid() + Utilities.getUuid());
    }
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'expireSubscriptions')) {
      ScriptApp.newTrigger('expireSubscriptions').timeBased().everyDays(1).create();
    }
  });
}

// One calendar year in UTC. Feb 29 falls on Feb 28 in a non-leap year.
function expiresAt_(row) {
  const start = row[7] || row[2];
  if (!(start instanceof Date) || !Number.isFinite(start.getTime())) {
    throw new Error('Check the dates in columns C and H.');
  }
  const expiry = new Date(start.getTime());
  expiry.setUTCFullYear(start.getUTCFullYear() + 1);
  if (expiry.getUTCMonth() !== start.getUTCMonth()) expiry.setUTCDate(0);
  return expiry;
}

function expireSubscriptions() {
  return locked_(() => {
    const sheet = subscribers_();
    const count = sheet.getLastRow() - 1;
    if (count < 1) return 0;
    const rows = sheet.getRange(2, 1, count, HEADERS.length).getValues();
    const now = new Date();
    const expired = [];
    const malformed = [];
    rows.forEach((row, i) => {
      if (row[3] !== 'Subscribed') return;
      try {
        if (expiresAt_(row) <= now) expired.push(i + 2);
      } catch {
        malformed.push(i + 2);
      }
    });
    if (expired.length) {
      sheet.getRangeList(expired.map(n => 'D' + n)).setValue('Expired');
      sheet.getRangeList(expired.map(n => 'I' + n)).setValue(now);
    }
    if (malformed.length) {
      SpreadsheetApp.flush();
      throw new Error('Check dates in Subscribers rows ' + malformed.join(', '));
    }
    return expired.length;
  });
}

function findRow_(sheet, column, value) {
  const count = sheet.getLastRow() - 1;
  if (count < 1) return null;
  const cell = sheet.getRange(2, column, count, 1).createTextFinder(value)
    .useRegularExpression(false).matchCase(false).matchEntireCell(true).findNext();
  if (!cell) return null;
  const number = cell.getRow();
  return { number, row: sheet.getRange(number, 1, 1, HEADERS.length).getValues()[0] };
}

const SOURCE = 'Selah homepage v3';
function isActive_(sheet, entry, now) {
  if (entry.row[3] !== 'Subscribed' || !['Selah homepage v2', SOURCE].includes(entry.row[5]) ||
      !(entry.row[6] instanceof Date) || !Number.isFinite(entry.row[6].getTime())) return false;
  if (expiresAt_(entry.row) > now) return true;
  sheet.getRange(entry.number, 4).setValue('Expired');
  sheet.getRange(entry.number, 9).setValue(now);
  return false;
}

// Sign the ID and the current address. The URL carries neither email nor signing key.
function signature_(row) {
  const key = PropertiesService.getScriptProperties().getProperty(KEY_PROPERTY);
  if (!key) throw new Error('Missing unsubscribe key. Check Script properties.');
  const value = JSON.stringify(['selah-unsubscribe-v1', row[0], row[1]]);
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value, key)).replace(/=+$/, '');
}

function unsubscribeLink_(row) {
  const language = row[4] === 'en' ? 'en' : 'es';
  return 'https://selahunidos.com/unsubscribe/?lang=' + language + '#v1.' + row[0] + '.' + signature_(row);
}

// Editor-only copy/preview for a single recipient. No send or change to the timer.
function prepareUnsubscribeLink() {
  const props = PropertiesService.getScriptProperties();
  const id = (props.getProperty('SELAH_PREVIEW_ID') || '').trim();
  props.deleteProperty('SELAH_PREVIEW_LINK');
  if (!id) throw new Error('Set SELAH_PREVIEW_ID to one subscriber ID first.');
  const link = locked_(() => {
    const sheet = subscribers_();
    const entry = findRow_(sheet, 1, id);
    return entry && isActive_(sheet, entry, new Date()) ? unsubscribeLink_(entry.row) : null;
  });
  if (!link) throw new Error('No active subscriber found for this ID.');
  props.setProperty('SELAH_PREVIEW_LINK', link);
}

function unsubscribe_(token) {
  const parts = /^v1\.([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!parts) return 'invalid_link';
  return locked_(() => {
    const sheet = subscribers_();
    const entry = findRow_(sheet, 1, parts[1]);
    if (!entry) return 'invalid_link';
    const expected = signature_(entry.row);
    let mismatch = 0;
    for (let i = 0; i < expected.length; i++) {
      mismatch |= expected.charCodeAt(i) ^ parts[2].charCodeAt(i);
    }
    if (mismatch) return 'invalid_link';
    if (entry.row[3] === 'Subscribed') {
      sheet.getRange(entry.number, 4).setValue('Unsubscribed');
      sheet.getRange(entry.number, 9).setValue(new Date());
    } else if (!['Unsubscribed', 'Expired'].includes(entry.row[3])) {
      return 'invalid_link';
    }
    return 'unsubscribed';
  });
}

// Only fields intended for the public notice may cross this boundary.
function publicNotice_() {
  try {
    const settings = JSON.parse(PropertiesService.getScriptProperties().getProperty(NOTICE_PROPERTY));
    const legalResponsibleParty = settings.legalResponsibleParty.trim();
    const legalAddress = settings.legalAddress.trim();
    if (!legalResponsibleParty || !legalAddress) return null;
    const effectiveDate = (settings.effectiveDate || '').trim();
    if (effectiveDate && (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) ||
        new Date(effectiveDate).toISOString().slice(0, 10) !== effectiveDate ||
        new Date(effectiveDate + 'T00:00:00-06:00') > new Date())) return null;
    return { legalResponsibleParty, legalAddress, effectiveDate, privacyContactEmail: CONTACT };
  } catch {
    return null;
  }
}

function reply_(status, notice) {
  // A public receipt must not identify members or imply that an opt-out was reversed.
  if (['subscribed', 'already_subscribed', 'inactive'].includes(status)) status = 'processed';
  const ok = status === 'processed' || status === 'unsubscribed' || status === 'open';
  return ContentService.createTextOutput(JSON.stringify({ ok, status, notice }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Match subscribe.js. Reject formula prefixes and control characters even on direct POSTs.
function validEmail_(value) {
  const [local, domain, extra] = value.split('@');
  return value.length <= 254 && local.length <= 64 && !!domain && extra === undefined &&
    !/^[=+\-]/.test(local) && !local.includes('..') && !local.startsWith('.') && !local.endsWith('.') &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain);
}

function subscribe_(p) {
  if (p.website || !/^\d{1,13}$/.test(p.elapsed) || Number(p.elapsed) < 1000 ||
      !['es', 'en'].includes(p.language)) return 'rejected';
  if (typeof p.email !== 'string' || /[\x00-\x1f\x7f]/.test(p.email)) return 'invalid_email';
  const email = p.email.trim().toLowerCase();
  if (!validEmail_(email)) return 'invalid_email';
  if (p.consent !== 'true') return 'missing_consent';
  return locked_(() => {
    if (!publicNotice_()) return 'paused';
    // A signup burst must never prevent a recipient from opting out.
    const cache = CacheService.getScriptCache();
    const bucket = 'posts-' + Math.floor(Date.now() / 60000);
    const count = Number(cache.get(bucket) || 0);
    if (count >= 60) return 'busy';
    cache.put(bucket, String(count + 1), 60);

    const sheet = subscribers_();
    const entry = findRow_(sheet, 2, email);
    const now = new Date();
    if (entry) return isActive_(sheet, entry, now) ? 'already_subscribed' : 'inactive';
    sheet.appendRow([Utilities.getUuid(), email, now, 'Subscribed', p.language, SOURCE, now, '', '']);
    return 'subscribed';
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || e.queryString || e.postData.length > 2048 ||
        !/^application\/x-www-form-urlencoded\b/i.test(e.postData.type)) return reply_('rejected');
    const p = e.parameter;
    if (Object.keys(e.parameters).some(key => e.parameters[key].length !== 1)) return reply_('rejected');
    if (p.action === 'unsubscribe') return reply_(unsubscribe_(p.token || ''));
    if (p.action === 'notice') {
      const notice = publicNotice_();
      return notice ? reply_('open', notice) : reply_('paused');
    }
    if (p.action || p.token) return reply_('rejected');
    if (!publicNotice_()) return reply_('paused');
    return reply_(subscribe_(p));
  } catch {
    return reply_('error');
  }
}

// Owner-only summary. No identifiers, writes or deletions.
function previewInactiveRecords() {
  return locked_(() => {
    const sheet = subscribers_();
    const count = sheet.getLastRow() - 1;
    const totals = { Unsubscribed: 0, Expired: 0, missingInactiveDate: 0 };
    if (count > 0) {
      sheet.getRange(2, 4, count, 6).getValues().forEach(([status, , , , , since]) => {
        if (status !== 'Unsubscribed' && status !== 'Expired') return;
        totals[status]++;
        if (!(since instanceof Date) || !Number.isFinite(since.getTime())) totals.missingInactiveDate++;
      });
    }
    console.log(JSON.stringify(totals));
    return totals;
  });
}
