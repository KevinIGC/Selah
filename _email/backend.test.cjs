// node --test _email/backend.test.cjs · local Google service substitutes only
const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { randomUUID, createHmac } = require('node:crypto');
const vm = require('node:vm');

const noticeVersion = '2020-01-01.' + 'a'.repeat(64);
const release = JSON.stringify({version:noticeVersion, contact:'privacy@example.org'});
function fixture() {
  const rows = [], calls = [], triggers = [], sent = [];
  const cache = new Map();
  const properties = new Map([['SELAH_SPREADSHEET_ID', 'test'], ['SELAH_EMAIL_RELEASE', release]]);
  const sheet = {
    getLastRow: () => rows.length,
    getMaxColumns: () => 26,
    getLastColumn: () => Math.max(...rows.map(row => row.length)),
    getRange(row, column, height = 1, width = 1) {
      return {
        setValues(values) {
          values.forEach((valuesRow, i) => {
            const target = rows[row - 1 + i] ||= [];
            valuesRow.forEach((value, j) => { target[column - 1 + j] = value; });
          });
          return this;
        },
        setValue(value) { this.setValues([[value]]); },
        getValues: () => rows.slice(row - 1, row - 1 + height).map(r => r.slice(column - 1, column - 1 + width)),
        setFontWeight() {}, setNumberFormat() {},
        createTextFinder(email) {
          calls.push('search');
          return {
            useRegularExpression() { return this; },
            matchCase() { return this; },
            matchEntireCell() { return this; },
            findNext() {
              const index = rows.findIndex((r, i) => i >= row - 1 && i < row - 1 + height && r[column - 1].toLowerCase() === email);
              return index < 0 ? null : { getRow: () => index + 1 };
            }
          };
        }
      };
    },
    getRangeList(cells) {
      return { setValue(value) {
        for (const cell of cells) rows[Number(cell.slice(1)) - 1][cell.charCodeAt(0) - 65] = value;
      } };
    },
    appendRow(row) { calls.push('append'); rows.push([...row]); },
    setFrozenRows() {}, autoResizeColumns() {}
  };
  const lock = {
    tryLock() { calls.push('lock'); return true; },
    releaseLock() { calls.push('release'); }
  };
  const props = {
    getProperty: name => properties.get(name),
    deleteProperty: name => properties.delete(name),
    setProperty: (name, value) => properties.set(name, value)
  };
  const draft = ['', '', '', ''];
  const updateSheet = {
    getRange(address) {
      if (address === 'A2:D2') return { getValues: () => [[...draft]] };
      assert.equal(address, 'D2');
      return {setValue(value) { draft[3] = value; }};
    }
  };
  const context = vm.createContext({
    Date,
    console,
    PropertiesService: { getScriptProperties: () => props },
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: name => name === 'Update' ? updateSheet : sheet }),
      flush() { calls.push('flush'); }
    },
    ScriptApp: {
      AuthMode: { FULL: 'FULL' },
      requireScopes(mode, scopes) {
        assert.equal(mode, 'FULL');
        assert.ok(scopes.includes('https://www.googleapis.com/auth/spreadsheets'));
        assert.ok(scopes.includes('https://www.googleapis.com/auth/script.scriptapp'));
      },
      getProjectTriggers: () => triggers,
      newTrigger: name => ({
        timeBased() { return this; },
        everyDays(n) { assert.equal(n, 1); return this; },
        create() { triggers.push({ getHandlerFunction: () => name }); }
      })
    },
    LockService: { getScriptLock: () => lock },
    CacheService: { getScriptCache: () => ({ get: key => cache.get(key), put: (key, value) => cache.set(key, value) }) },
    Utilities: {
      getUuid: randomUUID,
      computeHmacSha256Signature: (value, key) => createHmac('sha256', key).update(value).digest(),
      base64EncodeWebSafe: bytes => bytes.toString('base64url')
    },
    MailApp: { sendEmail(message) { sent.push(message); } },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }) }
  });
  vm.runInContext(readFileSync(__dirname + '/SelahEmail.gs', 'utf8'), context);
  vm.runInContext(readFileSync(__dirname + '/SendUpdate.gs', 'utf8'), context);
  context.setupSubscriptions();
  calls.length = 0;
  function post(overrides, event = {}) {
    const parameter = overrides?.action ? overrides :
      { noticeVersion, email: '  Test+Selah@Example.COM ', adult: 'true', consent: 'true', language: 'es', elapsed: '1200', website: '', ...overrides };
    return context.doPost({
      postData: { length: 120, type: 'application/x-www-form-urlencoded;charset=UTF-8' },
      parameter,
      parameters: Object.fromEntries(Object.entries(parameter).map(([key, value]) => [key, [value]])),
      ...event
    });
  }
  return { post, rows, calls, lock, context, properties, triggers, sent, draft };
}

