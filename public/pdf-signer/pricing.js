const $ = (id) => document.getElementById(id);

function notice(message, tone = 'info') {
  $('notice').hidden = !message;
  $('notice').textContent = message || '';
  $('notice').dataset.tone = tone;
}

async function api(path, body) {
  const response = await fetch(`/api/pdf-signer${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

function email() {
  const value = $('email').value.trim();
  if (!value) throw new Error('Enter your email first.');
  localStorage.setItem('pdfSigner.billingEmail', value);
  return value;
}

async function refresh() {
  try {
    const catalog = await api('/billing/catalog');
    $('lifetime-left').textContent = `${catalog.lifetimeSeatsLeft} of ${catalog.lifetimeSeatLimit} lifetime spots left.`;
    for (const button of document.querySelectorAll('[data-product]')) {
      button.disabled = !catalog.billingReady || (button.dataset.product === 'premium_lifetime' && catalog.lifetimeSeatsLeft <= 0);
    }
    $('portal').disabled = !catalog.billingReady;
    $('donate').disabled = !catalog.donationReady;
    if (catalog.donationMinCents) {
      $('donation').min = (catalog.donationMinCents / 100).toFixed(2);
      $('donation-min').textContent = `Minimum donation: $${(catalog.donationMinCents / 100).toFixed(2)}.`;
    }
    if (!catalog.billingReady) notice('Checkout stays off until Stripe is configured. Prices above are the planned amounts.');
  } catch {
    notice('Live checkout is not available on this copy yet. The prices on this page are the planned amounts.');
  }
  const saved = localStorage.getItem('pdfSigner.billingEmail');
  if (saved) {
    $('email').value = saved;
    try {
      const status = await api('/billing/entitlement', { email: saved });
      $('entitlement').textContent = status.premium
        ? `Premium is active for ${status.email}.`
        : `${status.remaining} free hosted requests left this month for ${status.email}.`;
    } catch {
      /* catalog already reported availability */
    }
  }
}

for (const button of document.querySelectorAll('[data-product]')) {
  button.addEventListener('click', async () => {
    try {
      const session = await api('/billing/checkout', { email: email(), productId: button.dataset.product });
      location.assign(session.url);
    } catch (error) {
      notice(error.message, 'error');
    }
  });
}

$('portal').addEventListener('click', async () => {
  try {
    const session = await api('/billing/portal', { email: email() });
    location.assign(session.url);
  } catch (error) {
    notice(error.message, 'error');
  }
});

$('donate').addEventListener('click', async () => {
  try {
    const amountCents = Math.round(Number($('donation').value) * 100);
    const session = await api('/donations/checkout', { email: email(), amountCents });
    location.assign(session.url);
  } catch (error) {
    notice(error.message, 'error');
  }
});

refresh();
