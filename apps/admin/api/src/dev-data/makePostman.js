// Builds the Postman collection apps/admin/api/TabibiGo-Admin.postman_collection.json (v2.1) for Khaled's tests.
// Run: npm run postman:build, then import the file in Postman (Replace). Only scripts that save tokens / ids.

const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', '..', 'TabibiGo-Admin.postman_collection.json'); // apps/admin/api

const bearer = (value) => ({ type: 'bearer', bearer: [{ key: 'token', value, type: 'string' }] });
const AUTH = {
  owner: bearer('{{ownerToken}}'),
  sara: bearer('{{saraToken}}'),
  omar: bearer('{{omarToken}}'),
  owner2: bearer('{{ownerToken2}}'),
  ownerOld: bearer('{{oldOwnerToken}}'),
  mfa: bearer('{{mfaToken}}'), // the two-factor step token, used where an access token is expected (must fail)
  hana: bearer('{{hanaToken}}'),
  broken: bearer('{{brokenToken}}'), // filled by a pre-request script, so Postman does not see a "secret" value
  none: { type: 'noauth' },
};

const saveVar = (name, jsonPath, code) => [
  `if (pm.response.code === ${code}) pm.collectionVariables.set("${name}", pm.response.json().${jsonPath});`,
];
// The refresh token arrives only in the Set-Cookie header. Postman's jar keeps just one refreshToken for
// localhost, so each person / device also keeps its own copy in a variable. An empty (clearing) cookie is ignored.
// It looks at EVERY Set-Cookie header (not only the first one).
const saveRefresh = (varName) => [
  '{',
  '  const cookies = pm.response.headers.all().filter((h) => h.key.toLowerCase() === "set-cookie").map((h) => h.value);',
  '  const found = cookies.map((c) => c.match(/^refreshToken=([^;]+)/)).find(Boolean);',
  `  if (found) pm.collectionVariables.set("${varName}", found[1]);`,
  '}',
];
const REFRESH_VAR = {
  ownerToken: 'ownerRefresh', ownerToken2: 'ownerRefresh2', saraToken: 'saraRefresh', omarToken: 'omarRefresh', hanaToken: 'hanaRefresh',
};
// Whose authenticator key a token uses (both owner devices share the owner's key)
const PERSON = { ownerToken: 'owner', ownerToken2: 'owner', saraToken: 'sara', omarToken: 'omar', hanaToken: 'hana' };

// The 6-digit code Google Authenticator would show (TOTP, RFC 6238), with Postman's CryptoJS
const TOTP_FN = [
  'const totpFor = (secret, step) => {',
  '  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";',
  '  let bits = "";',
  '  for (const ch of String(secret || "").toUpperCase()) { const v = A.indexOf(ch); if (v >= 0) bits += v.toString(2).padStart(5, "0"); }',
  '  let keyHex = "";',
  '  for (let i = 0; i + 8 <= bits.length; i += 8) keyHex += parseInt(bits.slice(i, i + 8), 2).toString(16).padStart(2, "0");',
  '  const mac = CryptoJS.HmacSHA1(CryptoJS.enc.Hex.parse(step.toString(16).padStart(16, "0")), CryptoJS.enc.Hex.parse(keyHex)).toString(CryptoJS.enc.Hex);',
  '  const off = parseInt(mac.slice(-1), 16);',
  '  return String((parseInt(mac.substr(off * 2, 8), 16) & 0x7fffffff) % 1000000).padStart(6, "0");',
  '};',
];

// LOGIN script. Without two-factor it just keeps the token and the refresh cookie. With two-factor it does the
// second step by itself (pm.sendRequest) with this person's key ({person}MfaSecret); on the very first login of
// an owner / super-admin it also SETS two-factor up and prints the key and the recovery codes in the Postman Console.
const loginScript = (tokenVar) => {
  const person = PERSON[tokenVar];
  return [
    `const tokenVar = "${tokenVar}", refreshVar = "${REFRESH_VAR[tokenVar]}";`,
    `const secretVar = "${person}MfaSecret", stepVar = "${person}MfaLastStep", codesVar = "${person}RecoveryCodes";`,
    ...TOTP_FN,
    '// Keeps the access token and the refresh cookie of a response that started a session',
    'const keep = (res) => {',
    '  const data = res.json();',
    '  if (res.code !== 200 || !data.token) { console.log("Two-factor step failed:", res.code, data.message); return; }',
    '  pm.collectionVariables.set(tokenVar, data.token);',
    '  const found = res.headers.all().filter((h) => h.key.toLowerCase() === "set-cookie").map((h) => h.value).map((c) => c.match(/^refreshToken=([^;]+)/)).find(Boolean);',
    '  if (found) pm.collectionVariables.set(refreshVar, found[1]);',
    '  const codes = data.data && data.data.recoveryCodes;',
    '  if (codes) { pm.collectionVariables.set(codesVar, codes.join(" ")); console.log("Recovery codes, save them now: " + codes.join("  ")); }',
    '};',
    'const post = (path, payload, done) => pm.sendRequest({',
    '  url: pm.collectionVariables.get("baseUrl") + path,',
    '  method: "POST",',
    '  header: [{ key: "Content-Type", value: "application/json" }],',
    '  body: { mode: "raw", raw: JSON.stringify(payload) },',
    '}, (err, res) => { if (err) console.log(err); else done(res); });',
    '// Sends the code of the next free 30-second step (a code works once). Waits when the current ones are used.',
    'const sendCode = (path, mfaToken) => {',
    '  const now = Math.floor(Date.now() / 30000);',
    '  const step = Math.max(now, Number(pm.collectionVariables.get(stepVar) || 0) + 1);',
    '  const go = () => post(path, { mfaToken, code: totpFor(pm.collectionVariables.get(secretVar), step) }, (res) => {',
    '    if (res.code === 200) pm.collectionVariables.set(stepVar, String(step));',
    '    keep(res);',
    '  });',
    '  const waitMs = (step - 1) * 30000 - Date.now() + 500;',
    '  if (waitMs > 0) { console.log("Waiting " + Math.round(waitMs / 1000) + " s for a fresh two-factor code..."); setTimeout(go, waitMs); } else go();',
    '};',
    'const first = pm.response.json();',
    'if (pm.response.code === 200 && first.token) keep(pm.response);',
    'else if (pm.response.code === 200 && first.mfaRequired) {',
    '  if (pm.collectionVariables.get(secretVar)) sendCode("/auth/mfa/verify", first.mfaToken);',
    '  else console.log("No " + secretVar + " in Variables: send POST /auth/mfa/verify yourself with the code from Google Authenticator.");',
    '} else if (pm.response.code === 200 && first.mfaSetupRequired) {',
    '  post("/auth/mfa/enroll/start", { mfaToken: first.mfaToken }, (res) => {',
    '    if (res.code !== 200) { console.log("Two-factor setup failed:", res.code, res.json().message); return; }',
    '    pm.collectionVariables.set(secretVar, res.json().data.secret);',
    '    pm.collectionVariables.set(stepVar, "0");',
    '    console.log("Two-factor key for " + secretVar.replace("MfaSecret", "") + " (add it to Google Authenticator now): " + res.json().data.secret);',
    '    sendCode("/auth/mfa/enroll/confirm", first.mfaToken);',
    '  });',
    '}',
  ];
};
// Every request that can answer with a token uses the login script (for a plain token it only keeps it)
const saveToken = (name) => (PERSON[name] ? loginScript(name) : saveVar(name, 'token', 200));
const saveId = (name, code) => saveVar(name, 'data.staff._id', code);
// Saves the ids of the first 3 documents of GET /provider-applications/:id
// Test script of a GET /provider-applications/:id: approves every document of it that is not approved yet
// (one PATCH per document with pm.sendRequest), so the next request starts with complete documents.
const approveAllDocuments = (appVar) => [
  'const docs = (pm.response.json().data?.documents || []).filter((d) => d.status !== "approved");',
  'const base = pm.collectionVariables.get("baseUrl");',
  `const appId = pm.collectionVariables.get("${appVar}");`,
  'console.log("approving " + docs.length + " documents");',
  'docs.forEach((d) => pm.sendRequest({',
  '  url: base + "/provider-applications/" + appId + "/documents/" + d._id + "/approve",',
  '  method: "PATCH",',
  '  header: [{ key: "Authorization", value: "Bearer " + pm.collectionVariables.get("ownerToken") }],',
  '}, (err, res) => console.log("approve " + d.documentType + ": " + (err ? err : res.code))));',
];
const saveAppIds = () => [
  'const list = pm.response.json().data?.applications || [];',
  '["appId", "appId2", "appId3"].forEach((key, i) => { if (list[i]) pm.collectionVariables.set(key, list[i]._id); });',
];
const saveDocIds = () => [
  'const docs = pm.response.json().data?.documents || [];',
  '["docId1", "docId2", "docId3"].forEach((key, i) => { if (docs[i]) pm.collectionVariables.set(key, docs[i]._id); });',
];

const req = (name, method, urlPath, auth, expect, { body, script, note, pre, headers = [], noJar } = {}) => {
  const request = {
    method,
    header: [...(body === undefined ? [] : [{ key: 'Content-Type', value: 'application/json' }]), ...headers],
    url: `{{baseUrl}}${urlPath}`,
    auth: AUTH[auth],
    description: (note ? `${note}\n\n` : '') + `المتوقع: ${expect}`,
  };
  if (body !== undefined) {
    request.body = {
      mode: 'raw',
      raw: typeof body === 'string' ? body : JSON.stringify(body, null, 2),
      options: { raw: { language: 'json' } },
    };
  }
  const item = { name, request };
  const event = [];
  if (pre) event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: pre } });
  if (script) event.push({ listen: 'test', script: { type: 'text/javascript', exec: script } });
  if (event.length) item.event = event;
  // Postman's cookie jar is off for this request: only the Cookie header written here is sent
  if (noJar) item.protocolProfileBehavior = { disableCookies: true };
  return item;
};

// POST /auth/refresh with one person's / device's refresh token, sent by hand (jar off).
// With saveAs it keeps the new access token and the new refresh token when the answer is 200.
const refreshWith = (name, refreshVar, expect, { saveAs, headers = [], note, pre } = {}) =>
  req(name, 'POST', '/auth/refresh', 'none', expect, {
    noJar: true,
    headers: [{ key: 'Cookie', value: `refreshToken={{${refreshVar}}}` }, ...headers],
    script: saveAs ? [...saveVar(saveAs, 'token', 200), ...saveRefresh(refreshVar)] : undefined,
    note,
    pre,
  });

// Pre-request: this person's current code in {{totpCode}} (from {person}MfaSecret).
// A code works once, so it takes the next 30-second step when the current one was already used.
const totpPre = (person) => [
  ...TOTP_FN,
  'const now = Math.floor(Date.now() / 30000);',
  `const step = Math.max(now, Number(pm.collectionVariables.get("${person}MfaLastStep") || 0) + 1);`,
  'if (step > now + 1) console.log("This 30-second code was already used: wait about 30 seconds and send again.");',
  `pm.collectionVariables.set("totpCode", totpFor(pm.collectionVariables.get("${person}MfaSecret"), step));`,
  'pm.collectionVariables.set("totpStep", String(step));',
];
// Test: remember that this step's code is used up (only when the server accepted it)
const totpUsed = (person) => [
  `if (pm.response.code === 200) pm.collectionVariables.set("${person}MfaLastStep", pm.collectionVariables.get("totpStep"));`,
];
const saveMfaToken = () => [
  'if (pm.response.code === 200 && pm.response.json().mfaToken) pm.collectionVariables.set("mfaToken", pm.response.json().mfaToken);',
];
const saveRecoveryCodes = () => [
  'const codes = pm.response.json().data?.recoveryCodes || [];',
  'if (codes[0]) pm.collectionVariables.set("recoveryCode1", codes[0]);',
  'if (codes[1]) pm.collectionVariables.set("recoveryCode2", codes[1]);',
];

// Pre-request: dates relative to now, for the interview / exam bodies
const DATES = [
  'const at = (ms) => new Date(Date.now() + ms).toISOString();',
  'pm.collectionVariables.set("soonDate", at(60 * 1000));',
  'pm.collectionVariables.set("futureDate", at(2 * 24 * 3600 * 1000));',
  'pm.collectionVariables.set("futureDate2", at(3 * 24 * 3600 * 1000));',
  'pm.collectionVariables.set("pastDate", at(-3600 * 1000));',
];

// Pre-request: Egypt dates (YYYY-MM-DD) for the reports and the bookings filter: today, and 45, 100, 300 and 400
// days ago. Intl gives the real Cairo date; without time-zone support it falls back to UTC + 2 hours.
const REPORT_DAYS = [
  'const cairo = (ms) => {',
  '  try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); }',
  '  catch (e) { return new Date(ms + 2 * 3600 * 1000).toISOString().slice(0, 10); }',
  '};',
  'const today = cairo(Date.now());',
  'const add = (n) => { const [y, m, d] = today.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };',
  '[["dayToday", 0], ["dayMinus45", -45], ["dayMinus100", -100], ["dayMinus300", -300], ["dayMinus400", -400]].forEach(([key, n]) => pm.collectionVariables.set(key, add(n)));',
];

// Saves the id of the session of THIS device (the one marked current) from GET /auth/sessions
const saveCurrentSession = (varName) => [
  'const mine = (pm.response.json().data?.sessions || []).find((s) => s.current);',
  `if (mine) pm.collectionVariables.set("${varName}", mine._id);`,
];

const folder = (name, item, description) => ({ name, description, item });

// Bodies used more than once
const OWNER_LOGIN = { email: '{{ownerEmail}}', password: '{{ownerPassword}}' };
const SARA_LOGIN = { email: 'sara@test.com', password: 'Sara-Pass-123456' };
const OMAR_LOGIN = { email: 'omar@test.com', password: 'Omar-Pass-123456' };
// Omar's password as it is NOW (request 39 changes it and updates {{omarPassword}})
const OMAR_LOGIN_NOW = { email: 'omar@test.com', password: '{{omarPassword}}' };
const OMAR_PW_NOW = { currentPassword: '{{omarPassword}}' };
const HANA_LOGIN = { email: '{{hanaEmail}}', password: 'Hana-Pass-123456' }; // a new Hana each run (B4)
const SARA = {
  name: 'Sara',
  email: 'sara@test.com',
  password: 'Sara-Pass-123456',
  passwordConfirm: 'Sara-Pass-123456',
  role: 'super-admin',
  permissions: ['services', 'reports'],
  currentPassword: '{{ownerPassword}}',
};
const OMAR = {
  name: 'Omar',
  email: 'omar@test.com',
  password: 'Omar-Pass-123456',
  passwordConfirm: 'Omar-Pass-123456',
  role: 'admin',
  permissions: ['services'],
  currentPassword: 'Sara-Pass-123456',
};
const SARA_PW = { currentPassword: 'Sara-Pass-123456' };
const OWNER_PW = { currentPassword: '{{ownerPassword}}' };
const { currentPassword: _omitted, ...SARA_NO_PW } = SARA;