// The private browser suite imports the same fake services without running this suite.
module.exports = { fixture };
if (require.main !== module) return;

test('upgrades seven columns without changing records, key or trigger on re-run', () => {
  const { rows, post, context, triggers, properties } = fixture();
  post();
  const key = properties.get('SELAH_UNSUBSCRIBE_KEY');
  for (const row of rows) row.length = 7;
  const previous = [...rows[1]];
  context.setupSubscriptions();
  context.setupSubscriptions();
  assert.deepEqual(rows[1], previous);
  assert.deepEqual(rows[0].slice(7), ['Last update sent at', 'Inactive since', 'Consent notice version']);
  assert.ok(key);
  assert.equal(properties.get('SELAH_UNSUBSCRIBE_KEY'), key);
  assert.deepEqual(triggers.map(t => t.getHandlerFunction()), ['expireSubscriptions']);
  rows[0][7] = 'Other data';
  assert.throws(() => context.setupSubscriptions(), /header/);
  assert.equal(rows[0][7], 'Other data');
});

test('missing trigger permission stops setup before it locks or changes the sheet', () => {
  const { context, rows, calls } = fixture();
  rows[0].length = 7;
  context.ScriptApp.requireScopes = () => { throw new Error('authorization required'); };
  assert.throws(() => context.setupSubscriptions(), /authorization required/);
  assert.equal(rows[0].length, 7);
  assert.deepEqual(calls, []);
});

test('signup and duplicate lookups stay locked until flush and preserve consent', () => {
  const { rows, post, calls } = fixture();
  assert.deepEqual(post(), { ok: true, status: 'processed' });
  assert.deepEqual(calls, ['lock', 'append', 'flush', 'release']);
  const row = rows[1];
  assert.equal(row.length, 10);
  assert.equal(row[9], noticeVersion);
  assert.match(row[0], /^[a-f0-9-]{36}$/);
  assert.equal(row[1], 'test+selah@example.com');
  assert.equal(row[2].getTime(), row[6].getTime());
  assert.deepEqual(row.slice(3, 6), ['Subscribed', 'es', 'Selah homepage v2']);
  assert.deepEqual(post({ email: row[1], language: 'en' }), { ok: true, status: 'processed' });
  assert.deepEqual(calls.slice(-4), ['lock', 'search', 'flush', 'release']);
  assert.equal(row[4], 'es');
  assert.equal(rows.length, 2);
});

test('validates input before taking the lock', () => {
  const { post, rows, calls } = fixture();
  for (const email of ['bad', 'a@b', 'two@@example.com', 'a..b@example.com', 'a@-x.com', '=x@example.com',
    ' +x@example.com', '-x@example.com', 'a\nb@example.com', 'a'.repeat(65) + '@example.com']) {
    assert.deepEqual(post({ email }), { ok: false, status: 'invalid_email' });
  }
  for (const consent of ['false', 'on', '', undefined]) assert.equal(post({ consent }).status, 'missing_consent');
  for (const fields of [{ website: 'bot' }, { elapsed: '100' }, { language: '=formula' }, {action:'send'}]) {
    assert.equal(post(fields).status, 'rejected');
  }
  assert.equal(post({}, { queryString: 'email=example' }).ok, false);
  assert.equal(post({}, { parameters: { consent: ['false', 'true'] } }).ok, false);
  assert.equal(rows.length, 1);
  assert.deepEqual(calls, []);
});

