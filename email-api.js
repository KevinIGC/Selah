// Only the public deployment URL belongs here. Google holds the Sheet ID and signing key.
async function postSelahEmail(fields) {
  const endpoint = 'https://script.google.com/macros/s/AKfycbyQ7UXJX1exfwnWafH6MVsjCNiyrgxBwCT1p8tp2nQPjJq9_M5Xg4Oud7smsztW-e_48A/exec';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    // A simple form POST avoids a preflight. Google redirects to a readable JSON response.
    const response = await fetch(endpoint, {
      method: 'POST', mode: 'cors', credentials: 'omit', redirect: 'follow',
      referrerPolicy: 'no-referrer', signal: controller.signal,
      body: new URLSearchParams(fields)
    });
    if (response.ok && /^application\/json\b/i.test(response.headers.get('Content-Type'))) {
      return await response.json();
    }
  } catch {
    // A timeout or blocked response leaves the outcome unknown.
  } finally {
    clearTimeout(timeout);
  }
  return null;
}