const items = [
  folder('0 - Helpers (use any time)', [
    req('H1 [Owner] Login', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    refreshWith('H2 [Owner] Refresh', 'ownerRefresh', '200 ومعاه token جديد (بيتحفظ في ownerToken لوحده)', { saveAs: 'ownerToken' }),
    req('H3 [Sara] Login', 'POST', '/auth/login', 'none', '200', { body: SARA_LOGIN, script: saveToken('saraToken') }),
    refreshWith('H4 [Sara] Refresh', 'saraRefresh', '200 ومعاه token جديد', { saveAs: 'saraToken' }),
    req('H5 [Omar] Login', 'POST', '/auth/login', 'none', '200', {
      body: OMAR_LOGIN_NOW,
      script: saveToken('omarToken'),
      note: 'omarPassword بيبدأ Omar-Pass-123456، وبيتغيّر لوحده لـ Omar-New-Pass-123 لما طلب 39 (Change password) ينجح. لو رجّع 401 وإنت عامل Step 3G قبل كده، غيّر omarPassword في تاب Variables لـ Omar-New-Pass-123.',
    }),
    refreshWith('H6 [Omar] Refresh', 'omarRefresh', '200 ومعاه token جديد', { saveAs: 'omarToken' }),
  ], [
    'الـ access token بيعيش 5 دقايق بس. لو أي طلب رجّع 401 وفيه "access token has expired" أو "replaced by a newer one"، شغّل Refresh بتاع نفس الشخص من هنا وارجع ابعت الطلب تاني.',
    'كل Refresh محتاج إن Login نفس الشخص يكون نجح قبله في نفس الـ Collection. بعد أي Import كل المتغيرات بتفضى، فلو Refresh رجّع "No refresh token was sent" اعمل Login الأول.',
    'لو الـ Refresh نفسه رجّع 401 "has ended" أو "inactivity"، يبقى الـ session خلصت (الأونر و Sara بعد 15 دقيقة من غير استخدام، و Omar بعد 30)، فاعمل Login.',
  ].join('\n')),

  folder('Step 2 - Login (Owner)', [
    req('01 Health', 'GET', '/health', 'none', '200 و "database": "connected"'),
    req('02 [Owner] Login', 'POST', '/auth/login', 'none',
      '200. الأونر مجبر على الـ 2FA، فالرد هنا هو الخطوة الأولى: mfaRequired (أو mfaSetupRequired أول مرة) ومعاه mfaToken، ومفيش token. الـ script بيكمّل الخطوة التانية لوحده ويحفظ التوكن في ownerToken', {
        body: OWNER_LOGIN,
        script: saveToken('ownerToken'),
        note: 'افتح Postman Console (Ctrl+Alt+C) عشان تشوف الخطوة التانية. أول login خالص: الـ script بيفعّل الـ 2FA للأونر ويطبع المفتاح (Two-factor key) والـ recovery codes في الـ Console. ضيف المفتاح في Google Authenticator واحفظ الأكواد في مكان آمن، عشان لو متغيرات Postman اتمسحت.',
      }),
    req('03a Login - wrong password', 'POST', '/auth/login', 'none', '401: Incorrect email or password', {
      body: { email: '{{ownerEmail}}', password: 'wrong-password-123' },
    }),
    req('03b Login - wrong email', 'POST', '/auth/login', 'none', '401 بنفس رسالة 03a بالظبط', {
      body: { email: 'nobody@test.com', password: 'wrong-password-123' },
    }),
    req('04 Login - NoSQL injection', 'POST', '/auth/login', 'none', '400', {
      body: { email: { $gt: '' }, password: 'x' },
    }),
    req('05a Login - empty body', 'POST', '/auth/login', 'none', '400: Please provide email and password', {
      body: {},
    }),
    req('05b Login - broken JSON', 'POST', '/auth/login', 'none', '400: Invalid JSON', {
      body: '{"email": "x}',
      note: 'الـ JSON ده بايظ بالقصد. لو Postman علّم عليه بالأحمر، ابعته عادي.',
    }),
    req('06 GET me - no token', 'GET', '/auth/me', 'none', '401: You are not logged in'),
    req('07 [Owner] GET me', 'GET', '/auth/me', 'owner', '200. الـ _id بيتحفظ في ownerId لوحده', {
      script: saveId('ownerId', 200),
    }),
    req('08 GET me - broken token', 'GET', '/auth/me', 'broken', '401: Invalid token. Please log in again.', {
      note: 'التوكن هنا هو توكن الأونر وزايد عليه حرف x، فالتوقيع مش هيبقى صح.',
      pre: ['pm.collectionVariables.set("brokenToken", pm.collectionVariables.get("ownerToken") + "x");'],
    }),
    req('09 Check security headers', 'GET', '/health', 'none',
      'افتح تاب Headers في الرد: فيه RateLimit و X-Content-Type-Options و Strict-Transport-Security، ومفيش X-Powered-By'),
  ], '⚠️ ما تجرّبش أكتر من 4 باسوردات غلط ورا بعض على الأونر، وإلا الحساب هيتقفل 15 دقيقة. أي login صح بيصفّر العدّاد.'),

  folder('Step 3A - Owner creates Sara', [
    req('10 [Owner] Create Sara (super-admin)', 'POST', '/staff', 'owner',
      '201، ومفيش password في الرد، و createdBy = ownerId. الـ _id بيتحفظ في saraId لوحده', {
        body: SARA, script: saveId('saraId', 201),
      }),
    req('11a [Owner] Create - no currentPassword', 'POST', '/staff', 'owner', '400: Please provide your currentPassword', {
      body: SARA_NO_PW,
    }),
    req('11b [Owner] Create - wrong currentPassword', 'POST', '/staff', 'owner', '403: Your current password is incorrect', {
      body: { ...SARA, currentPassword: 'wrong-password-123' },
    }),
    req('12a [Owner] Create - role owner', 'POST', '/staff', 'owner', '403: You can only give roles lower than your own', {
      body: { ...SARA, role: 'owner' },
    }),
    req('12b [Owner] Create - role xyz', 'POST', '/staff', 'owner', '400: Invalid role', {
      body: { ...SARA, role: 'xyz' },
    }),
    req('12c [Owner] Create - permission hack', 'POST', '/staff', 'owner', '400: permissions must be an array of ...', {
      body: { ...SARA, permissions: ['hack'] },
    }),
    req('13 [Sara] Login', 'POST', '/auth/login', 'none', '200. التوكن بيتحفظ في saraToken لوحده', {
      body: SARA_LOGIN, script: saveToken('saraToken'),
    }),
  ]),

  folder('Step 3B - Sara creates Omar', [
    req('14 [Sara] Create Omar (admin)', 'POST', '/staff', 'sara', '201. الـ _id بيتحفظ في omarId لوحده', {
      body: OMAR, script: saveId('omarId', 201),
    }),
    req('15 [Sara] Create - permission balance', 'POST', '/staff', 'sara', '403، لأن Sara معاهاش balance', {
      body: { ...OMAR, permissions: ['balance'] },
    }),
    req('16 [Sara] Create - role super-admin', 'POST', '/staff', 'sara', '403: You can only give roles lower than your own', {
      body: { ...OMAR, role: 'super-admin' },
    }),
    req('17a [Omar] Login', 'POST', '/auth/login', 'none', '200. التوكن بيتحفظ في omarToken لوحده', {
      body: OMAR_LOGIN, script: saveToken('omarToken'),
    }),
    req('17b [Omar] GET staff', 'GET', '/staff', 'omar', '403'),
    req('17c [Omar] GET audit logs', 'GET', '/audit-logs', 'omar', '403'),
    req('17d [Omar] Create staff', 'POST', '/staff', 'omar', '403', {
      body: {
        name: 'X', email: 'x@test.com', password: 'X-Pass-123456', passwordConfirm: 'X-Pass-123456',
        role: 'admin', currentPassword: 'Omar-Pass-123456',
      },
    }),
  ]),

  folder('Step 3C - Reading', [
    req('18 [Sara] GET staff', 'GET', '/staff', 'sara', '200، وفيه Omar بس'),
    req('19 [Owner] GET staff', 'GET', '/staff', 'owner', '200، وفيه Sara و Omar، ومفيش الأونر'),
    req('20a [Sara] GET owner', 'GET', '/staff/{{ownerId}}', 'sara', '403'),
    req('20b [Sara] GET herself', 'GET', '/staff/{{saraId}}', 'sara', '403'),
    req('21 [Sara] GET invalid id', 'GET', '/staff/abc', 'sara', '400: Invalid _id: abc.'),
  ]),

  folder('Step 3D - Permissions', [
    req('22 [Sara] Omar permissions = services, reports', 'PATCH', '/staff/{{omarId}}/permissions', 'sara', '200', {
      body: { permissions: ['services', 'reports'], ...SARA_PW },
    }),
    req('23 [Sara] Omar permissions + balance', 'PATCH', '/staff/{{omarId}}/permissions', 'sara',
      '403، لأن مفيش balance مع Sara', { body: { permissions: ['services', 'reports', 'balance'], ...SARA_PW } }),
    req('24 [Owner] Omar permissions = balance', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance'], ...OWNER_PW },
    }),
    req('25 [Sara] Omar permissions = balance, services', 'PATCH', '/staff/{{omarId}}/permissions', 'sara',
      '200، لأن balance كان مع Omar أصلاً', { body: { permissions: ['balance', 'services'], ...SARA_PW } }),
    req('26 [Owner] Sara permissions = services, reports, balance', 'PATCH', '/staff/{{saraId}}/permissions', 'owner',
      '200. دلوقتي Sara تقدر تدّي balance', { body: { permissions: ['services', 'reports', 'balance'], ...OWNER_PW } }),
    req('27 [Sara] Owner permissions', 'PATCH', '/staff/{{ownerId}}/permissions', 'sara', '403', {
      body: { permissions: [], ...SARA_PW },
    }),
  ]),

  folder('Step 3E - Role', [
    req('28 [Sara] Omar role = super-admin', 'PATCH', '/staff/{{omarId}}/role', 'sara', '403', {
      body: { role: 'super-admin', ...SARA_PW },
    }),
    req('29a [Owner] Omar role = super-admin', 'PATCH', '/staff/{{omarId}}/role', 'owner', '200', {
      body: { role: 'super-admin', ...OWNER_PW },
    }),
    req('29b [Omar] GET staff (now super-admin, no 2FA)', 'GET', '/staff', 'omar',
      '401: Two-factor authentication is required for your account. Please log in again to set it up. (الدور بيتقري من الداتابيز في كل طلب: Omar بقى super-admin ومعندوش 2FA، فالـ session بتاعته وقفت على طول)'),
    req('30a [Owner] Omar role = admin', 'PATCH', '/staff/{{omarId}}/role', 'owner', '200', {
      body: { role: 'admin', ...OWNER_PW },
    }),
    req('30b [Omar] Login', 'POST', '/auth/login', 'none', '200 ومعاه token على طول (رجع admin، والـ 2FA للأدمن اختيارية)', {
      body: OMAR_LOGIN, script: saveToken('omarToken'),
    }),
    req('30c [Omar] GET staff', 'GET', '/staff', 'omar', '403'),
  ]),

  folder('Step 3F - Deactivate', [
    req('31a [Sara] Deactivate owner', 'PATCH', '/staff/{{ownerId}}/deactivate', 'sara', '403', { body: SARA_PW }),
    req('31b [Sara] Deactivate herself', 'PATCH', '/staff/{{saraId}}/deactivate', 'sara', '403', { body: SARA_PW }),
    req('32 [Sara] Deactivate Omar', 'PATCH', '/staff/{{omarId}}/deactivate', 'sara', '200 و "active": false', {
      body: SARA_PW,
    }),
    req('33a [Omar] GET me (deactivated)', 'GET', '/auth/me', 'omar', '401'),
    req('33b [Omar] Login (deactivated)', 'POST', '/auth/login', 'none', '401: Incorrect email or password', {
      body: OMAR_LOGIN, script: saveToken('omarToken'),
    }),
    req('34a [Sara] GET staff', 'GET', '/staff', 'sara', 'Omar مش موجود'),
    req('34b [Sara] GET inactive staff', 'GET', '/staff?status=inactive', 'sara', 'Omar موجود'),
    req('35a [Sara] Reactivate Omar', 'PATCH', '/staff/{{omarId}}/reactivate', 'sara', '200', { body: SARA_PW }),
    req('35b [Omar] GET me (old token)', 'GET', '/auth/me', 'omar',
      '401: Your session has ended. Please log in again.'),
    req('35c [Omar] Login', 'POST', '/auth/login', 'none', '200. التوكن الجديد بيتحفظ في omarToken لوحده', {
      body: OMAR_LOGIN, script: saveToken('omarToken'),
    }),
  ]),

  folder('Step 3G - Lock and password (Omar)', [
    req('36a [Omar] Login wrong password - SEND 5 TIMES', 'POST', '/auth/login', 'none',
      '401 أربع مرات، والخامسة 429: The account is locked for 15 minutes', {
        body: { email: 'omar@test.com', password: 'wrong-pass' },
        note: 'ابعت الطلب ده 5 مرات ورا بعض.',
      }),
    req('36b [Omar] Login correct password (while locked)', 'POST', '/auth/login', 'none',
      '429 حتى بالباسورد الصح', { body: OMAR_LOGIN, script: saveToken('omarToken') }),
    req('36c [Omar] Login after unlocking', 'POST', '/auth/login', 'none', '200. التوكن بيتحفظ في omarToken لوحده', {
      body: OMAR_LOGIN,
      script: saveToken('omarToken'),
      note: 'قبل الطلب ده: في Compass افتح collection اسمها staffs، وامسح الحقل lockedUntil من مستند Omar. أو استنى 15 دقيقة.',
    }),
    req('37 [Omar] Change password - wrong current', 'PATCH', '/auth/change-password', 'omar', '403 (مش 401)', {
      body: { currentPassword: 'wrong-pass', newPassword: 'Omar-New-Pass-123', newPasswordConfirm: 'Omar-New-Pass-123' },
    }),
    req('38 [Omar] Change password - same as old', 'PATCH', '/auth/change-password', 'omar',
      '400: The new password must be different from the current one', {
        body: { currentPassword: 'Omar-Pass-123456', newPassword: 'Omar-Pass-123456', newPasswordConfirm: 'Omar-Pass-123456' },
      }),
    req('39 [Omar] Change password', 'PATCH', '/auth/change-password', 'omar', '200 ومعاه توكن جديد', {
      body: { currentPassword: 'Omar-Pass-123456', newPassword: 'Omar-New-Pass-123', newPasswordConfirm: 'Omar-New-Pass-123' },
      // the new token is NOT saved on purpose (40a checks that the old one died); only the password is remembered
      script: ['if (pm.response.code === 200) pm.collectionVariables.set("omarPassword", "Omar-New-Pass-123");'],
    }),
    req('40a [Omar] GET me (old token)', 'GET', '/auth/me', 'omar', '401'),
    req('40b [Omar] Login with OLD password', 'POST', '/auth/login', 'none', '401', { body: OMAR_LOGIN }),
  ]),

  folder('Step 3H - Audit log', [
    req('41 [Owner] GET audit logs', 'GET', '/audit-logs', 'owner',
      'الأحدث الأول، وفيه كل العمليات اللي فاتت بالـ actor والـ target والـ ip، ومفيش باسورد في أي مكان'),
    req('42a [Owner] Audit logs - login.failed only', 'GET', '/audit-logs?action=login.failed', 'owner',
      'محاولات الـ login الفاشلة بس'),
    req('42b [Owner] Audit logs - page 2, 5 per page', 'GET', '/audit-logs?limit=5&page=2', 'owner',
      'الصفحة التانية، 5 في الصفحة'),
    req('43 [Sara] GET audit logs', 'GET', '/audit-logs', 'sara', '403'),
  ]),

  folder('Step 4 - Sessions (Owner)', [
    req('S1 [Owner] Login (device 1)', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN, script: saveToken('ownerToken'),
    }),
    req('S2 [Owner] Login again (device 2)', 'POST', '/auth/login', 'none', '200. التوكن ده بيتحفظ في ownerToken2', {
      body: OWNER_LOGIN, script: saveToken('ownerToken2'),
    }),
    req('S3 [Owner] My sessions', 'GET', '/auth/sessions', 'owner',
      '200، وفيه جهازين على الأقل، واحد منهم "current": true. الـ ID بتاع الجهاز التاني بيتحفظ لوحده', {
        script: [
          'const others = pm.response.json().data.sessions.filter((s) => !s.current);',
          'others.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));',
          'if (others[0]) pm.collectionVariables.set("otherSessionId", others[0]._id);',
        ],
      }),
    req('S4 [Owner] End device 2', 'DELETE', '/auth/sessions/{{otherSessionId}}', 'owner', '200: Session ended'),
    req('S5 [Owner device 2] GET me', 'GET', '/auth/me', 'owner2', '401: Your session has ended. Please log in again.'),
    req('S6 [Owner] Logout', 'POST', '/auth/logout', 'owner', '200: Logged out'),
    req('S7 [Owner] GET me (after logout)', 'GET', '/auth/me', 'owner', '401: Your session has ended'),
    req('S8 [Owner] Login (device 1)', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN, script: saveToken('ownerToken'),
    }),
    req('S9 [Owner] Login (device 2)', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN, script: saveToken('ownerToken2'),
    }),
    req('S10 [Owner] Logout all', 'POST', '/auth/logout-all', 'owner', '200: Logged out from every device'),
    req('S11 [Owner device 2] GET me', 'GET', '/auth/me', 'owner2', '401، لأن logout-all قفل الجهازين'),
    req('S12 [Owner] Login', 'POST', '/auth/login', 'none', '200. ارجع شغّل الطلب ده بعد S13', {
      body: OWNER_LOGIN, script: saveToken('ownerToken'),
    }),
    req('S13 [Owner] GET me after 15 idle minutes (optional)', 'GET', '/auth/me', 'owner',
      '401: Your session expired after inactivity', {
        note: 'قبل الطلب ده: في Compass افتح collection اسمها sessions، وفي آخر session غيّر lastUsedAt لوقت من ساعة فاتت. أو استنى 15 دقيقة من غير ما تبعت أي طلب بالتوكن ده.',
      }),
    req('S14 [Owner] My sessions with a bad id', 'DELETE', '/auth/sessions/abc', 'owner', '400 (اعمل login بـ S12 الأول لو S13 قفل الـ session)'),
  ]),

  folder('Step 4B - Refresh tokens', [
    req('F1 [Owner] Login', 'POST', '/auth/login', 'none',
      '200. الرد هنا هو خطوة الـ 2FA الأولى (mfaRequired)، والـ script بيكمّل /auth/mfa/verify لوحده', {
        body: OWNER_LOGIN,
        script: saveToken('ownerToken'),
        note: 'الـ cookie بتيجي في رد /auth/mfa/verify. افتح Postman Console (Ctrl+Alt+C) ودوس على طلب verify: هتلاقي Set-Cookie: refreshToken=...; Max-Age=28799 أو 28800; Path=/api/v1/auth; HttpOnly; SameSite=Strict (8 ساعات للأونر)، والـ body فيه token بس.',
      }),
    refreshWith('F2 [Owner] Refresh', 'ownerRefresh',
      '200 ومعاه token جديد، و Set-Cookie فيه refreshToken بقيمة جديدة غير بتاعة F1. و Max-Age أقل شوية من 28800، لأن الـ refresh مش بيطوّل الـ session', {
        saveAs: 'ownerToken',
        pre: [
          'pm.collectionVariables.set("oldOwnerToken", pm.collectionVariables.get("ownerToken"));',
          'pm.collectionVariables.set("oldOwnerRefresh", pm.collectionVariables.get("ownerRefresh"));',
        ],
        note: 'قبل ما يتبعت، بيحفظ التوكنز القديمة في oldOwnerToken و oldOwnerRefresh عشان F4 و F5.',
      }),
    req('F3 [Owner] GET me (new access token)', 'GET', '/auth/me', 'owner', '200'),
    req('F4 [Owner] GET me (OLD access token)', 'GET', '/auth/me', 'ownerOld',
      '401: This access token was replaced by a newer one. Refresh it to continue.'),
    refreshWith('F5 [Owner] Refresh with the OLD refresh token (stolen copy)', 'oldOwnerRefresh',
      '401: This login was used from another place, so it was ended for your safety. Please log in again.', {
        note: 'سرقة لأن F3 استخدم التوكن الجديد. لو القديم رجع قبل أي استخدام للجديد وخلال 60 ثانية (رد ضاع)، السيرفر بيدي توكن جديد بدل ما يقفل.',
      }),
    refreshWith('F6 [Owner] Refresh with the NEW refresh token', 'ownerRefresh',
      '401: Your session has ended. Please log in again. (F5 قفل الـ session كلها، حتى للجهاز الأصلي)'),
    req('F7 [Owner] GET me (new access token)', 'GET', '/auth/me', 'owner',
      '401: Your session has ended. (التوكن اتقفل فوراً من غير ما يستنى الـ 5 دقايق)'),
    req('F8 [Owner] Login', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    req('F9 [Owner] Audit logs - reuse', 'GET', '/audit-logs?action=refresh.reuse_detected', 'owner',
      '200، وفيه سطر واحد (أو أكتر لو جربت قبل كده): target = الأونر، ومعاه ip و userAgent'),
    req('F10 Refresh without a cookie', 'POST', '/auth/refresh', 'none',
      '401: No refresh token was sent. Please log in again.', { noJar: true }),
    req('F11a Refresh with a made-up cookie', 'POST', '/auth/refresh', 'none',
      '401: No refresh token was sent. Please log in again.', {
        noJar: true, headers: [{ key: 'Cookie', value: 'refreshToken=abc' }],
      }),
    req('F11b Refresh with a well-formed but unknown token', 'POST', '/auth/refresh', 'none',
      '401: Your session has ended. Please log in again.', {
        noJar: true, headers: [{ key: 'Cookie', value: `refreshToken=${'A'.repeat(43)}` }],
      }),
    refreshWith('F12 [Owner] Refresh from another website', 'ownerRefresh',
      '403: Requests from this website are not allowed', {
        headers: [{ key: 'Origin', value: 'https://evil.example' }],
        note: 'ده تقليد لموقع غريب بيحاول يعمل refresh بالـ cookie بتاعتك.',
      }),
    refreshWith('F13 [Owner] Refresh (normal)', 'ownerRefresh',
      '200، لأن F12 اترفض قبل ما يلمس التوكن', { saveAs: 'ownerToken' }),
    req('F14 [Owner] Logout', 'POST', '/auth/logout', 'owner',
      '200. وفي Headers: Set-Cookie: refreshToken=; ... Expires=Thu, 01 Jan 1970 (الـ cookie اتمسحت)'),
    refreshWith('F15 [Owner] Refresh after logout', 'ownerRefresh', '401: Your session has ended. Please log in again.'),
    req('F16 [Owner] Login (device 1)', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    req('F17 [Owner] Login (device 2)', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken2') }),
    req('F18 [Owner] Logout all (device 1)', 'POST', '/auth/logout-all', 'owner', '200: Logged out from every device'),
    refreshWith('F19 [Owner device 2] Refresh', 'ownerRefresh2', '401: Your session has ended. Please log in again.'),
    req('F20 [Owner] Login (device 1)', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    req('F21 [Owner] Login (device 2)', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken2') }),
    req('F22 [Owner] My sessions', 'GET', '/auth/sessions', 'owner',
      '200. كل session فيها endsAt (آخر لحظة ممكن تعيشها). بيحفظ id الجهاز ده في currentSessionId، و id الجهاز التاني في otherSessionId', {
        script: [
          ...saveCurrentSession('currentSessionId'),
          'const others = pm.response.json().data.sessions.filter((s) => !s.current);',
          'others.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));',
          'if (others[0]) pm.collectionVariables.set("otherSessionId", others[0]._id);',
        ],
      }),
    req('F23 [Owner] End device 2', 'DELETE', '/auth/sessions/{{otherSessionId}}', 'owner', '200: Session ended'),
    refreshWith('F24 [Owner device 2] Refresh', 'ownerRefresh2', '401: Your session has ended. Please log in again.'),
    refreshWith('F25 [Owner] Refresh is not activity (1 of 2)', 'ownerRefresh', '200', {
      saveAs: 'ownerToken',
      note: 'قبل الطلب ده: في Compass افتح sessions، والـ session اللي _id بتاعها = currentSessionId (من تاب Variables)، وغيّر lastUsedAt لوقت من 14 دقيقة فاتت. الأونر مسموحله 15.',
    }),
    refreshWith('F26 [Owner] Refresh is not activity (2 of 2)', 'ownerRefresh',
      '401: Your session expired after inactivity. لأن F25 ما حسبش نشاط، فالـ 15 دقيقة كملت', {
        note: 'استنى دقيقتين بعد F25 وبعدين ابعت. ما تبعتش أي طلب تاني بتوكن الأونر في النص (أي طلب عادي بيتحسب نشاط).',
      }),
    req('F27 [Owner] Login', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    req('F28 [Owner] My sessions (save this one)', 'GET', '/auth/sessions', 'owner', '200. بيحفظ id الجهاز ده في currentSessionId', {
      script: saveCurrentSession('currentSessionId'),
    }),
    refreshWith('F29 [Owner] Refresh after 8 hours', 'ownerRefresh',
      '401: Your session reached its maximum length. Please log in again.', {
        note: 'قبل الطلب ده: في Compass غيّر createdAt بتاع الـ session اللي _id بتاعها = currentSessionId لوقت من 9 ساعات فاتت. سيب expiresAt زي ما هو: ده للتنضيف بس، والحد الحقيقي بيتحسب في كل طلب.',
      }),
    req('F30 [Owner] Login', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    req('F31 [Sara] Login', 'POST', '/auth/login', 'none', '200', { body: SARA_LOGIN, script: saveToken('saraToken') }),
    req('F32 [Sara] My sessions (save this one)', 'GET', '/auth/sessions', 'sara', '200. بيحفظ id الـ session بتاعتها في saraSessionId', {
      script: saveCurrentSession('saraSessionId'),
    }),
    req('F33 [Owner] Sara role = admin', 'PATCH', '/staff/{{saraId}}/role', 'owner', '200', {
      body: { role: 'admin', ...OWNER_PW },
    }),
    req('F34 [Sara] GET me after 20 idle minutes (now admin)', 'GET', '/auth/me', 'sara',
      '200، لأن دورها دلوقتي admin، والـ admin مسموحله 30 دقيقة', {
        note: 'قبل الطلب ده: في Compass غيّر lastUsedAt بتاع الـ session اللي _id بتاعها = saraSessionId لوقت من 20 دقيقة فاتت.',
      }),
    req('F35 [Owner] Sara role = super-admin', 'PATCH', '/staff/{{saraId}}/role', 'owner', '200', {
      body: { role: 'super-admin', ...OWNER_PW },
    }),
    req('F36 [Sara] GET me after 20 idle minutes (now super-admin)', 'GET', '/auth/me', 'sara',
      '401: Your session expired after inactivity. نفس الـ session، بس الدور الحالي (super-admin) مسموحله 15 دقيقة بس', {
        note: 'قبل الطلب ده: في Compass غيّر lastUsedAt لنفس الـ session (saraSessionId) لوقت من 20 دقيقة فاتت تاني، لأن F34 حدّثه.',
      }),
    req('F37 [Sara] Login', 'POST', '/auth/login', 'none', '200 (عشان Sara يبقى معاها توكن شغال للفولدرات التانية)', {
      body: SARA_LOGIN, script: saveToken('saraToken'),
    }),
    req('F38 [Owner] GET me after 5 minutes (optional)', 'GET', '/auth/me', 'owner',
      '401: Your access token has expired. Refresh it to get a new one.', {
        note: 'استنى 5 دقايق بعد آخر login أو refresh للأونر (F30)، وبعدين ابعت.',
      }),
    refreshWith('F39 [Owner] Refresh', 'ownerRefresh', '200', { saveAs: 'ownerToken' }),
    req('F40 [Owner] GET me (after refresh)', 'GET', '/auth/me', 'owner', '200'),
  ], 'الطلبات اللي فيها Refresh بتبعت الـ cookie بإيدها (الـ cookie jar مقفول ليها)، عشان نقدر نجرّب توكن قديم أو جهاز تاني.'),

  folder('Step 5 - Provider applications (read)', [
    req('P1 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN, script: saveToken('ownerToken'),
    }),
    req('P2 [Owner] GET applications', 'GET', '/provider-applications', 'owner',
      '200، و total = 3 بالترتيب: Ahmed ثم Mona ثم Youssef (الأقدم الأول). Nour مش موجودة لأنها draft. وكل طلب فيه providerId.fullName و providerId.userId.email', {
        script: [
          'const list = pm.response.json().data?.applications || [];',
          'if (list[0]) pm.collectionVariables.set("appId", list[0]._id);',
        ],
        note: 'قبل الطلب ده لازم تكون شغّلت npm run seed:providers في الترمينال بتاعك. الطلب ده بيحفظ أول id في appId.',
      }),
    req('P3 [Owner] Only submitted', 'GET', '/provider-applications?status=submitted', 'owner', '200، و total = 3'),
    req('P4 [Owner] Only under_review', 'GET', '/provider-applications?status=under_review', 'owner',
      '200، و total = 0 (لسه محدش بدأ يراجع)'),
    req('P5 [Owner] status=draft', 'GET', '/provider-applications?status=draft', 'owner',
      '400: status must be all or one of: submitted, under_review, ...'),
    req('P6 [Owner] status=abc', 'GET', '/provider-applications?status=abc', 'owner', '400'),
    req('P7 [Owner] Page 2, 2 per page', 'GET', '/provider-applications?limit=2&page=2', 'owner',
      '200، و results = 1 و total = 3 (Youssef بس)'),
    req('P8 [Owner] GET one application', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200، وفيه: application (والـ providerId جواه البروفايل والإيميل والتليفون)، و profession و requiredDocuments و verification و blockers، و documents فيها 6 مستندات pending، و interviews = []، و practicalExams = []'),
    req('P9 [Owner] GET invalid id', 'GET', '/provider-applications/abc', 'owner', '400: Invalid _id: abc.'),
    req('P10 [Owner] GET id that does not exist', 'GET', '/provider-applications/000000000000000000000000', 'owner',
      '404: No application found with that ID'),
    req('P11 [Owner] GET the draft', 'GET', '/provider-applications/{{draftAppId}}', 'owner',
      '404، لأن الـ draft مستخبي عن الأدمن', {
        note: 'الـ seed بيطبع id كل طلب. خد id السطر اللي مكتوب فيه draft، وحطه في المتغير draftAppId في تاب Variables.',
      }),
    req('P12 [No token] GET applications', 'GET', '/provider-applications', 'none', '401'),
    req('P13 [Sara] Login', 'POST', '/auth/login', 'none', '200', {
      body: SARA_LOGIN, script: saveToken('saraToken'),
    }),
    req('P14 [Sara] GET applications (no providers permission)', 'GET', '/provider-applications', 'sara',
      '403: You do not have permission to perform this action'),
    req('P15 [Owner] Give Sara providers', 'PATCH', '/staff/{{saraId}}/permissions', 'owner', '200', {
      body: { permissions: ['services', 'reports', 'balance', 'providers'], ...OWNER_PW },
    }),
    req('P16 [Sara] GET applications (same token)', 'GET', '/provider-applications', 'sara',
      '200، و total = 3، بنفس التوكن، لأن الصلاحيات بتتقري من الداتابيز في كل طلب'),
  ]),

  folder('Step 6 - Review applications', [
    req('R1 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده: شغّل npm run seed:professions (مرة واحدة) وبعدين npm run seed:providers -- --reset، عشان الـ 3 طلبات يرجعوا submitted من الأول.',
    }),
    req('R2 [Owner] GET applications (saves the 3 ids)', 'GET', '/provider-applications', 'owner',
      '200، و total = 3، وكلهم submitted. بيحفظ appId (Ahmed، علاج طبيعي) و appId2 (Mona، تمريض) و appId3 (Youssef، ناقصه مستند)', {
        script: saveAppIds(),
      }),
    req('R3 [Owner] GET application 1 (saves its documents)', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200، و 6 مستندات pending (المطلوبة لأخصائي العلاج الطبيعي). بيحفظ docId1 و docId2 و docId3', { script: saveDocIds() }),
    req('R4 [Owner] Approve app 1 (still submitted)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: Cannot approve an application that is submitted. It must be interview_required.'),
    req('R5 [Owner] Approve doc 1 (app still submitted)', 'PATCH',
      '/provider-applications/{{appId}}/documents/{{docId1}}/approve', 'owner',
      '400: Documents can only be reviewed while the application is under_review or interview_required (it is submitted)'),
    req('R6 [Owner] Start review app 1', 'PATCH', '/provider-applications/{{appId}}/start-review', 'owner',
      '200، و status = under_review، و reviewedBy = الأونر، و reviewedAt = دلوقتي'),
    req('R7 [Owner] Start review app 1 again', 'PATCH', '/provider-applications/{{appId}}/start-review', 'owner',
      '400: Cannot start reviewing an application that is under_review. It must be submitted.'),
    req('R8 [Owner] Approve app 1 (still under review)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: Schedule and pass the interview first'),
    req('R9 [Owner] Approve doc 1', 'PATCH', '/provider-applications/{{appId}}/documents/{{docId1}}/approve', 'owner',
      '200، و status = approved، و reviewedBy = الأونر'),
    req('R10 [Owner] Approve doc 2', 'PATCH', '/provider-applications/{{appId}}/documents/{{docId2}}/approve', 'owner', '200'),
    req('R11 [Owner] Reject doc 3 without a reason', 'PATCH',
      '/provider-applications/{{appId}}/documents/{{docId3}}/reject', 'owner',
      '400: rejectionReason is required (5 to 500 characters)', { body: {} }),
    req('R12 [Owner] Reject doc 3', 'PATCH', '/provider-applications/{{appId}}/documents/{{docId3}}/reject', 'owner',
      '200، و status = rejected، و rejectionReason مكتوب. وفي Compass: notifications فيها صف document_rejected', {
        body: { rejectionReason: 'The scan is not clear. Please upload it again.' },
      }),
    req('R13 [Owner] Require interview for app 1 (documents not complete)', 'PATCH',
      '/provider-applications/{{appId}}/require-interview', 'owner',
      '400: Documents must be complete before an interview، و code = DOCUMENTS_NOT_APPROVED، و details فيها document_missing و document_pending'),
    req('R14 [Owner] Approve doc 3 (changed my mind)', 'PATCH',
      '/provider-applications/{{appId}}/documents/{{docId3}}/approve', 'owner',
      '200، و status = approved، ومفيش rejectionReason'),
    req('R15 [Owner] Approve doc 3 again', 'PATCH', '/provider-applications/{{appId}}/documents/{{docId3}}/approve', 'owner',
      '400: This document is already approved'),
    req('R16 [Owner] Start review app 2', 'PATCH', '/provider-applications/{{appId2}}/start-review', 'owner', '200'),
    req('R17 [Owner] Doc of app 1 through app 2', 'PATCH',
      '/provider-applications/{{appId2}}/documents/{{docId1}}/approve', 'owner',
      '404: No document found with that ID in this application'),
    req('R18 [Owner] Doc with a bad id', 'PATCH', '/provider-applications/{{appId2}}/documents/abc/approve', 'owner',
      '400: Invalid _id: abc.'),
    req('R19 [Owner] Approve all documents of app 1 (script)', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200. الـ script بيوافق على كل مستند لسه مش approved (شوف Postman Console)', { script: approveAllDocuments('appId') }),
    req('R20 [Owner] Require interview for app 1', 'PATCH', '/provider-applications/{{appId}}/require-interview', 'owner',
      '200، و status = interview_required'),
    req('R21 [Owner] Approve app 1 (no interview passed)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: This application cannot be approved yet، و code = NOT_READY_TO_APPROVE، و details فيها interview_not_passed'),
    req('R22 [Owner] Reject app 1', 'PATCH', '/provider-applications/{{appId}}/reject', 'owner',
      '200، و status = rejected. وفي Compass: notifications فيها صف application_decision', {
        body: { rejectionReason: 'The license could not be confirmed with the syndicate.' },
      }),
    req('R23 [Owner] Reject app 1 again', 'PATCH', '/provider-applications/{{appId}}/reject', 'owner',
      '400: Cannot reject an application that is rejected. It must be under_review or interview_required.', {
        body: { rejectionReason: 'Trying to reject it twice' },
      }),
    req('R24 [Owner] Reject doc 1 of app 1 (app already decided)', 'PATCH',
      '/provider-applications/{{appId}}/documents/{{docId1}}/reject', 'owner',
      '400: Documents can only be reviewed while ... (it is rejected)', {
        body: { rejectionReason: 'Trying to change it after the decision' },
      }),
    req('R25 [Owner] Approve all documents of app 2 (script)', 'GET', '/provider-applications/{{appId2}}', 'owner',
      '200. الـ script بيوافق على كل مستندات Mona', { script: approveAllDocuments('appId2') }),
    req('R26 [Owner] Require interview for app 2', 'PATCH', '/provider-applications/{{appId2}}/require-interview', 'owner',
      '200، و status = interview_required'),
    req('R27 [Owner] Require interview for app 2 again', 'PATCH', '/provider-applications/{{appId2}}/require-interview', 'owner',
      '400: Cannot require an interview for an application that is interview_required. It must be under_review.'),
    req('R28 [Owner] Approve app 2 (no interview passed yet)', 'PATCH', '/provider-applications/{{appId2}}/approve', 'owner',
      '400: This application cannot be approved yet'),
    req('R29 [Owner] Reject app 2 with a short reason', 'PATCH', '/provider-applications/{{appId2}}/reject', 'owner',
      '400: rejectionReason is required (5 to 500 characters)', { body: { rejectionReason: 'no' } }),
    req('R30 [Owner] Reject app 2', 'PATCH', '/provider-applications/{{appId2}}/reject', 'owner',
      '200، و status = rejected، و rejectionReason مكتوب', {
        body: { rejectionReason: 'The license number does not match the uploaded license.' },
      }),
    req('R31 [Sara] Login', 'POST', '/auth/login', 'none', '200', { body: SARA_LOGIN, script: saveToken('saraToken') }),
    req('R32 [Sara] Start review app 3', 'PATCH', '/provider-applications/{{appId3}}/start-review', 'sara',
      '200، و reviewedBy = Sara (لازم تكون عملت P15 اللي بيدّيها صلاحية providers)'),
    req('R33 [Owner] GET applications', 'GET', '/provider-applications', 'owner',
      '200: Ahmed rejected، و Mona rejected، و Youssef under_review و reviewedBy = Sara. وكل طلب فيه verification و readyToApprove'),
    req('R34 [Owner] GET audit logs', 'GET', '/audit-logs', 'owner',
      'الأحدث الأول: application.review_started من Sara، وبعده application.rejected وفيه meta.reason، وبعده document.approved ... كل سطر فيه targetModel، و target فيه ملخص (status، وللمستند documentType و fileName)'),
    req('R35 [Owner] Audit logs - document.rejected', 'GET', '/audit-logs?action=document.rejected', 'owner',
      'سطر واحد: meta فيها status = rejected و previousStatus = pending و documentType و reason. والـ target بيبيّن حالة المستند دلوقتي (approved)'),
    req('R36 [Owner] Audit logs - staff.created (old entries)', 'GET', '/audit-logs?action=staff.created', 'owner',
      'السطور القديمة لسه target فيها name و email و role زي الأول'),
  ]),

  folder('Step 7 - Interviews and practical exams', [
    req('T1 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده: شغّل npm run seed:providers -- --reset في الترمينال، عشان الطلبات ترجع submitted.',
    }),
    req('T2 [Owner] GET applications (saves the ids)', 'GET', '/provider-applications', 'owner', '200، و 3 طلبات submitted', {
      script: [
        'const list = pm.response.json().data?.applications || [];',
        '["appId", "appId2", "appId3"].forEach((key, i) => { if (list[i]) pm.collectionVariables.set(key, list[i]._id); });',
      ],
    }),
    req('T3 [Owner] GET application 1 (saves its documents)', 'GET', '/provider-applications/{{appId}}', 'owner', '200', {
      script: saveDocIds(),
    }),
    req('T4 [Owner] Start review app 1', 'PATCH', '/provider-applications/{{appId}}/start-review', 'owner', '200'),
    req('T5 [Owner] Approve all documents of app 1 (script)', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200. الـ script بيوافق على كل المستندات (المقابلة محتاجة المستندات كاملة)', { script: approveAllDocuments('appId') }),
    req('T6 [Owner] Require interview for app 1', 'PATCH', '/provider-applications/{{appId}}/require-interview', 'owner',
      '200، و status = interview_required'),
    req('T9 [Owner] Schedule an interview on app 2 (still submitted)', 'POST', '/provider-applications/{{appId2}}/interviews', 'owner',
      '400: Interviews and practical exams can only be changed while the application is interview_required (it is submitted)', {
        pre: DATES, body: { interviewType: 'online', scheduledAt: '{{futureDate}}', meetingUrl: 'https://meet.example.com/abc' },
      }),
    req('T10 [Owner] Online interview without meetingUrl', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '400: An online interview needs a meetingUrl that starts with https://', {
        pre: DATES, body: { interviewType: 'online', scheduledAt: '{{futureDate}}' },
      }),
    req('T11 [Owner] Online interview with an http:// link', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '400: ... starts with https://', {
        pre: DATES, body: { interviewType: 'online', scheduledAt: '{{futureDate}}', meetingUrl: 'http://meet.example.com/abc' },
      }),
    req('T12 [Owner] Interview in the past', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '400: scheduledAt must be in the future', {
        pre: DATES, body: { interviewType: 'online', scheduledAt: '{{pastDate}}', meetingUrl: 'https://meet.example.com/abc' },
      }),
    req('T13 [Owner] Schedule an online interview (in 1 minute)', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '201، و status = scheduled و result = pending. بيحفظ interviewId', {
        pre: DATES,
        body: {
          interviewType: 'online', scheduledAt: '{{soonDate}}', meetingUrl: 'https://meet.example.com/abc',
          description: 'Short talk about your experience',
        },
        script: saveVar('interviewId', 'data.interview._id', 201),
      }),
    req('T14 [Owner] Complete the interview too early', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '400: This interview cannot be completed before its scheduled time (ابعته على طول بعد T13)', {
        body: { status: 'completed' },
      }),
    req('T15 [Owner] Offline exam without location', 'POST', '/provider-applications/{{appId}}/exams', 'owner',
      '400: An offline practical exam needs a location (3 to 300 characters)', {
        pre: DATES, body: { examType: 'offline', scheduledAt: '{{futureDate}}' },
      }),
    req('T16 [Owner] Schedule an offline exam (in 2 days)', 'POST', '/provider-applications/{{appId}}/exams', 'owner',
      '201. بيحفظ examId', {
        pre: DATES,
        body: { examType: 'offline', scheduledAt: '{{futureDate}}', location: 'Tabibi Go office, Cairo' },
        script: saveVar('examId', 'data.practicalExam._id', 201),
      }),
    req('T17 [Owner] Approve app 1 (interview and exam still open)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: This application cannot be approved yet، و details فيها interview_not_passed و assessment_open'),
    req('T18 [Owner] Result on a scheduled interview', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '400: A result can only be recorded for a completed interview', { body: { result: 'passed' } }),
    req('T19 [Owner] status = rescheduled by PATCH', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '400: status can only be changed to completed or cancelled (use /reschedule for a new time)', { body: { status: 'rescheduled' } }),
    req('T20 [Owner] Exam id under /interviews', 'PATCH', '/provider-applications/{{appId}}/interviews/{{examId}}', 'owner',
      '404: No interview found with that ID in this application', { body: { notes: 'test' } }),
    req('T21 [Owner] Reschedule the exam (3 days)', 'POST', '/provider-applications/{{appId}}/exams/{{examId}}/reschedule', 'owner',
      '201: practicalExam جديد بالميعاد الجديد ونفس الـ location، و previous.status = rescheduled. بيحفظ exam2Id', {
        pre: DATES, body: { scheduledAt: '{{futureDate2}}' },
        script: saveVar('exam2Id', 'data.practicalExam._id', 201),
      }),
    req('T22 [Owner] Reschedule the old exam again', 'POST', '/provider-applications/{{appId}}/exams/{{examId}}/reschedule', 'owner',
      '400: Only a scheduled practical exam can be rescheduled (this one is rescheduled)', {
        pre: DATES, body: { scheduledAt: '{{futureDate2}}' },
      }),
    req('T23 [Owner] Complete the interview', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '200، و status = completed', {
        body: { status: 'completed' },
        note: 'لازم يكون عدّى دقيقة على T13. لو رجّع 400 cannot be completed before its scheduled time، استنى شوية وابعته تاني.',
      }),
    req('T24 [Owner] Record the result', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '200، و result = passed و notes مكتوبة', { body: { result: 'passed', notes: 'Clear answers, good experience' } }),
    req('T25 [Owner] Change the result', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '400: The result was already recorded (passed)', { body: { result: 'failed' } }),
    req('T26 [Owner] Approve app 1 (new exam still scheduled)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: This application cannot be approved yet، و details فيها assessment_open'),
    req('T27 [Owner] Cancel the new exam', 'PATCH', '/provider-applications/{{appId}}/exams/{{exam2Id}}', 'owner',
      '200، و status = cancelled', { body: { status: 'cancelled' } }),
    req('T28 [Owner] Complete the cancelled exam', 'PATCH', '/provider-applications/{{appId}}/exams/{{exam2Id}}', 'owner',
      '400: This practical exam is already cancelled', { body: { status: 'completed' } }),
    req('T29 [Owner] Approve app 1', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '200، و status = approved (المستندات approved، والمقابلة passed، ومفيش حاجة مفتوحة)'),
    req('T30 [Owner] Schedule after approval', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '400: ... interview_required (it is approved)', {
        pre: DATES, body: { interviewType: 'online', scheduledAt: '{{futureDate}}', meetingUrl: 'https://meet.example.com/abc' },
      }),
    req('T31 [Owner] GET application 1', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200: interviews فيها مقابلة واحدة completed و passed، و practicalExams فيها اتنين: واحد cancelled وواحد rescheduled'),
    req('T32 [Owner] Audit logs - interview.updated', 'GET', '/audit-logs?action=interview.updated', 'owner',
      'سطرين: completed، وبعدين result من pending لـ passed، و targetModel = Interview'),
    req('T33 [Owner] Audit logs - exam.rescheduled', 'GET', '/audit-logs?action=exam.rescheduled', 'owner',
      'سطر فيه scheduledAt (الجديد) و previousScheduledAt (القديم)'),
  ], 'التواريخ (soonDate و futureDate و futureDate2 و pastDate) بتتحسب لوحدها قبل الطلبات اللي محتاجاها.'),

  folder('Step 8A - Two-factor (Omar, optional for admins)', [
    req('A1 [Omar] Login', 'POST', '/auth/login', 'none', '200 ومعاه token عادي (الـ 2FA لسه مقفولة)', {
      body: OMAR_LOGIN_NOW, script: saveToken('omarToken'),
    }),
    req('A2 [Omar] GET me', 'GET', '/auth/me', 'omar', '200، و "mfaEnabled": false'),
    req('A3 [Omar] Setup without currentPassword', 'POST', '/auth/mfa/setup', 'omar', '400: Please provide your currentPassword', {
      body: {},
    }),
    req('A4 [Omar] Setup', 'POST', '/auth/mfa/setup', 'omar',
      '200: data.secret (32 حرف) و data.otpauthUrl اللي بيبدأ بـ otpauth://totp/. الـ secret بيتحفظ في mfaSecret لوحده', {
        body: OMAR_PW_NOW,
        script: [
          'if (pm.response.code === 200) pm.collectionVariables.set("omarMfaSecret", pm.response.json().data.secret);',
          'pm.collectionVariables.set("omarMfaLastStep", "0");',
        ],
        note: 'لو عايز تجرّب بالموبايل: في Google Authenticator دوس + ثم Enter a setup key، واكتب الـ secret. بس الطلبات الجاية بتحسب الكود لوحدها، فالموبايل مش لازم.',
      }),
    req('A5 [Omar] Enable with a wrong code', 'POST', '/auth/mfa/enable', 'omar', '403: Invalid code', {
      body: { code: '000000' },
    }),
    req('A6 [Omar] Enable', 'POST', '/auth/mfa/enable', 'omar',
      '200: token جديد، و data.recoveryCodes فيها 10 أكواد (بتظهر مرة واحدة بس)، و data.staff.mfaEnabled = true', {
        pre: totpPre('omar'),
        body: { code: '{{totpCode}}' },
        script: [...saveToken('omarToken'), ...totpUsed('omar'), ...saveRecoveryCodes()],
        note: 'بعدها في Compass افتح mfacredentials: الـ secret شكله v1.xxx.yyy.zzz (متشفّر)، و recoveryCodeHashes كلها hashes طولها 64. ومفيش أي كود صريح.',
      }),
    req('A7 [Omar] GET me', 'GET', '/auth/me', 'omar', '200، و "mfaEnabled": true'),
    req('A8 [Omar] Setup again', 'POST', '/auth/mfa/setup', 'omar', '400: Two-factor authentication is already on', {
      body: OMAR_PW_NOW,
    }),
    req('A9 [Omar] Login (password step)', 'POST', '/auth/login', 'none',
      '200: mfaRequired: true و mfaToken. مفيش token ومفيش Set-Cookie، يعني لسه مفيش session', {
        body: OMAR_LOGIN_NOW, script: saveMfaToken(),
      }),
    req('A10 [Omar] GET me with the mfaToken', 'GET', '/auth/me', 'mfa',
      '401: Invalid token. Please log in again. (الـ mfaToken مش access token)'),
    req('A11 [Omar] Verify without a code', 'POST', '/auth/mfa/verify', 'none',
      '400: Send code or recoveryCode (one of them, not both)', { body: { mfaToken: '{{mfaToken}}' } }),
    req('A12 [Omar] Verify with a wrong code', 'POST', '/auth/mfa/verify', 'none', '401: Invalid code', {
      body: { mfaToken: '{{mfaToken}}', code: '000000' },
    }),
    req('A13 [Omar] Verify', 'POST', '/auth/mfa/verify', 'none', '200 ومعاه token و refresh cookie (دلوقتي بس اتعملت session)', {
      pre: totpPre('omar'),
      body: { mfaToken: '{{mfaToken}}', code: '{{totpCode}}' },
      script: [...saveToken('omarToken'), ...totpUsed('omar'), 'if (pm.response.code === 200) pm.collectionVariables.set("lastTotpCode", pm.collectionVariables.get("totpCode"));'],
    }),
    req('A14 [Omar] Login', 'POST', '/auth/login', 'none', '200 و mfaToken جديد', { body: OMAR_LOGIN_NOW, script: saveMfaToken() }),
    req('A15 [Omar] Verify with the same code again', 'POST', '/auth/mfa/verify', 'none',
      '401: This code was already used. Wait for the next one.', {
        body: { mfaToken: '{{mfaToken}}', code: '{{lastTotpCode}}' },
        note: 'ابعته على طول بعد A14: لازم يكون نفس الكود بتاع A13 لسه في وقته.',
      }),
    req('A16 [Omar] Verify with code AND recoveryCode', 'POST', '/auth/mfa/verify', 'none',
      '400: Send code or recoveryCode (one of them, not both)', {
        body: { mfaToken: '{{mfaToken}}', code: '123456', recoveryCode: '{{recoveryCode1}}' },
      }),
    req('A17 [Omar] Verify with recovery code 1 (lost phone)', 'POST', '/auth/mfa/verify', 'none',
      '200 ومعاه token. الـ recovery code ده اتحرق خلاص', {
        body: { mfaToken: '{{mfaToken}}', recoveryCode: '{{recoveryCode1}}' },
        script: saveToken('omarToken'),
      }),
    req('A18 [Omar] Login', 'POST', '/auth/login', 'none', '200 و mfaToken جديد', { body: OMAR_LOGIN_NOW, script: saveMfaToken() }),
    req('A19 [Omar] Verify with recovery code 1 again', 'POST', '/auth/mfa/verify', 'none', '401: Invalid recovery code', {
      body: { mfaToken: '{{mfaToken}}', recoveryCode: '{{recoveryCode1}}' },
    }),
    req('A20 [Omar] Verify with a made-up mfaToken', 'POST', '/auth/mfa/verify', 'none',
      '401: Your sign-in step expired or is invalid. Please log in again.', {
        body: { mfaToken: 'abc', code: '123456' },
      }),
    req('A21 [Omar] New recovery codes', 'POST', '/auth/mfa/recovery-codes', 'omar',
      '200: data.recoveryCodes فيها 10 أكواد جديدة، والقديمة كلها بطلت', {
        pre: [...totpPre('omar'), 'pm.collectionVariables.set("oldRecoveryCode2", pm.collectionVariables.get("recoveryCode2"));'],
        body: { ...OMAR_PW_NOW, code: '{{totpCode}}' },
        script: [...totpUsed('omar'), ...saveRecoveryCodes()],
      }),
    req('A22 [Omar] Verify with an OLD recovery code', 'POST', '/auth/mfa/verify', 'none', '401: Invalid recovery code', {
      body: { mfaToken: '{{mfaToken}}', recoveryCode: '{{oldRecoveryCode2}}' },
    }),
    req('A23 [Omar] Wrong codes until locked - SEND UNTIL 429', 'POST', '/auth/mfa/verify', 'none',
      '429: Too many wrong codes. Two-factor sign-in is locked for 15 minutes.', {
        body: { mfaToken: '{{mfaToken}}', code: '000000' },
        note: 'ابعته كذا مرة: هيرجّع 401 Invalid code كام مرة، وبعد 5 أكواد غلط ورا بعض (A22 محسوب منهم) هيرجّع 429.',
      }),
    req('A24 [Omar] Right code while locked', 'POST', '/auth/mfa/verify', 'none',
      '429: Too many wrong codes. Try again in 15 minute(s).', {
        pre: totpPre('omar'),
        body: { mfaToken: '{{mfaToken}}', code: '{{totpCode}}' },
      }),
    req('A25 [Omar] Login (after unlocking)', 'POST', '/auth/login', 'none', '200 و mfaToken جديد', {
      body: OMAR_LOGIN_NOW,
      script: saveMfaToken(),
      note: 'قبل الطلب ده: في Compass افتح mfacredentials، وفي مستند Omar امسح الحقل lockedUntil. أو استنى 15 دقيقة.',
    }),
    req('A26 [Omar] Verify', 'POST', '/auth/mfa/verify', 'none', '200 ومعاه token', {
      pre: totpPre('omar'),
      body: { mfaToken: '{{mfaToken}}', code: '{{totpCode}}' },
      script: [...saveToken('omarToken'), ...totpUsed('omar')],
    }),
    req('A27 [Omar] Turn off without a code', 'POST', '/auth/mfa/disable', 'omar',
      '400: Send code or recoveryCode (one of them, not both)', { body: OMAR_PW_NOW }),
    req('A28 [Omar] Turn off with a wrong code', 'POST', '/auth/mfa/disable', 'omar', '403: Invalid code', {
      body: { ...OMAR_PW_NOW, code: '000000' },
    }),
    req('A29 [Omar] Turn off', 'POST', '/auth/mfa/disable', 'omar',
      '200 ومعاه token جديد، و data.staff.mfaEnabled = false (وكل الأجهزة التانية اتقفلت)', {
        pre: totpPre('omar'),
        body: { ...OMAR_PW_NOW, code: '{{totpCode}}' },
        script: [...saveToken('omarToken'), ...totpUsed('omar')],
      }),
    req('A30 [Omar] GET me', 'GET', '/auth/me', 'omar', '200، و "mfaEnabled": false'),
    req('A31 [Omar] Login', 'POST', '/auth/login', 'none', '200 ومعاه token على طول (من غير mfaRequired)', {
      body: OMAR_LOGIN_NOW, script: saveToken('omarToken'),
    }),
    req('A32 [Owner] Login', 'POST', '/auth/login', 'none', '200', { body: OWNER_LOGIN, script: saveToken('ownerToken') }),
    req('A33 [Owner] Audit logs - mfa.enabled', 'GET', '/audit-logs?action=mfa.enabled', 'owner', '200، وفيه سطر actor فيه Omar'),
    req('A34 [Owner] Audit logs - mfa.failed', 'GET', '/audit-logs?action=mfa.failed', 'owner',
      '200، وكل سطر فيه meta.method (totp أو recovery) و target = Omar'),
    req('A35 [Owner] Audit logs - mfa.recovery_used', 'GET', '/audit-logs?action=mfa.recovery_used', 'owner',
      '200، وفيه سطر meta.recoveryCodesLeft = 9'),
    req('A36 [Owner] Audit logs - login.mfa_challenge', 'GET', '/audit-logs?action=login.mfa_challenge', 'owner',
      '200: سطر لكل مرة الباسورد كان صح وبعدها الكود اتطلب'),
  ], [
    'التجارب دي على Omar (admin): الـ 2FA للأدمن اختيارية، وبتتقفل تاني في A29. الأونر والسوبر أدمن مجبرين عليها (شوف Step 8B).',
    'الكود بيتحسب لوحده من omarMfaSecret قبل الطلب. لو طلب فيه كود رجّع "already used" أو "Invalid code" وهو المفروض صح، استنى 30 ثانية وابعته تاني.',
  ].join('\n')),

  folder('Step 8B - Two-factor required (owner, super-admin)', [
    req('B1 [Owner] Login', 'POST', '/auth/login', 'none', '200. الـ script بيعمل خطوة الـ 2FA لوحده (شوف Postman Console)', {
      body: OWNER_LOGIN, script: saveToken('ownerToken'),
    }),
    req('B2 [Owner] GET me', 'GET', '/auth/me', 'owner', '200، و "mfaEnabled": true'),
    req('B3 [Owner] Turn off 2FA', 'POST', '/auth/mfa/disable', 'owner',
      '403: Two-factor authentication is required for your role and cannot be turned off', {
        pre: totpPre('owner'), body: { ...OWNER_PW, code: '{{totpCode}}' },
      }),
    req('B4 [Owner] Create Hana (super-admin)', 'POST', '/staff', 'owner', '201. بيحفظ hanaId', {
      pre: ['pm.collectionVariables.set("hanaEmail", "hana" + Date.now() + "@test.com");'],
      body: {
        name: 'Hana', email: '{{hanaEmail}}', password: 'Hana-Pass-123456', passwordConfirm: 'Hana-Pass-123456',
        role: 'super-admin', permissions: [], ...OWNER_PW,
      },
      script: saveId('hanaId', 201),
      note: 'كل مرة الإيميل بيتعمل جديد (hana + رقم @test.com)، فتقدر تعيد الفولدر ده من غير ما تمسح حاجة.',
    }),
    req('B5 [Hana] Login', 'POST', '/auth/login', 'none',
      '200: mfaSetupRequired: true و mfaToken. مفيش token ولا Set-Cookie: مفيش session قبل الـ 2FA', {
        body: HANA_LOGIN, script: saveMfaToken(),
      }),
    req('B6 [Hana] GET me with the mfaToken', 'GET', '/auth/me', 'mfa', '401: Invalid token. Please log in again.'),
    req('B7 [Hana] Verify with the setup token', 'POST', '/auth/mfa/verify', 'none',
      '401: Your sign-in step expired or is invalid. Please log in again. (التوكن ده للتفعيل بس، مش للـ verify)', {
        body: { mfaToken: '{{mfaToken}}', code: '123456' },
      }),
    req('B8 [Hana] Enroll start', 'POST', '/auth/mfa/enroll/start', 'none',
      '200: data.secret و data.otpauthUrl. الـ secret بيتحفظ في hanaMfaSecret', {
        body: { mfaToken: '{{mfaToken}}' },
        script: [
          'if (pm.response.code === 200) pm.collectionVariables.set("hanaMfaSecret", pm.response.json().data.secret);',
          'pm.collectionVariables.set("hanaMfaLastStep", "0");',
        ],
      }),
    req('B9 [Hana] Enroll confirm with a wrong code', 'POST', '/auth/mfa/enroll/confirm', 'none', '401: Invalid code', {
      body: { mfaToken: '{{mfaToken}}', code: '000000' },
    }),
    req('B10 [Hana] Enroll confirm', 'POST', '/auth/mfa/enroll/confirm', 'none',
      '200: token و refresh cookie و data.recoveryCodes (10 أكواد مرة واحدة)، و data.staff.mfaEnabled = true. دي أول session لـ Hana', {
        pre: totpPre('hana'),
        body: { mfaToken: '{{mfaToken}}', code: '{{totpCode}}' },
        script: [...saveToken('hanaToken'), ...totpUsed('hana')],
      }),
    req('B11 [Hana] GET me', 'GET', '/auth/me', 'hana', '200، و "mfaEnabled": true'),
    req('B12 [Hana] Enroll start again', 'POST', '/auth/mfa/enroll/start', 'none', '400: Two-factor authentication is already on', {
      body: { mfaToken: '{{mfaToken}}' },
    }),
    req('B13 [Hana] Login', 'POST', '/auth/login', 'none', '200: mfaRequired: true (دلوقتي login عادي بالكود)', {
      body: HANA_LOGIN, script: saveMfaToken(),
    }),
    req('B14 [Hana] Verify', 'POST', '/auth/mfa/verify', 'none', '200 ومعاه token', {
      pre: totpPre('hana'),
      body: { mfaToken: '{{mfaToken}}', code: '{{totpCode}}' },
      script: [...saveToken('hanaToken'), ...totpUsed('hana')],
    }),
    req('B15 [Hana] Turn off 2FA', 'POST', '/auth/mfa/disable', 'hana',
      '403: Two-factor authentication is required for your role and cannot be turned off', {
        pre: totpPre('hana'), body: { currentPassword: 'Hana-Pass-123456', code: '{{totpCode}}' },
      }),
    req('B16 [Owner] Reset Hana\'s 2FA (lost phone)', 'PATCH', '/staff/{{hanaId}}/mfa/reset', 'owner',
      '200، و data.staff.mfaEnabled = false. وكل الـ sessions بتاعة Hana اتقفلت', { body: OWNER_PW }),
    req('B17 [Hana] GET me (old token)', 'GET', '/auth/me', 'hana', '401: Your session has ended. Please log in again.'),
    req('B18 [Hana] Login', 'POST', '/auth/login', 'none', '200: mfaSetupRequired: true تاني (لازم تفعّلها من الأول)', {
      body: HANA_LOGIN, script: saveMfaToken(),
    }),
    req('B19 [Owner] Reset Hana again', 'PATCH', '/staff/{{hanaId}}/mfa/reset', 'owner',
      '400: Two-factor authentication is not on for this account', { body: OWNER_PW }),
    req('B20 [Sara] Login', 'POST', '/auth/login', 'none', '200 (الـ script بيعمل خطوة الـ 2FA بتاعة Sara)', {
      body: SARA_LOGIN, script: saveToken('saraToken'),
    }),
    req('B21 [Sara] Reset Hana\'s 2FA (same role)', 'PATCH', '/staff/{{hanaId}}/mfa/reset', 'sara',
      '403: You can only manage staff with a lower role than yours', { body: SARA_PW }),
    req('B22 [Owner] Reset his own 2FA through /staff', 'PATCH', '/staff/{{ownerId}}/mfa/reset', 'owner',
      '403: You can only manage staff with a lower role than yours (الأونر بيعمل reset لنفسه بالسكريبت بس)', { body: OWNER_PW }),
    req('B23 [Omar] Login', 'POST', '/auth/login', 'none', '200 ومعاه token على طول (admin من غير 2FA)', {
      body: OMAR_LOGIN_NOW, script: saveToken('omarToken'),
    }),
    req('B24 [Owner] Omar role = super-admin', 'PATCH', '/staff/{{omarId}}/role', 'owner', '200', {
      body: { role: 'super-admin', ...OWNER_PW },
    }),
    req('B25 [Omar] GET me', 'GET', '/auth/me', 'omar',
      '401: Two-factor authentication is required for your account. Please log in again to set it up.'),
    req('B26 [Omar] Login', 'POST', '/auth/login', 'none', '200: mfaSetupRequired: true (مفيش session لحد ما يفعّلها)', {
      body: OMAR_LOGIN_NOW, script: saveMfaToken(),
    }),
    req('B27 [Owner] Omar role = admin', 'PATCH', '/staff/{{omarId}}/role', 'owner', '200', {
      body: { role: 'admin', ...OWNER_PW },
    }),
    req('B28 [Omar] Login', 'POST', '/auth/login', 'none', '200 ومعاه token على طول', {
      body: OMAR_LOGIN_NOW, script: saveToken('omarToken'),
    }),
    req('B29 [Owner] Audit logs - mfa.reset', 'GET', '/audit-logs?action=mfa.reset', 'owner',
      '200، وأحدث سطر فيه target = Hana و actor = الأونر'),
    req('B30 [Owner] Audit logs - login.mfa_setup_required', 'GET', '/audit-logs?action=login.mfa_setup_required', 'owner',
      '200، وفيه سطور لـ Hana و Omar'),
  ], [
    'الأونر والسوبر أدمن مفيش session ليهم من غير 2FA: أول login بيطلب التفعيل، ومينفعش يقفلوها.',
    'لو الأونر ضيّع الموبايل والـ recovery codes كمان: في الترمينال بتاعك npm run reset-owner-mfa -- --yes، وأول login بعدها هيفعّلها من الأول.',
  ].join('\n')),

  folder('Step 10 - Professions and required documents', [
    req('D1 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده: npm run seed:professions (مرة واحدة) وبعدين npm run seed:providers -- --reset. الأشخاص: Owner و Omar (admin من غير صلاحيات providers).',
    }),
    req('D2 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('D3 [Owner] GET professions', 'GET', '/professions', 'owner',
      '200: physiotherapist (6 مستندات مطلوبة) و nurse (6). علاج طبيعي محتاج internship ومش محتاج bls، والتمريض العكس'),
    req('D4 [Owner] GET professions with a bad filter', 'GET', '/professions?active=xyz', 'owner',
      '400: active must be true, false or all'),
    req('D5 [Owner] Create a profession', 'POST', '/professions', 'owner', '201. بيحفظ newProfessionId', {
      pre: ['pm.collectionVariables.set("profCode", "nutrition_" + Math.floor(Math.random() * 1e6));'],
      body: { code: '{{profCode}}', nameAr: 'أخصائي تغذية', nameEn: 'Nutritionist', requiredDocumentTypes: ['national_id', 'degree', 'license'] },
      script: saveVar('newProfessionId', 'data.profession._id', 201),
      note: 'الكود بيتعمل جديد كل مرة، فتقدر تعيد الفولدر.',
    }),
    req('D6 [Owner] Create the same code again', 'POST', '/professions', 'owner', '409: A profession with this code already exists', {
      body: { code: '{{profCode}}', nameAr: 'أخصائي تغذية', nameEn: 'Nutritionist', requiredDocumentTypes: ['national_id'] },
    }),
    req('D7 [Owner] Create with a bad code', 'POST', '/professions', 'owner',
      '400: code must be 3 to 30 lowercase letters, digits or underscores', {
        body: { code: 'AB', nameAr: 'اسم', nameEn: 'Name', requiredDocumentTypes: ['national_id'] },
      }),
    req('D8 [Owner] Create with a bad document type', 'POST', '/professions', 'owner',
      '400: requiredDocumentTypes must be 1 to 9 different values of: ...', {
        body: { code: 'bad_doc_type', nameAr: 'اسم', nameEn: 'Name', requiredDocumentTypes: ['national_id', 'passport'] },
      }),
    req('D9 [Owner] Create without national_id', 'POST', '/professions', 'owner',
      '400: requiredDocumentTypes must include national_id', {
        body: { code: 'no_national_id', nameAr: 'اسم', nameEn: 'Name', requiredDocumentTypes: ['degree'] },
      }),
    req('D10 [Omar] Create a profession (admin)', 'POST', '/professions', 'omar',
      '403: You do not have permission to perform this action', {
        body: { code: 'omar_try', nameAr: 'اسم', nameEn: 'Name', requiredDocumentTypes: ['national_id'] },
      }),
    req('D11 [Owner] Update the profession', 'PATCH', '/professions/{{newProfessionId}}', 'owner', '200، و nameEn = Clinical nutritionist', {
      body: { nameEn: 'Clinical nutritionist' },
    }),
    req('D12 [Owner] Try to change the code', 'PATCH', '/professions/{{newProfessionId}}', 'owner', '400: code cannot be changed', {
      body: { code: 'new_code' },
    }),
    req('D13 [Owner] Update with nothing', 'PATCH', '/professions/{{newProfessionId}}', 'owner',
      '400: Send at least one of: nameAr, nameEn, requiredDocumentTypes, isActive', { body: {} }),
    req('D14 [Owner] Deactivate the profession', 'PATCH', '/professions/{{newProfessionId}}', 'owner', '200، و isActive = false', {
      body: { isActive: false },
    }),
    req('D15 [Owner] GET profession with a bad id', 'GET', '/professions/abc', 'owner', '400: Invalid _id: abc.'),
    req('D16 [Owner] GET profession that does not exist', 'GET', '/professions/000000000000000000000000', 'owner',
      '404: No profession found with that ID'),
    req('D17 [Owner] GET applications (saves the 3 ids)', 'GET', '/provider-applications', 'owner',
      '200: كل طلب فيه verification (identity و license و experience و skills) و readyToApprove = false', { script: saveAppIds() }),
    req('D18 [Owner] GET applications with a bad professionId', 'GET', '/provider-applications?professionId=abc', 'owner',
      '400: professionId must be a valid id'),
    req('D19 [Owner] GET application 3 (Youssef, a document is missing)', 'GET', '/provider-applications/{{appId3}}', 'owner',
      '200: profession = physiotherapist، و requiredDocuments فيها syndicate_card بحالة missing، و blockers فيها document_missing:syndicate_card'),
    req('D20 [Owner] Start review app 3', 'PATCH', '/provider-applications/{{appId3}}/start-review', 'owner', '200'),
    req('D21 [Owner] Require interview for app 3 (a document is missing)', 'PATCH', '/provider-applications/{{appId3}}/require-interview', 'owner',
      '400: Documents must be complete before an interview، و code = DOCUMENTS_NOT_APPROVED، و details فيها document_missing:syndicate_card و document_pending'),
    req('D22 [Owner] Start review app 1', 'PATCH', '/provider-applications/{{appId}}/start-review', 'owner', '200'),
    req('D23 [Owner] Approve app 1 (still under review)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: Schedule and pass the interview first'),
    req('D24 [Owner] Approve all documents of app 1 (script)', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200. الـ script بيوافق على الـ 6 مستندات (شوف Postman Console)', { script: approveAllDocuments('appId') }),
    req('D25 [Owner] Require interview for app 1', 'PATCH', '/provider-applications/{{appId}}/require-interview', 'owner',
      '200، و status = interview_required'),
    req('D26 [Owner] Approve app 1 (no interview yet)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: This application cannot be approved yet، و code = NOT_READY_TO_APPROVE، و details = [interview_not_passed]'),
    req('D27 [Owner] Schedule the interview (in 1 minute)', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '201. بيحفظ interviewId. وفي Compass: notifications فيها صف assessment_scheduled', {
        pre: DATES,
        body: { interviewType: 'online', scheduledAt: '{{soonDate}}', meetingUrl: 'https://meet.example.com/tabibi' },
        script: saveVar('interviewId', 'data.interview._id', 201),
      }),
    req('D28 [Owner] Approve app 1 (interview still open)', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '400: This application cannot be approved yet، و details فيها interview_not_passed و assessment_open'),
    req('D29 [Owner] Complete the interview (after the interview time)', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '200، و status = completed', {
        body: { status: 'completed', notes: 'Called the previous clinic: confirmed two years of work.' },
        note: 'لازم يكون عدّى دقيقة على D27. الـ notes دي للموظفين بس: مش بتروح للـ provider ولا لسجل العمليات.',
      }),
    req('D30 [Owner] Record the interview result: passed', 'PATCH', '/provider-applications/{{appId}}/interviews/{{interviewId}}', 'owner',
      '200، و result = passed. وفي Compass: صف assessment_result', { body: { result: 'passed' } }),
    req('D31 [Owner] Approve app 1', 'PATCH', '/provider-applications/{{appId}}/approve', 'owner',
      '200، و status = approved. وفي Compass: صف application_decision، و providerprofiles.isApproved = true'),
    req('D32 [Owner] GET application 1 (approved)', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200: application.providerId.isApproved = true، و verification.identity و license و experience = verified، و blockers = []'),
    req('D33 [Owner] Start review app 2 (nurse)', 'PATCH', '/provider-applications/{{appId2}}/start-review', 'owner', '200'),
    req('D34 [Owner] Approve all documents of app 2 (script)', 'GET', '/provider-applications/{{appId2}}', 'owner',
      '200. الـ script بيوافق على المستندات', { script: approveAllDocuments('appId2') }),
    req('D35 [Owner] Require interview for app 2', 'PATCH', '/provider-applications/{{appId2}}/require-interview', 'owner', '200'),
    req('D36 [Owner] Schedule the interview of app 2 (in 1 minute)', 'POST', '/provider-applications/{{appId2}}/interviews', 'owner', '201', {
      pre: DATES,
      body: { interviewType: 'offline', scheduledAt: '{{soonDate}}', location: 'Tabibi Go office, Cairo' },
      script: saveVar('interviewId2', 'data.interview._id', 201),
    }),
    req('D37 [Owner] Complete the interview of app 2 (after the interview time)', 'PATCH',
      '/provider-applications/{{appId2}}/interviews/{{interviewId2}}', 'owner', '200', {
        body: { status: 'completed' },
        note: 'لازم يكون عدّى دقيقة على D36.',
      }),
    req('D38 [Owner] Record the interview result: failed', 'PATCH', '/provider-applications/{{appId2}}/interviews/{{interviewId2}}', 'owner',
      '200. والطلب نفسه اترفض لوحده (في نفس الـ transaction). وفي Compass: صف assessment_result واحد (interview_failed)', {
        body: { result: 'failed' },
      }),
    req('D39 [Owner] GET application 2 (rejected by the failed interview)', 'GET', '/provider-applications/{{appId2}}', 'owner',
      '200: status = rejected، و rejectionReason = Failed interview'),
    req('D40 [Owner] Audit logs - application.rejected', 'GET', '/audit-logs?action=application.rejected', 'owner',
      '200: أحدث سطر فيه meta.reason = Failed interview'),
    req('D41 [Owner] Audit logs - profession.created', 'GET', '/audit-logs?action=profession.created', 'owner',
      '200: سطر فيه meta.code = كود المهنة الجديدة'),
  ], [
    'المستندات المطلوبة بتختلف حسب المهنة (علاج طبيعي أو تمريض). الطلب مش بيتقبل غير لما كل المستندات المطلوبة تبقى approved، والمقابلة تنجح، ومفيش حاجة مفتوحة.',
    'التأكد من المستندات مع الجهات (وزارة الصحة والنقابة) والاتصال بأماكن الشغل القديمة بيتعمل يدوي. الأدمن بيسجّل القرار في السيستم، ونتيجة المكالمة في notes بتاعة المقابلة.',
    'بعد كل قرار تقدر تشوف صف الإشعار في Compass: collection اسمها notifications (اللي هيظهر مكتوب في كل طلب).',
  ].join('\n')),

  folder('Step 11 - Dashboard', [
    req('G1 [No token] GET dashboard', 'GET', '/dashboard', 'none', '401'),
    req('G2 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'شغّل فولدر Step 10 للآخر الأول (من غير reset بعده)، عشان الأرقام في G3 تطابق اللي عمله.',
    }),
    req('G3 [Owner] GET dashboard', 'GET', '/dashboard', 'owner',
      '200، و sections فيها providers و assessments و staff و operations (والأجزاء اللي بتتضاف من Step 12 وبعده). بعد Step 10: applications = submitted 0 و under_review 1 (Youssef) و interview_required 0 و approved 1 (Ahmed) و rejected 1 (Mona)، و pendingDocuments = 5 (مستندات Youssef)، و oldestWaitingSubmittedAt = null، و assessments.upcoming = [] و overdue = 0. و staff: total و active و byRole زي Compass. و operations.latest = آخر 10 عمليات (الأحدث الأول) من غير meta ولا ip'),
    req('G4 [Owner] Omar permissions = providers only', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['providers'], ...OWNER_PW },
    }),
    req('G5 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('G6 [Omar] GET dashboard (providers permission only)', 'GET', '/dashboard', 'omar',
      '200، و sections فيها providers و assessments و operations بس (مفيش staff). وكل سطر في operations.latest الـ actor بتاعه Omar'),
    req('G7 [Owner] Omar permissions = none', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: [], ...OWNER_PW },
    }),
    req('G8 [Omar] GET dashboard (no permission)', 'GET', '/dashboard', 'omar',
      '200، و sections فيها operations بس، بنفس التوكن (الصلاحيات بتتقري من الداتابيز في كل طلب)'),
    req('G9 [Owner] Omar permissions back = balance, services', 'PATCH', '/staff/{{omarId}}/permissions', 'owner',
      '200 (رجّعنا صلاحيات Omar زي ما كانت)', { body: { permissions: ['balance', 'services'], ...OWNER_PW } }),
    req('G10 [Sara] Login', 'POST', '/auth/login', 'none', '200', { body: SARA_LOGIN, script: saveToken('saraToken') }),
    req('G11 [Sara] GET dashboard (super-admin)', 'GET', '/dashboard', 'sara',
      '200، و sections فيها staff (لأنها super-admin)، و providers و assessments (معاها صلاحية providers من P15)، و operations فيها عمليات Sara بس'),
    req('G12 [Owner] GET dashboard after a new seed', 'GET', '/dashboard', 'owner',
      '200: submitted = 3 والباقي 0، و pendingDocuments = 0 (مستندات الطلبات اللي لسه submitted مش بتتحسب)، و oldestWaitingSubmittedAt = وقت تقديم Ahmed (من 3 أيام)', {
        note: 'قبل الطلب ده: شغّل npm run seed:providers -- --reset في الترمينال بتاعك. من هنا للآخر بنشوف الأرقام وهي بتتغير.',
      }),
    req('G13 [Owner] GET applications (saves the 3 ids)', 'GET', '/provider-applications', 'owner', '200، و 3 طلبات submitted', {
      script: saveAppIds(),
    }),
    req('G14 [Owner] Start review app 1', 'PATCH', '/provider-applications/{{appId}}/start-review', 'owner', '200'),
    req('G15 [Owner] GET dashboard (one under review)', 'GET', '/dashboard', 'owner',
      '200: submitted = 2 و under_review = 1، و pendingDocuments = 6 (مستندات Ahmed)، و oldestWaitingSubmittedAt = وقت تقديم Mona (من يومين)'),
    req('G16 [Owner] Approve all documents of app 1 (script)', 'GET', '/provider-applications/{{appId}}', 'owner',
      '200. الـ script بيوافق على الـ 6 مستندات (شوف Postman Console)', { script: approveAllDocuments('appId') }),
    req('G17 [Owner] Require interview for app 1', 'PATCH', '/provider-applications/{{appId}}/require-interview', 'owner', '200'),
    req('G18 [Owner] Schedule the interview (in 1 minute)', 'POST', '/provider-applications/{{appId}}/interviews', 'owner',
      '201. بيحفظ interviewId', {
        pre: DATES,
        body: { interviewType: 'online', scheduledAt: '{{soonDate}}', meetingUrl: 'https://meet.example.com/tabibi' },
        script: saveVar('interviewId', 'data.interview._id', 201),
      }),
    req('G19 [Owner] Schedule an offline exam (in 3 days)', 'POST', '/provider-applications/{{appId}}/exams', 'owner',
      '201. بيحفظ examId', {
        body: { examType: 'offline', scheduledAt: '{{futureDate2}}', location: 'Tabibi Go office, Cairo' },
        script: saveVar('examId', 'data.practicalExam._id', 201),
      }),
    req('G20 [Owner] GET dashboard (two upcoming)', 'GET', '/dashboard', 'owner',
      '200: interview_required = 1 و pendingDocuments = 0، و assessments.upcoming فيها 2 بالترتيب: المقابلة (kind interview و type online) وبعدها الامتحان (kind exam و type offline)، والاتنين providerName = Dr. Ahmed Samir، و overdue = 0'),
    req('G21 [Owner] GET dashboard (after the interview time)', 'GET', '/dashboard', 'owner',
      '200: upcoming فيها الامتحان بس، و overdue = 1 (المقابلة وقتها عدّى ولسه scheduled)', {
        note: 'لازم يكون عدّى دقيقة على G18.',
      }),
  ], [
    'الصفحة الرئيسية للأدمن في طلب واحد. كل جزء (section) بيظهر بس للي مسموحله يشوفه: providers و assessments بصلاحية providers، و staff للأونر والسوبر أدمن، و operations لكل الناس.',
    'الأونر بيشوف آخر 10 عمليات لكل الناس، وأي حد تاني بيشوف عملياته هو بس.',
    'الجزء الأول (G1 لـ G11) بعد فولدر Step 10 على طول. الجزء التاني (من G12) محتاج npm run seed:providers -- --reset الأول.',
  ].join('\n')),

  folder('Step 12 - Patients', [
    req('M1 [No token] GET patient verifications', 'GET', '/patient-verifications', 'none', '401'),
    req('M2 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده: شغّل npm run seed:patients -- --reset في الترمينال بتاعك (6 مرضى وهميين).',
    }),
    req('M3 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('M4 [Omar] GET patient verifications (no patients permission)', 'GET', '/patient-verifications', 'omar',
      '403: You do not have permission to perform this action'),
    req('M5 [Owner] GET the queue (pending, oldest first)', 'GET', '/patient-verifications', 'owner',
      '200، و total = 4 بالترتيب: Salma ثم Karim ثم Hoda ثم Omar Nabil (الأقدم الأول). كل واحد فيه patient (fullName و gender و age و governorate) و totalSubmissions (Omar Nabil = 2)، ومفيش أي رابط صورة. بيحفظ pvId1 و pvId2 و pvId4', {
        script: [
          'const list = pm.response.json().data?.verifications || [];',
          '["pvId1", "pvId2", "pvId3", "pvId4"].forEach((key, i) => { if (list[i]) pm.collectionVariables.set(key, list[i].id); });',
        ],
      }),
    req('M6 [Owner] GET the queue with a bad status', 'GET', '/patient-verifications?status=xyz', 'owner',
      '400: status must be pending, verified, rejected or all'),
    req('M7 [Owner] GET every submission', 'GET', '/patient-verifications?status=all', 'owner', '200، و total = 7'),
    req('M8 [Owner] GET one submission', 'GET', '/patient-verifications/{{pvId1}}', 'owner',
      '200: verification فيها idDocumentUrl و selfieUrl، و patient من غير العنوان الكامل ومن غير أي بيانات صحية، و user.phoneMasked = +2010*****001، و history = []'),
    req('M9 [Owner] GET a bad id', 'GET', '/patient-verifications/abc', 'owner', '400: Invalid _id: abc.'),
    req('M10 [Owner] GET an id that does not exist', 'GET', '/patient-verifications/000000000000000000000000', 'owner',
      '404: No verification found with that ID'),
    req('M11 [Owner] GET the resubmitted patient', 'GET', '/patient-verifications/{{pvId4}}', 'owner',
      '200: history فيها التقديم القديم المرفوض (status rejected و rejectionReason)'),
    req('M12 [Owner] Approve submission 1', 'PATCH', '/patient-verifications/{{pvId1}}/approve', 'owner',
      '200، و status = verified. وفي Compass: notifications فيها صف patient_verification_reviewed عنوانه "تم توثيق هويتك"'),
    req('M13 [Owner] GET submission 1 (verified)', 'GET', '/patient-verifications/{{pvId1}}', 'owner',
      '200: verification.status = verified، و patient.identityStatus = verified'),
    req('M14 [Owner] Approve submission 1 again', 'PATCH', '/patient-verifications/{{pvId1}}/approve', 'owner',
      '400: This submission is already verified'),
    req('M15 [Owner] Reject submission 2 without a reason', 'PATCH', '/patient-verifications/{{pvId2}}/reject', 'owner',
      '400: rejectionReason is required (5 to 500 characters)', { body: {} }),
    req('M16 [Owner] Reject submission 2 with a short reason', 'PATCH', '/patient-verifications/{{pvId2}}/reject', 'owner',
      '400: rejectionReason is required (5 to 500 characters)', { body: { rejectionReason: 'no' } }),
    req('M17 [Owner] Reject submission 2', 'PATCH', '/patient-verifications/{{pvId2}}/reject', 'owner',
      '200، و status = rejected. وفي Compass: صف patient_verification_reviewed عنوانه "تم رفض توثيق الهوية"', {
        body: { rejectionReason: 'The name on the ID does not match the profile.' },
      }),
    req('M18 [Owner] Reject submission 1 (already verified)', 'PATCH', '/patient-verifications/{{pvId1}}/reject', 'owner',
      '400: This submission is already verified', { body: { rejectionReason: 'Trying to change the decision' } }),
    req('M19 [Owner] Audit logs - patient_verification.approved', 'GET', '/audit-logs?action=patient_verification.approved', 'owner',
      '200: سطر فيه meta.status = verified و previousStatus = pending، ومفيش أي رابط صورة'),
    req('M20 [Owner] Audit logs - patient_verification.rejected', 'GET', '/audit-logs?action=patient_verification.rejected', 'owner',
      '200: سطر فيه meta.reason = سبب الرفض'),
    req('M21 [Owner] GET dashboard (patients counters)', 'GET', '/dashboard', 'owner',
      '200: sections.patients = pendingVerifications 2 (Hoda و Omar Nabil)، و verifiedTotal 2 (Tarek و Salma)، و rejectedTotal 2 (Rania و Karim)، و oldestPendingAt = وقت تقديم Hoda'),
    req('M22 [Omar] GET dashboard (no patients section)', 'GET', '/dashboard', 'omar', '200، ومفيش sections.patients'),
    req('M23 [Owner] GET patients (newest first)', 'GET', '/patients', 'owner',
      '200، و total = 6 (الأحدث الأول). كل واحد فيه user.phoneMasked، ومفيش healthInfo ولا رقم كامل. بيحفظ patientId (أول واحد)', {
        script: saveVar('patientId', 'data.patients[0].id', 200),
      }),
    req('M24 [Owner] GET patients - verified only', 'GET', '/patients?identityStatus=verified', 'owner', '200، و total = 2'),
    req('M25 [Owner] GET patients with a bad filter', 'GET', '/patients?identityStatus=xyz', 'owner',
      '400: identityStatus must be all or one of: none, pending, verified, rejected'),
    req('M26 [Owner] GET one patient', 'GET', '/patients/{{patientId}}', 'owner',
      '200: dateOfBirth، و location فيها governorate و area بس، و verifications (آخر 5)، ومفيش healthInfo'),
    req('M27 [Owner] GET a patient that does not exist', 'GET', '/patients/000000000000000000000000', 'owner',
      '404: No patient found with that ID'),
    req('M28 [Omar] GET patients (no patients permission)', 'GET', '/patients', 'omar',
      '403: You do not have permission to perform this action'),
  ], [
    'مراجعة صور البطاقة والسيلفي للمرضى: الأدمن بيوافق أو بيرفض بسبب، والمريض بيوصله إشعار. مفيش تعديل ولا إيقاف حساب.',
    'الأدمن عمره ما بيشوف البيانات الصحية للمريض، ولا العنوان الكامل، والتليفون بيظهر متغطي في النص.',
    'قبل الفولدر: npm run seed:patients -- --reset. والأشخاص: Owner و Omar (admin من غير صلاحية patients).',
  ].join('\n')),

  folder('Step 13 - Service catalog', [
    req('C1 [No token] GET the catalog', 'GET', '/service-catalog', 'none', '401'),
    req('C2 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده (مرة واحدة): npm run seed:professions وبعدين npm run seed:catalog. اقرا ملف src/scripts/seedCatalog.js الأول: المحتوى مقترح ولازم تراجعه.',
    }),
    req('C3 [Owner] GET professions (saves physioId and nurseId)', 'GET', '/professions', 'owner', '200', {
      script: [
        'const list = pm.response.json().data?.professions || [];',
        'const of = (code) => (list.find((p) => p.code === code) || {})._id;',
        'if (of("physiotherapist")) pm.collectionVariables.set("physioId", of("physiotherapist"));',
        'if (of("nurse")) pm.collectionVariables.set("nurseId", of("nurse"));',
      ],
    }),
    req('C4 [Owner] GET the catalog', 'GET', '/service-catalog', 'owner',
      '200: الخدمات الخمسة من الـ seed على الأقل (الأحدث الأول)، وكل واحدة فيها professions (id و code و nameAr و nameEn)'),
    req('C5 [Owner] Omar permissions = balance only', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance'], ...OWNER_PW },
    }),
    req('C6 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('C7 [Omar] GET the catalog (no services permission)', 'GET', '/service-catalog', 'omar',
      '403: You do not have permission to perform this action'),
    req('C8 [Owner] Omar permissions back = balance, services', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance', 'services'], ...OWNER_PW },
    }),
    req('C9 [Omar] GET the catalog (with the permission)', 'GET', '/service-catalog', 'omar', '200'),
    req('C10 [Omar] Create a service (admin)', 'POST', '/service-catalog', 'omar', '403: You do not have permission to perform this action', {
      body: { code: 'omar-try', nameAr: 'خدمة تجربة', nameEn: 'Omar try', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30] },
    }),
    req('C11 [Owner] Create a service', 'POST', '/service-catalog', 'owner',
      '201: durationOptions متخزنة مترتبة [30, 60]، و isActive = true، و requiresPracticalExam = true، و professions فيها المهنتين. بيحفظ catalogId', {
        pre: ['pm.collectionVariables.set("catalogCode", "elderly-care-" + Math.floor(Math.random() * 1e6));'],
        body: {
          code: '{{catalogCode}}',
          nameAr: '  رعاية كبار السن  ',
          nameEn: 'Elderly home care',
          descriptionAr: 'متابعة الحالة العامة لكبار السن في البيت.',
          professionIds: ['{{physioId}}', '{{nurseId}}'],
          practicalChecklist: ['Measure the vital signs correctly', 'Explain the care plan to the family'],
          requirements: ['One year of experience with elderly patients'],
          durationOptions: [60, 30],
          priceReference: { min: 200, max: 500.5 },
          isActive: false,
        },
        script: saveVar('catalogId', 'data.catalogItem._id', 201),
        note: 'الكود بيتعمل جديد كل مرة. isActive في الـ body بيتشال لوحده: الخدمة الجديدة دايماً active.',
      }),
    req('C12 [Owner] Create the same code again', 'POST', '/service-catalog', 'owner', '409: A service with this code already exists', {
      body: { code: '{{catalogCode}}', nameAr: 'رعاية كبار السن', nameEn: 'Elderly home care', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30] },
    }),
    req('C13 [Sara] Login', 'POST', '/auth/login', 'none', '200', { body: SARA_LOGIN, script: saveToken('saraToken') }),
    req('C14 [Sara] Create a service without an exam', 'POST', '/service-catalog', 'sara',
      '201: requiresPracticalExam = false و practicalChecklist = [] (مسموح لما مفيش امتحان). بيحفظ catalogId2', {
        pre: ['pm.collectionVariables.set("catalogCode2", "consultation-" + Math.floor(Math.random() * 1e6));'],
        body: { code: '{{catalogCode2}}', nameAr: 'استشارة منزلية', nameEn: 'Home consultation', professionIds: ['{{nurseId}}'], requiresPracticalExam: false, durationOptions: [30] },
        script: saveVar('catalogId2', 'data.catalogItem._id', 201),
      }),
    req('C15 [Owner] Create with a bad code', 'POST', '/service-catalog', 'owner',
      '400: code must be 3 to 40 characters: lowercase letters, digits, - or _, starting with a letter or a digit', {
        body: { code: 'AB', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30] },
      }),
    req('C16 [Owner] Create with a one-letter name', 'POST', '/service-catalog', 'owner', '400: nameAr must be 3 to 100 characters', {
      body: { code: 'one-letter', nameAr: 'ع', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30] },
    }),
    req('C17 [Owner] Create with no professions', 'POST', '/service-catalog', 'owner', '400: professionIds must be 1 to 5 different profession ids', {
      body: { code: 'no-professions', nameAr: 'خدمة', nameEn: 'Service', professionIds: [], practicalChecklist: ['Check one thing'], durationOptions: [30] },
    }),
    req('C18 [Owner] Create with an inactive profession', 'POST', '/service-catalog', 'owner',
      '400: professionIds: every profession must exist and be active', {
        body: { code: 'inactive-profession', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{newProfessionId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30] },
        note: 'newProfessionId هي مهنة التغذية اللي اتقفلت في D14 (Step 10).',
      }),
    req('C19 [Owner] Create with an unknown profession', 'POST', '/service-catalog', 'owner',
      '400: professionIds: every profession must exist and be active', {
        body: { code: 'unknown-profession', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['000000000000000000000000'], practicalChecklist: ['Check one thing'], durationOptions: [30] },
      }),
    req('C20 [Owner] Durations not a multiple of 5', 'POST', '/service-catalog', 'owner',
      '400: durationOptions must be 1 to 6 different whole minutes from 15 to 480, each a multiple of 5', {
        body: { code: 'bad-duration', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [45, 47] },
      }),
    req('C21 [Owner] Durations repeated', 'POST', '/service-catalog', 'owner', '400: durationOptions must be 1 to 6 different', {
      body: { code: 'repeated-duration', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30, 30] },
    }),
    req('C22 [Owner] Too many durations', 'POST', '/service-catalog', 'owner', '400: durationOptions must be 1 to 6 different', {
      body: { code: 'many-durations', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [15, 30, 45, 60, 75, 90, 105] },
    }),
    req('C23 [Owner] priceReference min above max', 'POST', '/service-catalog', 'owner', '400: priceReference must be { min, max }', {
      body: { code: 'bad-price', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30], priceReference: { min: 500, max: 200 } },
    }),
    req('C24 [Owner] eligibility min not below max', 'POST', '/service-catalog', 'owner', '400: eligibility must be { minRating, maxRating }', {
      body: { code: 'bad-eligibility', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30], eligibility: { minRating: 4, maxRating: 4 } },
    }),
    req('C25 [Owner] eligibility above 5', 'POST', '/service-catalog', 'owner', '400: eligibility must be { minRating, maxRating }', {
      body: { code: 'high-eligibility', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['Check one thing'], durationOptions: [30], eligibility: { maxRating: 5.5 } },
    }),
    req('C26 [Owner] A checklist item that is too short', 'POST', '/service-catalog', 'owner',
      '400: every practicalChecklist item must be 3 to 200 characters', {
        body: { code: 'short-checklist', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], practicalChecklist: ['ab'], durationOptions: [30] },
      }),
    req('C27 [Owner] No checklist while the exam is required', 'POST', '/service-catalog', 'owner',
      '400: practicalChecklist must have 1 to 15 items', {
        body: { code: 'no-checklist', nameAr: 'خدمة', nameEn: 'Service', professionIds: ['{{physioId}}'], durationOptions: [30] },
      }),
    req('C28 [Owner] Update the service', 'PATCH', '/service-catalog/{{catalogId}}', 'owner', '200، و nameEn = Elderly care at home', {
      body: { nameEn: 'Elderly care at home' },
    }),
    req('C29 [Owner] Send code in PATCH', 'PATCH', '/service-catalog/{{catalogId}}', 'owner', '400: code cannot be changed', {
      body: { code: 'new-code' },
    }),
    req('C30 [Owner] Set an eligibility rule', 'PATCH', '/service-catalog/{{catalogId}}', 'owner',
      '200، و eligibility = { minRating: 3.5, maxRating: 5 }', { body: { eligibility: { minRating: 3.5, maxRating: 5 } } }),
    req('C31 [Owner] Remove the eligibility rule', 'PATCH', '/service-catalog/{{catalogId}}', 'owner',
      '200، ومفيش eligibility خالص', { body: { eligibility: null } }),
    req('C32 [Owner] Turn the exam on for the exam-free service', 'PATCH', '/service-catalog/{{catalogId2}}', 'owner',
      '400: Invalid input data. practicalChecklist needs 1 to 15 items when requiresPracticalExam is true', {
        body: { requiresPracticalExam: true },
        note: 'الـ checklist المتخزن فاضي، فمينفعش الامتحان يبقى مطلوب من غيره.',
      }),
    req('C33 [Owner] Deactivate the service', 'PATCH', '/service-catalog/{{catalogId}}/deactivate', 'owner', '200، و isActive = false'),
    req('C34 [Owner] Deactivate it again', 'PATCH', '/service-catalog/{{catalogId}}/deactivate', 'owner', '400: This service is already inactive'),
    req('C35 [Owner] Activate the service', 'PATCH', '/service-catalog/{{catalogId}}/activate', 'owner', '200، و isActive = true'),
    req('C36 [Owner] Activate it again', 'PATCH', '/service-catalog/{{catalogId}}/activate', 'owner', '400: This service is already active'),
    req('C37 [Omar] Update (admin)', 'PATCH', '/service-catalog/{{catalogId}}', 'omar', '403: You do not have permission to perform this action', {
      body: { nameEn: 'Omar edit' },
    }),
    req('C38 [Omar] Deactivate (admin)', 'PATCH', '/service-catalog/{{catalogId}}/deactivate', 'omar', '403: You do not have permission to perform this action'),
    req('C39 [Omar] Activate (admin)', 'PATCH', '/service-catalog/{{catalogId}}/activate', 'omar', '403: You do not have permission to perform this action'),
    req('C40 [Sara] Deactivate her service', 'PATCH', '/service-catalog/{{catalogId2}}/deactivate', 'sara', '200، و isActive = false'),
    req('C41 [Owner] Filter by profession (nurse)', 'GET', '/service-catalog?professionId={{nurseId}}', 'owner',
      '200: كل خدمة فيها التمريض في professionIds'),
    req('C42 [Owner] Filter inactive only', 'GET', '/service-catalog?isActive=false', 'owner', '200: كلها isActive = false (منهم خدمة Sara)'),
    req('C43 [Owner] Search by an Arabic name prefix', 'GET', '/service-catalog?q=علاج', 'owner', '200: فيها علاج الركبة'),
    req('C44 [Owner] Search by an English name prefix', 'GET', '/service-catalog?q=knee', 'owner', '200: فيها Knee treatment (من غير فرق بين الحروف الكبيرة والصغيرة)'),
    req('C45 [Owner] Filter with a bad isActive', 'GET', '/service-catalog?isActive=xyz', 'owner', '400: isActive must be true, false or all'),
    req('C46 [Owner] GET a bad id', 'GET', '/service-catalog/abc', 'owner', '400: Invalid _id: abc.'),
    req('C47 [Owner] GET an id that does not exist', 'GET', '/service-catalog/000000000000000000000000', 'owner', '404: No service found with that ID'),
    req('C48 [Owner] Audit logs - catalog.created', 'GET', '/audit-logs?action=catalog.created', 'owner', '200: سطر فيه meta.code = كود الخدمة الجديدة'),
    req('C49 [Owner] Audit logs - catalog.deactivated', 'GET', '/audit-logs?action=catalog.deactivated', 'owner', '200: أحدث سطر فيه meta.code = كود خدمة Sara'),
    req('C50 [Owner] GET dashboard (services counters)', 'GET', '/dashboard', 'owner',
      '200: sections.services فيها catalogActive و catalogInactive (زي عدد الخدمات في الكتالوج)'),
  ], [
    'الأونر والسوبر أدمن بيعملوا الخدمات اللي الـ providers يقدروا يطلبوها: لكل خدمة مهن، وامتحان عملي (checklist)، وشروط، ومُدد، وأسعار استرشادية، وشرط تقييم اختياري.',
    'الخدمة مبتتمسحش: بتتقفل وتتفتح (deactivate / activate)، وكل تغيير في سجل العمليات. والأدمن العادي يقرا بس (بصلاحية services).',
  ].join('\n')),

  folder('Step 14 - Service access', [
    req('V1 [No token] GET service requests', 'GET', '/service-accesses', 'none', '401'),
    req('V2 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده: npm run seed:professions و npm run seed:catalog (لو ما اتعملوش قبل كده)، وبعدين npm run seed:access -- --reset. في Compass بص على: providerserviceaccesses و services (الكروت) و notifications.',
    }),
    req('V3 [Owner] Omar permissions = balance only', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance'], ...OWNER_PW },
    }),
    req('V4 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('V5 [Omar] GET service requests (no services permission)', 'GET', '/service-accesses', 'omar',
      '403: You do not have permission to perform this action'),
    req('V6 [Owner] Omar permissions back = balance, services', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance', 'services'], ...OWNER_PW },
    }),
    req('V7 [Owner] GET the open queue (oldest first)', 'GET', '/service-accesses', 'owner',
      '200، و total = 4 بالترتيب: رحاب (علاج الركبة، in_assessment) ثم حسام (آلام الظهر، in_assessment وامتحانه بكرة) ثم حسام (علاج الركبة، requested) ثم مروة (الجروح، requested). كل واحد فيه provider (ratingAvg و profession) و catalog و latestExam. بيحفظ accessReady و accessExam و accessNew و accessNoExam', {
        script: [
          'const list = pm.response.json().data?.accesses || [];',
          '["accessReady", "accessExam", "accessNew", "accessNoExam"].forEach((key, i) => { if (list[i]) pm.collectionVariables.set(key, list[i].id); });',
        ],
      }),
    req('V8 [Owner] GET dashboard (service counters)', 'GET', '/dashboard', 'owner',
      '200: sections.services فيها accessOpen = { requested: 2, inAssessment: 2 }، و approvedTotal = 2، و publishedCards = 1، و upcomingExams فيها امتحان حسام (بكرة)، و overdueExams = 0، و oldestOpenRequestedAt = وقت طلب رحاب'),
    req('V9 [Owner] GET approved requests', 'GET', '/service-accesses?status=approved', 'owner',
      '200، و total = 2 (مروة وإسلام: الحقن المنزلي). بيحفظ accessToRevoke (بتاع مروة، الكارت بتاعه published)', {
        script: [
          'const list = pm.response.json().data?.accesses || [];',
          'const hit = list.find((a) => a.provider && a.provider.fullName === "مروة صلاح");',
          'if (hit) pm.collectionVariables.set("accessToRevoke", hit.id);',
        ],
      }),
    req('V10 [Owner] GET rejected requests', 'GET', '/service-accesses?status=rejected', 'owner', '200، و total = 1 (رحاب: التأهيل بعد الكسور، Failed practical exam)'),
    req('V11 [Owner] GET revoked requests', 'GET', '/service-accesses?status=revoked', 'owner', '200، و total = 1 (إسلام: الجروح)'),
    req('V12 [Owner] GET every request', 'GET', '/service-accesses?status=all', 'owner', '200، و total = 8'),
    req('V13 [Owner] GET with a bad status', 'GET', '/service-accesses?status=xyz', 'owner',
      '400: status must be open, all or one of: requested, in_assessment, approved, rejected, revoked'),
    req('V14 [Owner] GET with a bad catalogId', 'GET', '/service-accesses?catalogId=abc', 'owner', '400: catalogId must be a valid id'),
    req('V15 [Owner] GET a bad id', 'GET', '/service-accesses/abc', 'owner', '400: Invalid _id: abc.'),
    req('V16 [Owner] GET an id that does not exist', 'GET', '/service-accesses/000000000000000000000000', 'owner',
      '404: No service request found with that ID'),
    req('V17 [Owner] GET a requested one', 'GET', '/service-accesses/{{accessNew}}', 'owner',
      '200: blockers فيها exam_not_passed، و readyToApprove = false، و catalog فيها practicalChecklist (6)، و provider فيه profession و applicationId، و card = null. بيحفظ accessAppId', {
        script: saveVar('accessAppId', 'data.provider.applicationId', 200),
      }),
    req('V18 [Owner] GET the ready one', 'GET', '/service-accesses/{{accessReady}}', 'owner',
      '200: readyToApprove = true، و blockers = []، و exams فيها امتحان completed و passed'),
    req('V19 [Owner] Approve the requested one (blockers)', 'PATCH', '/service-accesses/{{accessNew}}/approve', 'owner',
      '400: This request cannot be approved yet، و code = NOT_READY_TO_APPROVE، و details = [exam_not_passed]'),
    req('V20 [Owner] Schedule its practical exam', 'POST', '/service-accesses/{{accessNew}}/exams', 'owner',
      '201: الامتحان scheduled ومعاه checklist من الكتالوج (passed فاضية)، والطلب بقى in_assessment. بيحفظ serviceExamId. وفي Compass: notifications فيها assessment_scheduled', {
        pre: DATES,
        body: { examType: 'online', scheduledAt: '{{futureDate}}', meetingUrl: 'https://meet.example.com/service-exam' },
        script: saveVar('serviceExamId', 'data.practicalExam._id', 201),
      }),
    req('V21 [Owner] GET it (in assessment)', 'GET', '/service-accesses/{{accessNew}}', 'owner',
      '200: access.status = in_assessment، و exams[0].checklist فيها 6 بنود و passed = null'),
    req('V22 [Owner] Schedule a second exam', 'POST', '/service-accesses/{{accessNew}}/exams', 'owner',
      '400: An exam is already scheduled for this request', {
        pre: DATES,
        body: { examType: 'offline', scheduledAt: '{{futureDate2}}', location: 'Tabibi Go office, Cairo' },
      }),
    req('V23 [Owner] Schedule with a past date', 'POST', '/service-accesses/{{accessNew}}/exams', 'owner',
      '400: scheduledAt must be at least 5 minutes in the future', {
        pre: DATES,
        body: { examType: 'offline', scheduledAt: '{{pastDate}}', location: 'Tabibi Go office, Cairo' },
      }),
    req('V24 [Owner] Schedule online without a link', 'POST', '/service-accesses/{{accessNew}}/exams', 'owner',
      '400: An online practical exam needs a meetingUrl that starts with https://', {
        pre: DATES,
        body: { examType: 'online', scheduledAt: '{{futureDate}}' },
      }),
    req('V25 [Owner] Schedule without a timezone', 'POST', '/service-accesses/{{accessNew}}/exams', 'owner',
      '400: scheduledAt must be a date and time with a timezone', {
        body: { examType: 'offline', scheduledAt: '2026-12-20T10:00:00', location: 'Tabibi Go office, Cairo' },
      }),
    req('V26 [Owner] Change the exam (offline, new date)', 'PATCH', '/service-accesses/{{accessNew}}/exams/{{serviceExamId}}', 'owner',
      '200: نفس الامتحان لسه scheduled، و examType = offline و location متحطة و meetingUrl اتشالت. وفي Compass: إشعار assessment_scheduled تاني', {
        pre: DATES,
        body: { examType: 'offline', scheduledAt: '{{futureDate2}}', location: 'Tabibi Go office, Nasr City' },
      }),
    req('V27 [Owner] Change the exam with nothing', 'PATCH', '/service-accesses/{{accessNew}}/exams/{{serviceExamId}}', 'owner',
      '400: Send at least one of: examType, scheduledAt, meetingUrl, location, description', { body: {} }),
    req('V28 [Owner] Cancel the exam', 'PATCH', '/service-accesses/{{accessNew}}/exams/{{serviceExamId}}/cancel', 'owner',
      '200: الامتحان cancelled والطلب لسه in_assessment. وفي Compass: إشعار عنوانه "تم إلغاء موعد الامتحان العملي"'),
    req('V29 [Owner] Cancel it again', 'PATCH', '/service-accesses/{{accessNew}}/exams/{{serviceExamId}}/cancel', 'owner',
      '400: This exam is already cancelled'),
    req('V30 [Owner] Schedule the exam again', 'POST', '/service-accesses/{{accessNew}}/exams', 'owner', '201. بيحفظ serviceExamId (الجديد)', {
      pre: DATES,
      body: { examType: 'offline', scheduledAt: '{{futureDate}}', location: 'Tabibi Go office, Cairo' },
      script: saveVar('serviceExamId', 'data.practicalExam._id', 201),
    }),
    req('V31 [Owner] Complete with the wrong number of answers', 'PATCH', '/service-accesses/{{accessNew}}/exams/{{serviceExamId}}/complete', 'owner',
      '400: checklist must have exactly 6 true / false values', { body: { checklist: [true, true] } }),
    req('V32 [Owner] Complete with every item true', 'PATCH', '/service-accesses/{{accessNew}}/exams/{{serviceExamId}}/complete', 'owner',
      '200: result = passed (محسوب، مش متكتب)، والطلب لسه in_assessment: النجاح لوحده مش بيوافق', {
        body: { checklist: [true, true, true, true, true, true], notes: 'Good technique. Explained the home exercises well.' },
        note: 'مفيش شرط وقت هنا: تقدر تخلّص الامتحان من غير ما تستنى ميعاده. الـ notes للموظفين بس.',
      }),
    req('V33 [Owner] Approve it', 'PATCH', '/service-accesses/{{accessNew}}/approve', 'owner',
      '200: access.status = approved، و card.status = draft. وفي Compass: collection services فيها الكارت الجديد، و notifications فيها service_approved'),
    req('V34 [Owner] GET it (approved, with its card)', 'GET', '/service-accesses/{{accessNew}}', 'owner',
      '200: access.status = approved، و card موجود (status draft)'),
    req('V35 [Owner] Approve it again', 'PATCH', '/service-accesses/{{accessNew}}/approve', 'owner', '400: This request is already approved'),
    req('V36 [Owner] GET the one with an exam tomorrow (saves its exam)', 'GET', '/service-accesses/{{accessExam}}', 'owner',
      '200: exams[0] scheduled. بيحفظ serviceExamId2', { script: saveVar('serviceExamId2', 'data.exams[0].id', 200) }),
    req('V37 [Owner] Complete it with one item false', 'PATCH', '/service-accesses/{{accessExam}}/exams/{{serviceExamId2}}/complete', 'owner',
      '200: result = failed، و access.status = rejected. وفي Compass: إشعار واحد بس assessment_result (لم يتم اجتياز الامتحان العملي)، مفيش service_rejected', {
        body: { checklist: [true, false, true, true, true, true] },
      }),
    req('V38 [Owner] GET it (rejected by the failed exam)', 'GET', '/service-accesses/{{accessExam}}', 'owner',
      '200: access.status = rejected، و rejectionReason = Failed practical exam'),
    req('V39 [Owner] Reject the ready one with a short reason', 'PATCH', '/service-accesses/{{accessReady}}/reject', 'owner',
      '400: rejectionReason is required (5 to 500 characters)', { body: { rejectionReason: 'no' } }),
    req('V40 [Owner] Reject the ready one', 'PATCH', '/service-accesses/{{accessReady}}/reject', 'owner',
      '200: status = rejected. وفي Compass: notifications فيها service_rejected', {
        body: { rejectionReason: 'We are not adding more providers for this service in this area now.' },
      }),
    req('V41 [Owner] Revoke without a password', 'PATCH', '/service-accesses/{{accessToRevoke}}/revoke', 'owner',
      '400: Please provide your currentPassword', { body: { revocationReason: 'Several complaints about the quality of the service.' } }),
    req('V42 [Owner] Revoke with a wrong password', 'PATCH', '/service-accesses/{{accessToRevoke}}/revoke', 'owner',
      '403: Your current password is incorrect', {
        body: { revocationReason: 'Several complaints about the quality of the service.', currentPassword: 'wrong-password' },
      }),
    req('V43 [Omar] Revoke (admin)', 'PATCH', '/service-accesses/{{accessToRevoke}}/revoke', 'omar',
      '403: You do not have permission to perform this action', {
        body: { revocationReason: 'Several complaints about the quality of the service.', currentPassword: '{{omarPassword}}' },
      }),
    req('V44 [Owner] Revoke', 'PATCH', '/service-accesses/{{accessToRevoke}}/revoke', 'owner',
      '200: status = revoked. وفي Compass: الكارت بتاعه بقى unpublished، و notifications فيها service_revoked', {
        body: { revocationReason: 'Several complaints about the quality of the service.', ...OWNER_PW },
      }),
    req('V45 [Owner] GET it (revoked)', 'GET', '/service-accesses/{{accessToRevoke}}', 'owner',
      '200: access.status = revoked و revocationReason مكتوب، و card.status = unpublished'),
    req('V46 [Owner] Revoke it again', 'PATCH', '/service-accesses/{{accessToRevoke}}/revoke', 'owner', '400: This request is already revoked', {
      body: { revocationReason: 'Trying to revoke it twice.', ...OWNER_PW },
    }),
    req('V47 [Owner] Find the wound care service (saves woundCareId)', 'GET', '/service-catalog?q=Wound', 'owner', '200', {
      script: saveVar('woundCareId', 'data.catalogItems[0]._id', 200),
    }),
    req('V48 [Owner] Wound care without an exam', 'PATCH', '/service-catalog/{{woundCareId}}', 'owner', '200، و requiresPracticalExam = false', {
      body: { requiresPracticalExam: false },
    }),
    req('V49 [Owner] Approve the wound care request directly', 'PATCH', '/service-accesses/{{accessNoExam}}/approve', 'owner',
      '200: اتوافق عليه من غير امتحان، و card.status = draft'),
    req('V50 [Owner] Wound care with an exam again', 'PATCH', '/service-catalog/{{woundCareId}}', 'owner', '200، و requiresPracticalExam = true', {
      body: { requiresPracticalExam: true },
    }),
    req('V51 [Owner] GET the service cards', 'GET', '/service-cards', 'owner',
      '200، و total = 5 (الأحدث الأول): كل كارت فيه titleAr و status و provider و catalog'),
    req('V52 [Owner] GET draft cards', 'GET', '/service-cards?status=draft', 'owner', '200، و total = 3'),
    req('V53 [Owner] GET cards with a bad status', 'GET', '/service-cards?status=xyz', 'owner',
      '400: status must be all or one of: draft, published, unpublished'),
    req('V54 [Owner] GET the provider application (service accesses)', 'GET', '/provider-applications/{{accessAppId}}', 'owner',
      '200: serviceAccesses فيها طلبين (علاج الركبة approved و آلام الظهر rejected)، و serviceAccessCounts فيها الخمس مفاتيح، و verification.skills = verified'),
    req('V55 [Owner] Audit logs - service_access.approved', 'GET', '/audit-logs?action=service_access.approved', 'owner',
      '200: سطور فيها meta.catalogCode و meta.serviceAccessId، ومفيش أي لينك ولا مكان ولا notes'),
    req('V56 [Owner] Audit logs - service_exam.scheduled', 'GET', '/audit-logs?action=service_exam.scheduled', 'owner',
      '200: سطور فيها meta.examType و meta.catalogCode، ومفيش meetingUrl'),
    req('V57 [Owner] Audit logs - service_access.revoked', 'GET', '/audit-logs?action=service_access.revoked', 'owner',
      '200: سطر فيه meta.reason'),
  ], [
    'الـ provider المقبول بيطلب (من الـ Client app) يقدّم خدمة من الكتالوج. هنا الأدمن بيحدد الامتحان العملي للخدمة دي، ويعلّم على الـ checklist، والنتيجة بتتحسب لوحدها.',
    'الموافقة بتعمل كارت الخدمة (draft) والـ provider بيكمّله وينشره. الرفض بسبب. والسحب (revoke) للأونر والسوبر أدمن بالباسورد، وبيخلّي الكارت unpublished.',
  ].join('\n')),

  folder('Step 15 - Balance and commission', [
    req('L1 [No token] GET balances', 'GET', '/balance/providers', 'none', '401'),
    req('L2 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      note: 'قبل الفولدر ده: npm run seed:access -- --reset وبعدين npm run seed:balance -- --reset. كل المبالغ بالقرش (20000 = 200 جنيه). في Compass بص على: ledgerentries و banktopups و platformsettings و notifications.',
    }),
    req('L3 [Owner] Omar permissions = services only', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['services'], ...OWNER_PW },
    }),
    req('L4 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('L5 [Omar] GET balances (no balance permission)', 'GET', '/balance/providers', 'omar', '403: You do not have permission to perform this action'),
    req('L6 [Omar] GET commission (no commission permission)', 'GET', '/commission', 'omar', '403: You do not have permission to perform this action'),
    req('L7 [Owner] Omar permissions back = balance, services', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance', 'services'], ...OWNER_PW },
    }),
    req('L8 [Owner] GET balances (lowest first)', 'GET', '/balance/providers', 'owner',
      '200: مترتبين بالرصيد من الأقل: إسلام (-3000) الأول، وآخرهم مروة (33500). بيحفظ balP1 لـ balP4', {
        script: [
          'const list = pm.response.json().data?.providers || [];',
          'const names = { balP1: "د. حسام الدين فريد", balP2: "رحاب عبد الحميد", balP3: "مروة صلاح", balP4: "إسلام منصور" };',
          'Object.entries(names).forEach(([key, name]) => { const hit = list.find((x) => x.provider.fullName === name); if (hit) pm.collectionVariables.set(key, hit.provider.id); });',
        ],
      }),
    req('L9 [Owner] GET zero or negative balances', 'GET', '/balance/providers?state=zero_or_negative', 'owner',
      '200: كلهم balance <= 0، ومنهم إسلام (-3000)'),
    req('L10 [Owner] GET positive balances', 'GET', '/balance/providers?state=positive', 'owner', '200: حسام 5000 و رحاب 5000 و مروة 33500'),
    req('L11 [Owner] GET balances with a bad state', 'GET', '/balance/providers?state=xyz', 'owner',
      '400: state must be all, zero_or_negative or positive'),
    req('L12 [Owner] Search a provider by name', 'GET', '/balance/providers?q=مروة', 'owner', '200: مروة صلاح بس'),
    req('L13 [Owner] GET one provider (Marwa)', 'GET', '/balance/providers/{{balP3}}', 'owner',
      '200: balance = 33500، و pendingTopups = 1، و lastEntries فيها 3 (commission ثم top_up ثم welcome_credit، الأحدث الأول)'),
    req('L14 [Owner] GET the ledger of one provider', 'GET', '/balance/ledger?providerId={{balP3}}', 'owner',
      '200، و total = 3، وكل سطر فيه amount و balanceAfter، ومفيش idempotencyKey'),
    req('L15 [Owner] GET the ledger: commissions only', 'GET', '/balance/ledger?type=commission', 'owner', '200، و total = 2 (مروة -1500 و إسلام -8000)'),
    req('L16 [Owner] GET the ledger of the last 7 days', 'GET', '/balance/ledger?from={{ledgerFrom}}&to={{ledgerTo}}', 'owner',
      '200، و total = 3 على الأقل: تحويل مروة (من 6 أيام) وعمولتها (من 3) وعمولة إسلام (من يومين). الـ welcome من 30 يوم مش جوه المدة', {
        pre: [
          'pm.collectionVariables.set("ledgerFrom", new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString());',
          'pm.collectionVariables.set("ledgerTo", new Date(Date.now() + 3600 * 1000).toISOString());',
        ],
      }),
    req('L17 [Owner] GET the ledger with a bad date', 'GET', '/balance/ledger?from=yesterday', 'owner',
      '400: from must be a date and time with a timezone'),
    req('L18 [Owner] GET the ledger with from after to', 'GET', '/balance/ledger?from={{ledgerTo}}&to={{ledgerFrom}}', 'owner',
      '400: from must be before to'),
    req('L19 [Owner] GET pending top-ups (oldest first)', 'GET', '/balance/top-ups', 'owner',
      '200، و total = 3 بالترتيب: SEED-TRF-001 (حسام 20000) ثم SEED-TRF-002 (رحاب 50000) ثم SEED-TRF-003 (مروة 100000). بيحفظ topup1 و topup2 و topup3', {
        script: [
          'const list = pm.response.json().data?.topups || [];',
          '["topup1", "topup2", "topup3"].forEach((key, i) => { if (list[i]) pm.collectionVariables.set(key, list[i].id); });',
        ],
      }),
    req('L20 [Owner] GET dashboard (money waiting)', 'GET', '/dashboard', 'owner',
      '200: sections.balance = pendingTopups 3، و pendingTopupsAmount 170000، و oldestPendingTopupAt = وقت SEED-TRF-001، و providersZeroOrNegative؛ و sections.commission = { rate: 0.1, percent: 10 }'),
    req('L21 [Owner] Record top-up 1 without a password', 'PATCH', '/balance/top-ups/{{topup1}}/record', 'owner',
      '400: Please provide your currentPassword', { body: {} }),
    req('L22 [Owner] Record top-up 1 with a wrong password', 'PATCH', '/balance/top-ups/{{topup1}}/record', 'owner',
      '403: Your current password is incorrect', { body: { currentPassword: 'wrong-password' } }),
    req('L23 [Owner] Record top-up 1', 'PATCH', '/balance/top-ups/{{topup1}}/record', 'owner',
      '200: topup.status = recorded، و balanceAfter = 25000 (5000 + 20000). وفي Compass: ledgerentries فيها top_up جديد، و notifications فيها top_up_recorded', {
        body: OWNER_PW,
      }),
    req('L24 [Owner] GET Hossam (balance went up)', 'GET', '/balance/providers/{{balP1}}', 'owner',
      '200: balance = 25000 بالظبط، و lastEntries[0] = top_up بـ amount 20000 و balanceAfter 25000'),
    req('L25 [Owner] Record top-up 1 again', 'PATCH', '/balance/top-ups/{{topup1}}/record', 'owner', '400: This top-up is already recorded', {
      body: OWNER_PW,
    }),
    req('L26 [Owner] Record top-up 2 with a corrected amount', 'PATCH', '/balance/top-ups/{{topup2}}/record', 'owner',
      '200: topup.amount = 45000 (مش 50000)، و balanceAfter = 50000. وسطر الـ audit فيه previousAmount = 50000', {
        body: { amount: 45000, ...OWNER_PW },
        note: 'لو المبلغ اللي كتبه الـ provider غلط: سجّله بالمبلغ الصح من كشف البنك، متعملهوش reject.',
      }),
    req('L27 [Owner] Reject top-up 3 with a short reason', 'PATCH', '/balance/top-ups/{{topup3}}/reject', 'owner',
      '400: rejectionReason is required (5 to 500 characters)', { body: { rejectionReason: 'no' } }),
    req('L28 [Owner] Reject top-up 3', 'PATCH', '/balance/top-ups/{{topup3}}/reject', 'owner',
      '200: status = rejected. وفي Compass: notifications فيها top_up_rejected', {
        body: { rejectionReason: 'No transfer with this reference reached our bank account.' },
        note: 'الرفض بس لتحويل مش موجود أو مش مطابق. والرفض مش بيحرّك فلوس، فمش بيطلب باسورد.',
      }),
    req('L29 [Owner] Reject top-up 3 again', 'PATCH', '/balance/top-ups/{{topup3}}/reject', 'owner', '400: This top-up is already rejected', {
      body: { rejectionReason: 'Trying to reject it twice.' },
    }),
    req('L30 [Owner] Direct record below 20000', 'POST', '/balance/top-ups', 'owner',
      '400: amount is in piastres: a whole number from 20000 (200 EGP) to 100000000', {
        body: { providerId: '{{balP2}}', amount: 10000, transferReference: 'DIRECT-SMALL-1', ...OWNER_PW },
      }),
    req('L31 [Owner] Direct record with a string amount', 'POST', '/balance/top-ups', 'owner',
      '400: amount is in piastres: a whole number from 20000 (200 EGP) to 100000000', {
        body: { providerId: '{{balP2}}', amount: '30000', transferReference: 'DIRECT-STRING-1', ...OWNER_PW },
      }),
    req('L32 [Owner] Direct record with a used reference', 'POST', '/balance/top-ups', 'owner', '409: This transfer reference is already used', {
      body: { providerId: '{{balP2}}', amount: 30000, transferReference: 'SEED-TRF-001', ...OWNER_PW },
    }),
    req('L33 [Owner] Direct record for an unknown provider', 'POST', '/balance/top-ups', 'owner', '404: Provider not found', {
      body: { providerId: '000000000000000000000000', amount: 30000, transferReference: 'DIRECT-NOBODY-1', ...OWNER_PW },
    }),
    req('L34 [Owner] Direct record', 'POST', '/balance/top-ups', 'owner',
      '201: topup.status = recorded، و balanceAfter = 80000 (رحاب: 50000 + 30000)', {
        pre: ['pm.collectionVariables.set("directRef", "DIRECT-" + Math.floor(Math.random() * 1e9));'],
        body: { providerId: '{{balP2}}', amount: 30000, transferReference: '{{directRef}}', ...OWNER_PW },
      }),
    req('L35 [Omar] Adjustment (admin)', 'POST', '/balance/providers/{{balP1}}/adjustments', 'omar',
      '403: You do not have permission to perform this action', {
        body: { amount: 1000, reason: 'Omar trying an adjustment', requestId: '{{$guid}}', currentPassword: '{{omarPassword}}' },
      }),
    req('L36 [Owner] Adjustment: add 2500', 'POST', '/balance/providers/{{balP1}}/adjustments', 'owner',
      '201: entry.type = adjustment و amount = 2500، و balanceAfter = 27500. وفي Compass: إشعار balance_adjusted (تم إضافة)', {
        body: { amount: 2500, reason: 'Compensation for a cancelled visit.', requestId: '{{$guid}}', ...OWNER_PW },
      }),
    req('L37 [Owner] Adjustment: take 1000', 'POST', '/balance/providers/{{balP1}}/adjustments', 'owner',
      '201: amount = -1000، و balanceAfter = 26500. وفي Compass: إشعار balance_adjusted (تم خصم)', {
        body: { amount: -1000, reason: 'A fee that was not taken by mistake.', requestId: '{{$guid}}', ...OWNER_PW },
      }),
    req('L38 [Owner] Adjustment of 0', 'POST', '/balance/providers/{{balP1}}/adjustments', 'owner',
      '400: amount is in piastres: a whole number that is not 0', {
        body: { amount: 0, reason: 'Nothing at all here.', requestId: '{{$guid}}', ...OWNER_PW },
      }),
    req('L39 [Owner] Adjustment above 1000000', 'POST', '/balance/providers/{{balP1}}/adjustments', 'owner',
      '400: amount is in piastres: a whole number that is not 0, at most 1000000', {
        body: { amount: 1000001, reason: 'Too much money at once.', requestId: '{{$guid}}', ...OWNER_PW },
      }),
    req('L40 [Owner] Adjustment without a reason', 'POST', '/balance/providers/{{balP1}}/adjustments', 'owner',
      '400: reason is required (5 to 300 characters)', { body: { amount: 500, requestId: '{{$guid}}', ...OWNER_PW } }),
    req('L41 [Owner] Adjustment with a fixed requestId', 'POST', '/balance/providers/{{balP2}}/adjustments', 'owner',
      '201: balanceAfter = 81000', {
        pre: ['pm.collectionVariables.set("adjRequestId", "adj-" + Math.floor(Math.random() * 1e9));'],
        body: { amount: 1000, reason: 'Bonus for a good month.', requestId: '{{adjRequestId}}', ...OWNER_PW },
      }),
    req('L42 [Owner] The same requestId again', 'POST', '/balance/providers/{{balP2}}/adjustments', 'owner',
      '409: This adjustment was already posted', {
        body: { amount: 1000, reason: 'Bonus for a good month.', requestId: '{{adjRequestId}}', ...OWNER_PW },
      }),
    req('L43 [Owner] Adjustment that makes a balance negative', 'POST', '/balance/providers/{{balP2}}/adjustments', 'owner',
      '201: balanceAfter = -9000 (الرصيد بالسالب مسموح)', {
        body: { amount: -90000, reason: 'A refund that was paid twice.', requestId: '{{$guid}}', ...OWNER_PW },
      }),
    req('L44 [Owner] GET zero or negative balances again', 'GET', '/balance/providers?state=zero_or_negative', 'owner',
      '200: دلوقتي فيها رحاب (-9000) كمان'),
    req('L45 [Omar] Reconciliation (admin)', 'GET', '/balance/reconciliation', 'omar', '403: You do not have permission to perform this action'),
    req('L46 [Owner] Reconciliation', 'GET', '/balance/reconciliation', 'owner',
      '200: ok = true و mismatches = []: كل رصيد = مجموع سطوره في الـ ledger'),
    req('L47 [Owner] GET the commission rate', 'GET', '/commission', 'owner',
      '200: rate = 0.1 و percent = 10 و source = default (لسه مفيش صف في platformsettings)'),
    req('L48 [Owner] Commission above 0.5', 'PATCH', '/commission', 'owner',
      '400: rate must be a number from 0 to 0.5 with at most 4 decimals', { body: { rate: 0.6, ...OWNER_PW } }),
    req('L49 [Owner] Commission with 5 decimals', 'PATCH', '/commission', 'owner',
      '400: rate must be a number from 0 to 0.5 with at most 4 decimals', { body: { rate: 0.12345, ...OWNER_PW } }),
    req('L50 [Owner] Commission as a string', 'PATCH', '/commission', 'owner',
      '400: rate must be a number from 0 to 0.5 with at most 4 decimals', { body: { rate: '0.2', ...OWNER_PW } }),
    req('L51 [Owner] Commission: the same rate', 'PATCH', '/commission', 'owner', '400: The rate is already 0.1', {
      body: { rate: 0.1, ...OWNER_PW },
    }),
    req('L52 [Omar] Change the commission (admin)', 'PATCH', '/commission', 'omar', '403: You do not have permission to perform this action', {
      body: { rate: 0.2, currentPassword: '{{omarPassword}}' },
    }),
    req('L53 [Owner] Commission = 15%', 'PATCH', '/commission', 'owner',
      '200: rate = 0.15 و previousRate = 0.1. وفي Compass: platformsettings فيها commission_rate', {
        body: { rate: 0.15, ...OWNER_PW },
        note: 'النسبة الجديدة بتتطبق بس على الحجوزات اللي تخلص بعد التغيير (الـ Client API بيقراها لما الحجز يخلص).',
      }),
    req('L54 [Owner] GET the commission rate (from the setting)', 'GET', '/commission', 'owner',
      '200: rate = 0.15 و percent = 15 و source = setting و updatedBy = الأونر'),
    req('L55 [Owner] Commission back to 10%', 'PATCH', '/commission', 'owner', '200: rate = 0.1 و previousRate = 0.15', {
      body: { rate: 0.1, ...OWNER_PW },
    }),
    req('L56 [Owner] GET dashboard (after the folder)', 'GET', '/dashboard', 'owner',
      '200: sections.balance.pendingTopups = 0، و sections.commission.rate = 0.1'),
    req('L57 [Owner] Audit logs - bank_topup.recorded', 'GET', '/audit-logs?action=bank_topup.recorded', 'owner',
      '200: سطرين؛ واحد فيه meta.previousAmount = 50000. ومفيش transfer reference ولا باسورد في أي سطر'),
    req('L58 [Owner] Audit logs - balance.adjusted', 'GET', '/audit-logs?action=balance.adjusted', 'owner',
      '200: سطور فيها meta.amount و meta.balanceAfter و meta.reason'),
    req('L59 [Owner] Audit logs - commission.rate_changed', 'GET', '/audit-logs?action=commission.rate_changed', 'owner',
      '200: أحدث سطر فيه meta.previousRate = 0.15 و meta.newRate = 0.1'),
  ], [
    'الفلوس بتتسجل في الـ ledger بس: رصيد الـ provider بيتغير مع سطر ledger في نفس الـ transaction، وسطور الـ ledger عمرها ما بتتعدل ولا تتمسح.',
    'تسجيل تحويل (record أو direct) والتعديل اليدوي (adjustment) بيطلبوا الباسورد لأنهم بيحركوا فلوس. والأدمن عمره ما بياخد عمولة: الـ Client API بياخدها لما الحجز يخلص.',
    'كل المبالغ بالقرش: 20000 = 200 جنيه.',
  ].join('\n')),

  folder('Step 16 - Bookings and reports', [
    req('W1 [No token] GET bookings', 'GET', '/bookings', 'none', '401'),
    req('W2 [Owner] Login', 'POST', '/auth/login', 'none', '200', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
      pre: REPORT_DAYS,
      note: 'قبل الفولدر ده بالترتيب: npm run seed:patients -- --reset وبعدين seed:access -- --reset وبعدين seed:balance -- --reset وبعدين seed:bookings -- --reset. كل حاجة هنا قراية بس، ومفيش حاجة بتتكتب في سجل العمليات.',
    }),
    req('W3 [Omar] Login', 'POST', '/auth/login', 'none', '200', { body: OMAR_LOGIN_NOW, script: saveToken('omarToken') }),
    req('W4 [Omar] GET bookings (no bookings permission)', 'GET', '/bookings', 'omar', '403: You do not have permission to perform this action'),
    req('W5 [Owner] GET bookings (newest first)', 'GET', '/bookings', 'owner',
      '200، و total = 24 (الأحدث الأول). كل حجز فيه patient و provider و catalog، ومفيش عنوان. بيحفظ bkProviderId (مروة) و bkPatientId (Salma) و bkCatalogId (الحقن المنزلي)', {
        script: [
          'const list = pm.response.json().data?.bookings || [];',
          'const p = list.find((b) => b.provider?.fullName === "مروة صلاح"); if (p) pm.collectionVariables.set("bkProviderId", p.provider.id);',
          'const s = list.find((b) => b.patient?.fullName === "Salma Hassan"); if (s) pm.collectionVariables.set("bkPatientId", s.patient.id);',
          'const c = list.find((b) => b.catalog?.code === "home-injections-sampling"); if (c) pm.collectionVariables.set("bkCatalogId", c.catalog.id);',
        ],
      }),
    req('W6 [Owner] Bookings waiting for the provider', 'GET', '/bookings?status=pending_provider', 'owner', '200، و total = 2'),
    req('W7 [Owner] Confirmed bookings', 'GET', '/bookings?status=confirmed', 'owner', '200، و total = 2'),
    req('W8 [Owner] Upcoming bookings', 'GET', '/bookings?status=upcoming', 'owner', '200، و total = 2'),
    req('W9 [Owner] Bookings in progress', 'GET', '/bookings?status=in_progress', 'owner', '200، و total = 1'),
    req('W10 [Owner] Completed bookings', 'GET', '/bookings?status=completed', 'owner', '200، و total = 8. بيحفظ bookingCompleted', {
      script: saveVar('bookingCompleted', 'data.bookings[0].id', 200),
    }),
    req('W11 [Owner] Rated bookings', 'GET', '/bookings?status=rated', 'owner', '200، و total = 4'),
    req('W12 [Owner] Bookings the provider rejected', 'GET', '/bookings?status=provider_rejected', 'owner', '200، و total = 2'),
    req('W13 [Owner] Cancelled bookings', 'GET', '/bookings?status=cancelled', 'owner', '200، و total = 3. بيحفظ bookingCancelled', {
      script: saveVar('bookingCancelled', 'data.bookings[0].id', 200),
    }),
    req('W14 [Owner] Bookings from a service card', 'GET', '/bookings?source=service', 'owner', '200، و total = 5 (كارت مروة المنشور)'),
    req('W15 [Owner] Paid bookings', 'GET', '/bookings?paymentStatus=paid_cash', 'owner', '200، و total = 12 (completed و rated)'),
    req('W16 [Owner] Bookings of one provider', 'GET', '/bookings?providerId={{bkProviderId}}', 'owner', '200، و total = 7 (مروة)'),
    req('W17 [Owner] Bookings of one patient', 'GET', '/bookings?patientId={{bkPatientId}}', 'owner', '200، و total = 4 (Salma)'),
    req('W18 [Owner] Bookings of one service', 'GET', '/bookings?catalogId={{bkCatalogId}}', 'owner', '200، و total = 8 (الحقن المنزلي)'),
    req('W19 [Owner] Bookings scheduled in the last 45 days', 'GET', '/bookings?from={{dayMinus45}}&to={{dayToday}}', 'owner',
      '200: الحجوزات اللي ميعادها جوه المدة دي بس (مش اللي ميعادها بكرة أو بعده)'),
    req('W20 [Owner] Sort by time, soonest first', 'GET', '/bookings?sort=scheduled_asc', 'owner', '200: scheduledAt من الأقدم للأحدث'),
    req('W21 [Owner] Sort by time, latest first', 'GET', '/bookings?sort=scheduled_desc', 'owner', '200: scheduledAt من الأحدث للأقدم'),
    req('W22 [Owner] Bad status', 'GET', '/bookings?status=xyz', 'owner',
      '400: status must be one of: all, pending_provider, confirmed, upcoming, in_progress, completed, rated, provider_rejected, cancelled'),
    req('W23 [Owner] Bad sort', 'GET', '/bookings?sort=xyz', 'owner', '400: sort must be one of: created_desc, scheduled_asc, scheduled_desc'),
    req('W24 [Owner] Bad providerId', 'GET', '/bookings?providerId=abc', 'owner', '400: providerId must be a valid id'),
    req('W25 [Owner] Bad date', 'GET', '/bookings?from=2026-13-01', 'owner', '400: from must be a date written YYYY-MM-DD (Egypt time)'),
    req('W26 [Owner] from after to', 'GET', '/bookings?from={{dayToday}}&to={{dayMinus45}}', 'owner', '400: from must not be after to'),
    req('W27 [Owner] GET a completed booking', 'GET', '/bookings/{{bookingCompleted}}', 'owner',
      '200: commissionEntry فيها amount (بالسالب، 10% من السعر بالقرش) و balanceAfter و rate = 0.1، و patient.phoneMasked و provider.phoneMasked فيهم *، ومفيش عنوان خالص في الـ JSON'),
    req('W28 [Owner] GET a cancelled booking', 'GET', '/bookings/{{bookingCancelled}}', 'owner',
      '200: commissionEntry = null، و cancelledBy و cancelReason موجودين'),
    req('W29 [Owner] GET a bad id', 'GET', '/bookings/abc', 'owner', '400: Invalid _id: abc.'),
    req('W30 [Owner] GET an id that does not exist', 'GET', '/bookings/000000000000000000000000', 'owner', '404: No booking found with that ID'),
    req('W31 [Owner] GET dashboard (bookings section)', 'GET', '/dashboard', 'owner',
      '200: sections.bookings.open = { pending_provider: 2, confirmed: 2, upcoming: 2, in_progress: 1 }، و completedLast7Days و cancelledLast7Days و staleOpen'),
    req('W32 [No token] GET the overview report', 'GET', '/reports/overview', 'none', '401'),
    req('W33 [Omar] GET the overview (no reports permission)', 'GET', '/reports/overview', 'omar', '403: You do not have permission to perform this action'),
    req('W34 [Owner] Omar permissions = bookings only', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['bookings'], ...OWNER_PW },
    }),
    req('W35 [Omar] GET bookings (bookings permission)', 'GET', '/bookings', 'omar', '200'),
    req('W36 [Omar] GET the overview (bookings only)', 'GET', '/reports/overview', 'omar', '403: You do not have permission to perform this action'),
    req('W37 [Owner] Omar permissions back = balance, services', 'PATCH', '/staff/{{omarId}}/permissions', 'owner', '200', {
      body: { permissions: ['balance', 'services'], ...OWNER_PW },
    }),
    req('W38 [Owner] Overview (last 30 days by default)', 'GET', '/reports/overview', 'owner',
      '200: from و to (آخر 30 يوم بتوقيت مصر)، و bookings.byStatus فيها الثماني حالات ومجموعها = bookings.created، و money و people و catalog'),
    req('W39 [Owner] Overview of the last 45 days', 'GET', '/reports/overview?from={{dayMinus45}}&to={{dayToday}}', 'owner',
      '200: bookings.created = 24. احفظ money.commissionPiastres: لازم يساوي مجموع W40', {
        script: saveVar('overviewCommission', 'data.money.commissionPiastres', 200),
      }),
    req('W40 [Owner] Revenue by day (same range)', 'GET', '/reports/revenue?from={{dayMinus45}}&to={{dayToday}}&groupBy=day', 'owner',
      '200: series فيها كل يوم من غير فراغات (الأيام الفاضية أصفار)، و totals.commissionPiastres = money.commissionPiastres في W39 (الفحص الأول)'),
    req('W41 [Owner] Bookings by day (same range)', 'GET', '/reports/bookings?from={{dayMinus45}}&to={{dayToday}}&groupBy=day', 'owner',
      '200: مجموع total في كل الأيام = bookings.created في W39 (24)، وكل يوم byStatus فيه الثماني حالات'),
    req('W42 [Owner] Report with from after to', 'GET', '/reports/overview?from={{dayToday}}&to={{dayMinus45}}', 'owner', '400: from must not be after to'),
    req('W43 [Owner] Report over 366 days', 'GET', '/reports/overview?from={{dayMinus400}}&to={{dayToday}}', 'owner', '400: The range is at most 366 days'),
    req('W44 [Owner] groupBy=day over 92 days', 'GET', '/reports/bookings?from={{dayMinus100}}&to={{dayToday}}&groupBy=day', 'owner',
      '400: Use groupBy=month for ranges longer than 92 days'),
    req('W45 [Owner] groupBy=month over a long range', 'GET', '/reports/revenue?from={{dayMinus300}}&to={{dayToday}}&groupBy=month', 'owner',
      '200: series بالشهور (YYYY-MM) من غير فراغات'),
    req('W46 [Owner] Report with a bad date', 'GET', '/reports/overview?from=yesterday', 'owner', '400: from must be a date written YYYY-MM-DD (Egypt time)'),
    req('W47 [Owner] Overview of an empty range', 'GET', '/reports/overview?from=2020-01-01&to=2020-01-31', 'owner',
      '200 بأصفار مش error (الفحص التالت): created = 0 و commissionPiastres = 0'),
    req('W48 [Owner] Revenue of an empty range', 'GET', '/reports/revenue?from=2020-01-01&to=2020-01-31', 'owner', '200: 31 يوم كلهم أصفار'),
    req('W49 [Owner] Top 3 services', 'GET', '/reports/top-services?from={{dayMinus45}}&to={{dayToday}}&limit=3', 'owner',
      '200: 3 خدمات بالكتير، مترتبة بعدد الحجوزات المكتملة ثم valueEgp'),
    req('W50 [Owner] Top 3 providers', 'GET', '/reports/top-providers?from={{dayMinus45}}&to={{dayToday}}&limit=3', 'owner',
      '200: 3 providers بالكتير، كل واحد فيه fullName و bookings و valueEgp'),
    req('W51 [Owner] Top services with limit 21', 'GET', '/reports/top-services?limit=21', 'owner', '400: limit must be a whole number from 1 to 20'),
    req('W52 [Owner] Reconciliation after the bookings seed', 'GET', '/balance/reconciliation', 'owner',
      '200: ok = true (العمولات اتسجلت مع الرصيد في نفس الـ transaction)'),
  ], [
    'متابعة الحجوزات بس (قراية): الدفع كاش، وقواعد الإلغاء والاسترداد لسه متقررتش، فمفيش إلغاء ولا استرداد من الأدمن. والعنوان عمره ما بيظهر.',
    'التقارير قراية بس، ومفيش حاجة بتتكتب في سجل العمليات. التواريخ بتوقيت مصر (YYYY-MM-DD). فلوس الـ ledger بالقرش (Piastres)، وأسعار الحجوزات بالجنيه (Egp).',
    'الفحوص: (1) commissionPiastres في الـ overview = مجموع الـ revenue لنفس المدة. (2) byStatus مجموعها = created. (3) مدة فاضية بترجع أصفار مش error.',
  ].join('\n')),

  folder('Step 17 - Smoke test', [
    req('Z1 Health', 'GET', '/health', 'none', '200، و database = connected، و schemaVersion = 2'),
    req('Z2 [Owner] Login', 'POST', '/auth/login', 'none', '200 (والـ script بيكمّل خطوة الـ 2FA لوحده)', {
      body: OWNER_LOGIN,
      script: saveToken('ownerToken'),
    }),
    req('Z3 [Owner] Dashboard', 'GET', '/dashboard', 'owner', '200، وكل الأجزاء موجودة'),
    req('Z4 [Owner] Provider applications', 'GET', '/provider-applications', 'owner', '200'),
    req('Z5 [Owner] Professions', 'GET', '/professions', 'owner', '200'),
    req('Z6 [Owner] Patient verifications', 'GET', '/patient-verifications', 'owner', '200'),
    req('Z7 [Owner] Service catalog', 'GET', '/service-catalog', 'owner', '200'),
    req('Z8 [Owner] Service accesses', 'GET', '/service-accesses', 'owner', '200'),
    req('Z9 [Owner] Balances', 'GET', '/balance/providers', 'owner', '200'),
    req('Z10 [Owner] Ledger', 'GET', '/balance/ledger', 'owner', '200'),
    req('Z11 [Owner] Top-ups', 'GET', '/balance/top-ups', 'owner', '200'),
    req('Z12 [Owner] Commission', 'GET', '/commission', 'owner', '200'),
    req('Z13 [Owner] Bookings', 'GET', '/bookings', 'owner', '200'),
    req('Z14 [Owner] Reports overview', 'GET', '/reports/overview', 'owner', '200'),
  ], 'شغّل الفولدر ده بعد كل deploy: غيّر baseUrl لعنوان السيرفر (https://<admin-api-host>/api/v1) وكل الطلبات لازم ترجع 200.'),

  folder('Optional - Login rate limit (run LAST)', [
    req('44 Login random email - SEND 21 TIMES', 'POST', '/auth/login', 'none',
      'الطلب رقم 21 (أو قبله) يرجّع 429: Too many requests', {
        body: { email: '{{$randomEmail}}', password: 'wrong-pass' },
        note: 'كل مرة Postman بيحط إيميل عشوائي. بعد ما تخلّص، اكتب rs في ترمينال nodemon عشان العدّاد يتصفّر.',
      }),
  ]),
];