test('lock contention, header mismatch and failed flush never confirm or leak details', () => {
  const { post, rows, lock, context, calls } = fixture();
  lock.tryLock = () => false;
  assert.equal(post().ok, false);
  assert.equal(rows.length, 1);
  lock.tryLock = () => true;
  rows[0][0] = 'wrong header';
  assert.deepEqual(post(), { ok: false, status: 'error' });
  assert.equal(rows.length, 1);
  rows[0][0] = 'Subscriber ID';
  context.SpreadsheetApp.flush = () => { throw new Error('private details'); };
  assert.deepEqual(post(), { ok: false, status: 'error' });
  assert.equal(calls.at(-1), 'release');
});

test('only a valid signed link can opt out its own address, idempotently', () => {
  const { context, post, rows, sent } = fixture();
  post();
  post({email:'another@example.org'});
  const url = new URL(context.unsubscribeLink_(rows[1]));
  assert.equal(url.search,'?lang=es');
  assert(!url.href.includes('example.com'));
  const token = url.hash.slice(1);
  const unsubscribe = value => post({action:'unsubscribe', token:value});
  for (const invalid of [rows[1][0], '', token.replace(rows[1][0], rows[2][0]), token.slice(0,-1)+(token.endsWith('a')?'b':'a')]) {
    assert.deepEqual(unsubscribe(invalid), {ok:false, status:'invalid_link'});
  }
  rows[1][1] = 'changed@example.com';
  assert.equal(unsubscribe(token).ok, false);
  rows[1][1] = 'test+selah@example.com';
  assert.equal(rows[1][3], 'Subscribed');
  assert.deepEqual(unsubscribe(token), {ok:true, status:'unsubscribed'});
  const time = rows[1][8];
  assert.ok(time instanceof Date);
  assert.equal(unsubscribe(token).ok, true);
  assert.equal(rows[1][8], time);
  assert.equal(rows[1][3], 'Unsubscribed');
  assert.equal(rows[2][3], 'Subscribed');
  assert.equal(post().status, 'processed');
  assert.equal(sent.length, 0);
});

test('expiry uses last sent date or registration, handles leap day and never revives an opt-out', () => {
  const {context, rows, post} = fixture();
  for (let n=1;n<=4;n++) post({email:n+'@example.com'});
  for (const row of rows.slice(1)) row[2] = new Date('2020-02-29T12:34:56Z');
  assert.equal(context.expiresAt_(rows[1]).toISOString(),'2021-02-28T12:34:56.000Z');
  rows[2][7] = new Date();
  rows[3][3] = 'Unsubscribed';
  assert.equal(post({email:'4@example.com'}).status, 'processed');
  assert.equal(context.expireSubscriptions(), 1);
  assert.equal(context.expireSubscriptions(), 0);
  assert.deepEqual(rows.slice(1).map(r => r[3]), ['Expired','Subscribed','Unsubscribed','Expired']);
  assert.ok(rows[1][8] instanceof Date);
  assert.equal(rows[2][8], '');
  assert.equal(rows[3][8], '');
  assert.equal(post({email:'1@example.com'}).status, 'processed');
  assert.equal(rows.length, 5);
});

