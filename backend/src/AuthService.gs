const sessionLifetimeMs_ = 90 * 24 * 60 * 60 * 1000;
const renewalThresholdMs_ = 60 * 24 * 60 * 60 * 1000;

function signInAccount_(spreadsheet, data) {
  const username = typeof data?.username === 'string' ? data.username.trim().toLowerCase() : '';
  const password = data?.password;
  if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username) || typeof password !== 'string' ||
      !password || password.length > 72 || password.includes('\u0000') || globalThis.bcrypt.truncates(password)) {
    return { ok: false, error: 'INVALID_CREDENTIALS' };
  }

  const now = Date.now();
  const cache = CacheService.getScriptCache();
  const globalKey = 'auth:all:' + Math.floor(now / 60000);
  const accountKey = 'auth:user:' + sessionDigest_(username) + ':' + Math.floor(now / 900000);
  const globalCount = Number(cache.get(globalKey) || 0);
  const accountCount = Number(cache.get(accountKey) || 0);
  if (globalCount >= 25 || accountCount >= 5) return { ok: false, error: 'LOGIN_LIMIT' };
  cache.put(globalKey, String(globalCount + 1), 120);
  cache.put(accountKey, String(accountCount + 1), 900);

  const account = findSessionAccount_(spreadsheet, 'username', username);
  if (!account?.account_id || account.status !== 'ACTIVE' ||
      !/^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/.test(account.password_hash) ||
      !globalThis.bcrypt.compareSync(password, account.password_hash)) {
    return { ok: false, error: 'INVALID_CREDENTIALS' };
  }

  cache.remove(accountKey);
  const token = sessionHex_(accountRandomBytes_(32));
  const expiresAt = new Date(now + sessionLifetimeMs_).toISOString();
  insertAccountSession_(spreadsheet, sessionDigest_(token), account.account_id, expiresAt);
  return { ok: true, token, username: account.username, role: account.role, expiresAt,
    hasProfile: hasAccountProfile_(spreadsheet, account) };
}

function checkAccountSession_(spreadsheet, token, logout) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return { ok: false, error: 'SESSION_INVALID' };
  const session = findAccountSession_(spreadsheet, sessionDigest_(token));
  if (logout) {
    if (session) {
      session.sheet.deleteRow(session.row);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  }
  if (!session) return { ok: false, error: 'SESSION_INVALID' };

  const now = Date.now();
  const expiry = Date.parse(session.expiresAt);
  const account = findSessionAccount_(spreadsheet, 'account_id', session.accountId);
  if (!Number.isFinite(expiry) || expiry <= now || account?.status !== 'ACTIVE') {
    session.sheet.deleteRow(session.row);
    SpreadsheetApp.flush();
    return { ok: false, error: 'SESSION_INVALID' };
  }

  if (expiry - now < renewalThresholdMs_) {
    session.expiresAt = new Date(now + sessionLifetimeMs_).toISOString();
    session.sheet.getRange(session.row, 3).setValue(session.expiresAt);
    SpreadsheetApp.flush();
  }
  return { ok: true, username: account.username, role: account.role, expiresAt: session.expiresAt,
    hasProfile: hasAccountProfile_(spreadsheet, account) };
}

function sessionDigest_(value) {
  return sessionHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value));
}

function findAuthenticatedAccount_(spreadsheet, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = findAccountSession_(spreadsheet, sessionDigest_(token));
  if (!session || !(Date.parse(session.expiresAt) > Date.now())) return null;
  const account = findSessionAccount_(spreadsheet, 'account_id', session.accountId);
  return account?.status === 'ACTIVE' ? account : null;
}

function hasAccountProfile_(spreadsheet, account) {
  if (!account.member_id) return false;
  const sheet = spreadsheet.getSheetByName('MEMBERS');
  if (!sheet || sheet.getLastRow() < 2) return false;
  const [headers] = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues();
  const memberColumn = headers.indexOf('member_id') + 1;
  if (!memberColumn) return false;
  const ids = sheet.getRange(2, memberColumn, sheet.getLastRow() - 1, 1).getDisplayValues();
  return ids.filter(([id]) => id === account.member_id).length === 1;
}

function sessionHex_(bytes) {
  return Array.from(bytes, byte => (byte & 255).toString(16).padStart(2, '0')).join('');
}