const collection = {
  info: {
    name: 'Tabibi Go Admin API',
    description: [
      'قبل ما تبدأ: افتح الـ Collection، وبعدين تاب Variables، واكتب ownerEmail و ownerPassword.',
      'لو فيه عمودين للقيمة، اكتبهم في Current value بس، عشان ما يترفعوش على حساب Postman.',
      '',
      'شغّل الطلبات بالترتيب من فوق لتحت. التوكنز والـ IDs بتتحفظ لوحدها.',
      'المتوقع من كل طلب مكتوب في الـ description بتاعه، و [Owner] / [Sara] / [Omar] في الاسم بيقولك مين بيبعته.',
      '',
      'لو أي طلب رجّع 429 Too many requests: اكتب rs في ترمينال nodemon (أو حط RATE_LIMIT_GLOBAL_MAX=2000 في .env لو بتشغّل فولدرات كتير ورا بعض).',
      'لو login رجّع 429 فيه locked: امسح lockedUntil من مستند الحساب في Compass.',
      '',
      'الـ access token بيعيش 5 دقايق بس. لو طلب رجّع 401 "access token has expired" أو "replaced by a newer one": شغّل Refresh بتاع نفس الشخص من فولدر 0 - Helpers.',
      'الـ session بتخلص بعد 15 دقيقة من غير استخدام للأونر والسوبر أدمن (30 للأدمن). ساعتها اعمل Login من نفس الفولدر.',
      '',
      'الأونر والسوبر أدمن (Sara) مجبرين على الـ 2FA. أي Login ليهم: الرد بيبقى الخطوة الأولى (mfaRequired)، والـ script بيكمّل الكود لوحده.',
      'أول Login خالص: الـ script بيفعّل الـ 2FA ويطبع المفتاح والـ recovery codes في Postman Console (Ctrl+Alt+C). ضيف المفتاح في Google Authenticator.',
      'كل كود بيشتغل مرة واحدة، فلو عملت أكتر من 2 login لنفس الشخص في نفس الـ 30 ثانية، الـ script بيستنى لوحده (هتشوف Waiting في الـ Console).',
    ].join('\n'),
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: items,
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000/api/v1', type: 'string' },
    // Omar's password changes in request 39, which updates this variable by itself
    { key: 'omarPassword', value: 'Omar-Pass-123456', type: 'string' },
    ...['ownerEmail', 'ownerPassword', 'ownerToken', 'ownerToken2', 'saraToken', 'omarToken', 'ownerId', 'saraId', 'omarId', 'otherSessionId', 'appId', 'appId2', 'appId3', 'draftAppId', 'docId1', 'docId2', 'docId3',
      'ownerRefresh', 'ownerRefresh2', 'saraRefresh', 'omarRefresh', 'oldOwnerToken', 'oldOwnerRefresh',
      'currentSessionId', 'saraSessionId', 'interviewId', 'examId', 'exam2Id',
      'soonDate', 'futureDate', 'futureDate2', 'pastDate', 'brokenToken',
      'mfaToken', 'totpCode', 'totpStep', 'lastTotpCode', 'recoveryCode1', 'recoveryCode2', 'oldRecoveryCode2',
      'ownerMfaSecret', 'ownerMfaLastStep', 'ownerRecoveryCodes', 'saraMfaSecret', 'saraMfaLastStep', 'saraRecoveryCodes',
      'omarMfaSecret', 'omarMfaLastStep', 'omarRecoveryCodes', 'hanaMfaSecret', 'hanaMfaLastStep', 'hanaRecoveryCodes',
      'hanaEmail', 'hanaId', 'hanaToken', 'hanaRefresh', 'profCode', 'newProfessionId', 'interviewId2', 'pvId1', 'pvId2', 'pvId3', 'pvId4', 'patientId', 'physioId', 'nurseId', 'catalogCode', 'catalogId', 'catalogCode2', 'catalogId2',
      'accessReady', 'accessExam', 'accessNew', 'accessNoExam', 'accessToRevoke', 'serviceExamId', 'serviceExamId2', 'accessAppId', 'woundCareId',
      'balP1', 'balP2', 'balP3', 'balP4', 'topup1', 'topup2', 'topup3', 'ledgerFrom', 'ledgerTo', 'directRef', 'adjRequestId',
      'bkProviderId', 'bkPatientId', 'bkCatalogId', 'bookingCompleted', 'bookingCancelled', 'overviewCommission',
      'dayToday', 'dayMinus45', 'dayMinus100', 'dayMinus300', 'dayMinus400'].map(
      (key) => ({ key, value: '', type: 'string' })
    ),
  ],
};

fs.writeFileSync(OUT, JSON.stringify(collection, null, 2), 'utf8');
console.log(OUT);