test('preview and owner-approved sending use the same private link and only a successful send resets time', () => {
  const {context, rows, post, properties, sent, draft} = fixture();
  post({language:'en'});
  const row = rows[1];
  properties.set('SELAH_PREVIEW_ID', row[0]);
  context.prepareUnsubscribeLink();
  const link = properties.get('SELAH_PREVIEW_LINK');
  assert.match(link, /^https:\/\/selahunidos\.com\/unsubscribe\/\?lang=en#v1\./);
  assert.equal(row[7], '');
  draft.splice(0,4,row[0],'News', 'Visit https://selahunidos.com/', '');
  assert.throws(() => context.sendPreparedUpdate(), /SEND/);
  assert.equal(sent.length, 0);
  draft[3] = 'SEND';
  context.sendPreparedUpdate();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, row[1]);
  assert.equal(sent[0].replyTo, 'privacy@example.org');
  assert.ok(sent[0].body.endsWith('privacy@example.org'));
  assert.equal(sent[0].body.split(String.fromCharCode(10))[3], link);
  assert.ok(sent[0].body.startsWith('Visit https://selahunidos.com/'));
  assert.equal(sent[0].htmlBody, undefined);
  assert.ok(row[7] instanceof Date);
  const time = row[7];
  assert.throws(() => context.sendPreparedUpdate(), /SEND/);
  draft[3] = 'SEND';
  context.MailApp.sendEmail = () => { throw new Error('quota'); };
  assert.throws(() => context.sendPreparedUpdate(), /quota/);
  assert.equal(row[7], time);
  assert.notEqual(draft[3], 'SEND');
  assert.equal(post({action:'unsubscribe',token:new URL(link).hash.slice(1)}).ok,true);
  draft[3] = 'SEND';
  context.sendPreparedUpdate();
  assert.match(draft[3], /Skipped/);
  assert.throws(() => context.prepareUnsubscribeLink(), /active subscriber/);
  assert.equal(properties.has('SELAH_PREVIEW_LINK'),false);
});

test('sender checks for expiry before sending even if the trigger has not run', () => {
  const {context, rows, post, sent, draft} = fixture();
  post();
  rows[1][2] = new Date('2000-01-01T00:00:00Z');
  draft.splice(0,4,rows[1][0],'News', 'A short update', 'SEND');
  context.sendPreparedUpdate();
  assert.equal(sent.length,0);
  assert.equal(rows[1][3],'Expired');
  assert.equal(rows[1][7],'');
  assert.match(draft[3], /Skipped/);
});

test('requires a separate adult declaration before looking up an email', () => {
  const { post, rows, calls } = fixture();
  for (const adult of [undefined, 'false', '1', 'on', 'TRUE', '']) {
    assert.deepEqual(post({ adult }), { ok: false, status: 'missing_eligibility' });
  }
  assert.equal(post({ adult: 'true', consent: 'false' }).status, 'missing_consent');
  assert.equal(post({}, { parameters: { adult: ['true', 'false'] } }).status, 'rejected');
  assert.deepEqual(calls, []);
  assert.equal(rows.length, 1);
  assert.equal(post().status, 'processed');
  assert.equal(rows[1].length, 10);
});

test('the previous age declaration cannot qualify a signup for the adult list', () => {
  const { post, rows, calls } = fixture();
  const legacy = { noticeVersion, eligible: 'true', email: 'old@example.org', consent: 'true', language: 'en', elapsed: '1300' };
  assert.deepEqual(post(legacy, { parameter: legacy, parameters: Object.fromEntries(
    Object.entries(legacy).map(([key, value]) => [key, [value]])
  ) }), { ok: false, status: 'missing_eligibility' });
  assert.equal(rows.length, 1);
  assert.deepEqual(calls, []);
});

test('a legacy signup stays excluded from updates and can still opt out', () => {
  const { post, rows, draft, sent, context } = fixture();
  post();
  const row = rows[1];
  row[5] = 'Selah homepage';
  const token = new URL(context.unsubscribeLink_(row)).hash.slice(1);
  draft.splice(0, 4, row[0], 'News', 'Test update', 'SEND');
  context.sendPreparedUpdate();
  assert.equal(sent.length, 0);
  assert.equal(post().status, 'processed');
  assert.equal(row[5], 'Selah homepage');
  assert.equal(post({ action: 'unsubscribe', token }).status, 'unsubscribed');
});

