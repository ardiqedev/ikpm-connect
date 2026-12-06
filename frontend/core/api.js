function hasApiUrl() {
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(appConfig.apiUrl.trim());
}

async function requestApi(action, data) {
  if (!hasApiUrl()) throw new Error('Invalid API URL');

  const response = await fetch(appConfig.apiUrl.trim(), {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify({ action, data }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
