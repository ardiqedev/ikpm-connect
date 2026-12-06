function createAccountRecord_(spreadsheet, data) {
  const username = typeof data?.username === 'string' ? data.username.trim().toLowerCase() : '';
  const password = data?.password;
  if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username)) {
    return { ok: false, error: 'INVALID_USERNAME' };
  }
  if (typeof password !== 'string' || password.length > 72 || [...password].length < 8 ||
      !password.trim() || password.includes('\u0000') || globalThis.bcrypt.truncates(password)) {
    return { ok: false, error: 'INVALID_PASSWORD' };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, error: 'ACCOUNT_BUSY' };
  try {
    const cache = CacheService.getScriptCache();
    const key = 'account-creates:' + Math.floor(Date.now() / 60000);
    const requests = Number(cache.get(key) || 0);
    if (requests >= 12) return { ok: false, error: 'ACCOUNT_BUSY' };
    cache.put(key, String(requests + 1), 120);

    const sheet = getAccountsSheet_(spreadsheet);
    if (accountUsernameExists_(sheet, username)) return { ok: false, error: 'USERNAME_TAKEN' };

    globalThis.bcrypt.setRandomFallback(accountRandomBytes_);
    const passwordHash = globalThis.bcrypt.hashSync(password, 12);
    const now = new Date().toISOString();
    appendAccount_(sheet, {
      account_id: 'ACC-' + Utilities.getUuid(),
      username,
      password_hash: passwordHash,
      member_id: '',
      role: 'ANGGOTA',
      status: 'ACTIVE',
      created_at: now,
      updated_at: now,
    });
    return { ok: true, username };
  } finally {
    lock.releaseLock();
  }
}

function accountRandomBytes_(length) {
  let hex = '';
  while (hex.length < length * 2) {
    const uuid = Utilities.getUuid().replace(/-/g, '');
    // Skip the fixed version nibble and the constrained variant nibble.
    hex += uuid.slice(0, 12) + uuid.slice(13, 16) + uuid.slice(17);
  }
  return Array.from({ length }, (_, index) => parseInt(hex.slice(index * 2, index * 2 + 2), 16));
}