test('signup is off by default and leaves signed opt-outs available', () => {
  const { post, context, rows, calls, properties } = fixture();
  post();
  const token = new URL(context.unsubscribeLink_(rows[1])).hash.slice(1);
  calls.length = 0;
  properties.delete('SELAH_EMAIL_RELEASE');
  properties.set('SELAH_SIGNUPS_ENABLED', 'true');
  assert.deepEqual(post(), { ok: false, status: 'paused' });
  for (const value of ['false', '', 'TRUE', '1']) {
    properties.set('SELAH_EMAIL_RELEASE', value);
    assert.equal(post({email: 'another@example.com'}).status, 'paused');
  }
  assert.deepEqual(calls, []);
  assert.equal(post({ action: 'unsubscribe', token }).status, 'unsubscribed');
  assert.equal(rows[1][3], 'Unsubscribed');
  assert.equal(rows.length, 2);
});

test('inactive preview only returns aggregate counts and never changes the sheet', () => {
  const { post, context, rows } = fixture();
  assert.equal(context.previewInactiveRecords().Expired, 0);
  post();
  post({ email: 'second@example.com' });
  post({ email: 'third@example.com' });
  rows[1][3] = 'Expired';
  rows[2][3] = 'Unsubscribed';
  rows[2][8] = new Date();
  const before = JSON.stringify(rows);
  assert.deepEqual({...context.previewInactiveRecords()}, { Unsubscribed: 1, Expired: 1, missingInactiveDate: 1 });
  assert.equal(JSON.stringify(rows), before);
});

test('missing, stale, malformed or future approval cannot cause a lookup or send', () => {
  const { post, calls, rows, properties } = fixture();
  for (const version of ['', undefined, noticeVersion.replace('01-01', '01-02')]) {
    assert.equal(post({noticeVersion:version}).status, 'paused');
  }
  for (const [date, contact] of [['2099-01-01','privacy@example.org'], ['2020-02-31','privacy@example.org'], ['2020-01-01','bad']]) {
    const version = date + '.' + 'b'.repeat(64);
    properties.set('SELAH_EMAIL_RELEASE', JSON.stringify({version, contact}));
    assert.equal(post({noticeVersion:version}).status, 'paused');
  }
  assert.deepEqual(calls, []);
  assert.equal(rows.length, 1);
});

test('recheck inside the lock stops a pending signup after a pause', () => {
  const { post, rows, lock, properties } = fixture();
  lock.tryLock = () => { properties.delete('SELAH_EMAIL_RELEASE'); return true; };
  assert.equal(post().status, 'paused');
  assert.equal(rows.length, 1);
});

test('nine-column upgrade preserves opt-out links and excludes unverifiable consent from sending', () => {
  const { rows, post, context, draft, sent } = fixture();
  post();
  for (const row of rows) row.length = 9;
  const token = new URL(context.unsubscribeLink_(rows[1])).hash.slice(1);
  context.setupSubscriptions();
  assert.equal(rows[0][9], 'Consent notice version');
  assert.equal(rows[1][9], undefined);
  draft.splice(0,4,rows[1][0], 'News', 'Hello', 'SEND');
  context.sendPreparedUpdate();
  assert.equal(sent.length, 0);
  assert.equal(post({action:'unsubscribe', token}).status, 'unsubscribed');
});

test('same public receipt for new, duplicate and inactive addresses with no reactivation', () => {
  const { post, rows, context, sent, properties, draft } = fixture();
  const receipt = post();
  assert.deepEqual(post(), receipt);
  properties.delete('SELAH_EMAIL_RELEASE');
  draft.splice(0,4,rows[1][0], 'News', 'Hello', 'SEND');
  assert.throws(() => context.sendPreparedUpdate(), /paused/);
  assert.equal(sent.length, 0);
  properties.set('SELAH_EMAIL_RELEASE', release);
  for (const state of ['Unsubscribed', 'Expired']) {
    rows[1][3] = state;
    assert.deepEqual(post(), receipt);
    assert.equal(rows[1][3], state);
  }
  assert.equal(rows.length, 2);
});
