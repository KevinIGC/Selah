(() => {
  // The fragment stays out of HTTP requests. Clear it from the address bar immediately.
  const token = location.hash.slice(1);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  const english = new URLSearchParams(location.search).get('lang') === 'en';
  const copy = english ? {
    title: 'Unsubscribe',
    prompt: 'Confirm to stop receiving Selah updates. Your app account won’t change.',
    button: 'Confirm unsubscribe',
    busy: 'Unsubscribing…',
    done: 'You’re unsubscribed. You won’t receive further Selah updates.',
    invalid: 'This link is missing or invalid. Reopen the link in your email or contact us below.',
    error: 'We couldn’t confirm your request. Try again or email us below.',
    retry: 'Try again'
  } : {
    title: 'Cancelar suscripción',
    prompt: 'Confirma para dejar de recibir novedades de Selah. Tu cuenta de la app seguirá igual.',
    button: 'Confirmar baja',
    busy: 'Procesando la baja…',
    done: 'Tu suscripción está cancelada. Ya no recibirás novedades de Selah.',
    invalid: 'El enlace está incompleto o no es válido. Ábrelo de nuevo desde tu correo o escríbenos.',
    error: 'No pudimos confirmar la baja. Inténtalo de nuevo o escríbenos.',
    retry: 'Volver a intentar'
  };
  const message = document.getElementById('message');
  const button = document.getElementById('confirm');
  document.documentElement.lang = english ? 'en' : 'es';
  document.title = copy.title + ' — Selah';
  document.querySelector('h1').textContent = copy.title;
  if (english) {
    document.getElementById('support').search = '?subject=Unsubscribe%20from%20Selah%20updates';
    const privacy = document.getElementById('privacy');
    privacy.hash = 'email-updates';
    privacy.textContent = 'Privacy';
  }
  if (!/^v1\.[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/.test(token)) {
    message.textContent = copy.invalid;
    return;
  }
  message.textContent = copy.prompt;
  button.textContent = copy.button;
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (button.disabled || button.hidden) return;
    button.disabled = true;
    button.textContent = copy.busy;
    const result = typeof postSelahEmail === 'function'
      ? await postSelahEmail({ action: 'unsubscribe', token }) : null;
    if (result?.ok === true && result.status === 'unsubscribed') {
      message.textContent = copy.done;
      button.hidden = true;
    } else if (result?.ok === false && result.status === 'invalid_link') {
      message.textContent = copy.invalid;
      button.hidden = true;
    } else {
      message.textContent = copy.error;
      button.textContent = copy.retry;
      button.disabled = false;
    }
  });
})();
