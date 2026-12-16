(() => {
  const section = document.getElementById('novedades');
  if (!section || section.hidden) return;
  const form = section.querySelector('form');
  const { email, consent } = form.elements;
  const fields = form.querySelector('.updates-fields');
  const paused = section.querySelector('#updates-paused');
  const details = section.querySelector('#updates-privacy');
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
      missing_consent: 'Marca la casilla para aceptar recibir novedades de Selah.',
      processed: 'Gracias. Procesamos tu solicitud. Si el correo es nuevo, recibirá novedades. Las preferencias anteriores se conservan, incluidas las bajas.',
      error: 'No pudimos confirmar tu suscripción. Inténtalo de nuevo en unos momentos.'
    },
    en: {
      email: 'Your email address',
      button: 'Subscribe',
      loading: 'Saving…',
      invalid_email: 'Enter a valid email address.',
      missing_consent: 'Check the box to agree to receive updates from Selah.',
      processed: 'Thank you. We processed your request. New addresses will receive updates. Existing preferences, including opt-outs, stay unchanged.',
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
    fields.hidden = state === 'processed';
    fields.setAttribute('aria-busy', String(busy));
    submit.disabled = toggle.disabled = email.disabled = consent.disabled = busy;
    submit.querySelector('span').textContent = busy ? copy.loading : copy.button;
    feedback.textContent = copy[state] || '';
    for (const [input, error, hint] of [
      [email, 'invalid_email'],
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
    if (typeof postSelahEmail !== 'function') return 'error';
    const result = await postSelahEmail({
      email: address, consent: String(consent.checked), language,
      elapsed: String(Math.floor(performance.now()))
    });
    if (result?.ok === true && result.status === 'processed') return result.status;
    if (result?.ok === false && ['invalid_email', 'missing_consent', 'paused'].includes(result.status)) return result.status;
    return 'error';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fields.disabled || state === 'loading' || fields.hidden) return;
    const address = email.value.trim().toLowerCase();
    if (!validEmail(address)) state = 'invalid_email';
    else if (!consent.checked) state = 'missing_consent';
    else {
      state = 'loading';
      render();
      state = await subscribe(address);
      if (state === 'paused') {
        fields.disabled = true;
        form.reset();
        paused.hidden = false;
        details.hidden = true;
        state = '';
      }
    }
    render();
    if (fields.hidden) form.reset();
    if (state === 'invalid_email') email.focus();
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
  // Never send an address until the deployed handler reports that signups are open.
  async function initialize() {
    const notice = await loadSelahNotice();
    if (!notice) return;
    paused.hidden = true;
    details.hidden = false;
    fields.disabled = false;
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      initialize();
    }, { rootMargin: '600px' });
    observer.observe(section);
  } else {
    initialize();
  }
})();
