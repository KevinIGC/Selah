(() => {
  const section = document.getElementById('novedades');
  if (!section || section.hidden) return;
  const form = section.querySelector('form');
  const open = section.dataset.signups === 'open';
  const { email, eligible, consent, website } = form.elements;
  const fields = form.querySelector('.updates-fields');
  const submit = form.querySelector('[type="submit"]');
  const feedback = document.getElementById('updates-status');
  const toggle = section.querySelector('.updates-language');
  const policy = section.querySelector('.updates-policy');
  const optOut = section.querySelector('.updates-optout');
  const translations = Array.from(section.querySelectorAll('[data-en]'), element => ({
    element, es: element.textContent, en: element.dataset.en
  }));
  const messages = {
    es: {
      email: email.placeholder,
      button: submit.querySelector('span').textContent,
      loading: 'Guardando…',
      invalid_email: 'Escribe un correo electrónico válido.',
      missing_eligibility: 'Confirma que tienes al menos 13 años y puedes suscribirte por tu cuenta. Si necesitas permiso, tu madre, padre o tutor puede usar su propio correo.',
      missing_consent: 'Marca la casilla para aceptar recibir novedades de Selah.',
      subscribed: '¡Ya eres parte de esta historia! Gracias por acompañarnos desde el comienzo.',
      already_subscribed: '¡Ya eres parte de esta historia! Este correo ya está suscrito.',
      inactive: 'No reactivamos suscripciones desde este formulario. Puedes contactarnos desde el aviso de privacidad.',
      unavailable: 'Las suscripciones aún no están disponibles. Vuelve pronto.',
      error: 'No pudimos confirmar tu suscripción. Inténtalo de nuevo en unos momentos.'
    },
    en: {
      email: 'Your email address',
      button: 'Count me in',
      loading: 'Saving…',
      invalid_email: 'Enter a valid email address.',
      missing_eligibility: 'Confirm that you’re at least 13 and can sign up on your own. If you need permission, a parent or guardian can use their own address.',
      missing_consent: 'Check the box to agree to receive updates from Selah.',
      subscribed: 'You’re part of this story! Thank you for being with us from the start.',
      already_subscribed: 'You’re already part of this story! This email is already subscribed.',
      inactive: 'This form cannot reactivate subscriptions. You can contact us through the email privacy notice.',
      unavailable: 'Subscriptions aren’t available yet. Please check back soon.',
      error: 'We couldn’t confirm your subscription. Please try again in a moment.'
    }
  };

  const requested = new URLSearchParams(location.search).get('lang');
  let language = ['es', 'en'].includes(requested) ? requested :
    (document.documentElement.lang.toLowerCase().split('-')[0] === 'en' ? 'en' : 'es');
  let state = '';

  function render() {
    const copy = messages[language];
    const busy = state === 'loading';
    fields.hidden = state === 'subscribed' || state === 'already_subscribed';
    fields.setAttribute('aria-busy', String(busy));
    email.disabled = eligible.disabled = consent.disabled = submit.disabled = toggle.disabled = busy;
    submit.querySelector('span').textContent = busy ? copy.loading : copy.button;
    feedback.textContent = copy[state] || '';
    for (const [input, error, hint] of [
      [email, 'invalid_email'], [eligible, 'missing_eligibility', 'updates-guidance'],
      [consent, 'missing_consent', 'updates-privacy']
    ]) {
      const invalid = state === error;
      const descriptions = hint ? [hint] : [];
      if (invalid) descriptions.unshift(feedback.id);
      input.setAttribute('aria-invalid', String(invalid));
      if (descriptions.length) input.setAttribute('aria-describedby', descriptions.join(' '));
      else input.removeAttribute('aria-describedby');
    }
  }

  function localize() {
    section.lang = language;
    for (const item of translations) item.element.textContent = item[language];
    policy.hash = language === 'es' ? 'novedades' : 'email-updates';
    optOut.search = '?subject=' + encodeURIComponent(language === 'es' ? 'Baja de novedades' : 'Unsubscribe from Selah updates');
    email.placeholder = messages[language].email;
    email.setAttribute('aria-label', email.placeholder);
    const label = toggle.querySelector('span');
    label.lang = language === 'es' ? 'en' : 'es';
    label.textContent = language === 'es' ? 'English' : 'Español';
    render();
  }

  // Keep the same ASCII dot-atom and domain rules as SelahEmail.gs.
  function validEmail(value) {
    const [local, domain, extra] = value.split('@');
    return value.length <= 254 && local.length <= 64 && !!domain && extra === undefined &&
      !/^[=+\-]/.test(local) && !local.includes('..') && !local.startsWith('.') && !local.endsWith('.') &&
      /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain);
  }

  async function subscribe(address) {
    if (typeof postSelahEmail !== 'function') return 'unavailable';
    const result = await postSelahEmail({
      email: address, eligible: String(eligible.checked), consent: String(consent.checked), language,
      website: website.value, elapsed: String(Math.floor(performance.now()))
    });
    if (result?.ok === false && result.status === 'paused') return 'unavailable';
    if (result?.ok === true && ['subscribed', 'already_subscribed'].includes(result.status)) return result.status;
    if (result?.ok === false && ['invalid_email', 'missing_eligibility', 'missing_consent', 'inactive'].includes(result.status)) return result.status;
    return 'error';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!open || state === 'loading' || fields.hidden) return;
    const address = email.value.trim().toLowerCase();
    if (!validEmail(address)) state = 'invalid_email';
    else if (!eligible.checked) state = 'missing_eligibility';
    else if (!consent.checked) state = 'missing_consent';
    else {
      state = 'loading';
      render();
      state = await subscribe(address);
    }
    render();
    if (fields.hidden) form.reset();
    if (state === 'invalid_email') email.focus();
    else if (state === 'missing_eligibility') eligible.focus();
    else if (state === 'missing_consent') consent.focus();
    else feedback.focus({ preventScroll: true });
  });

  form.addEventListener('input', () => {
    if (!state || state === 'loading' || fields.hidden) return;
    state = '';
    render();
  });
  toggle.addEventListener('click', () => {
    language = language === 'es' ? 'en' : 'es';
    localize();
  });
  localize();
  toggle.hidden = false;
  form.hidden = section.querySelector('.updates-details').hidden = !open;
})();
