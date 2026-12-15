(() => {
  const panel = document.getElementById('analytics');
  if (!panel) return;
  const key = 'selah.analytics.v1';
  const english = new URLSearchParams(location.search).get('lang') === 'en';
  const copy = english ? {
    title: 'Analytics preferences',
    description: 'With your permission, Microsoft Clarity uses cookies, heatmaps and session recordings to help us improve this site. This choice is optional and saved in this browser. You can change it here anytime.',
    yes: 'Allow analytics', no: 'Decline analytics',
    on: 'Analytics allowed', off: 'Analytics off',
    error: 'We couldn’t save this choice. Analytics will stay off.'
  } : {
    title: 'Preferencias de análisis',
    description: 'Con tu permiso, Microsoft Clarity usa cookies, mapas de calor y grabaciones de sesiones para ayudarnos a mejorar el sitio. Tu elección es opcional y se guarda en este navegador. Puedes cambiarla aquí en cualquier momento.',
    yes: 'Permitir análisis', no: 'Rechazar análisis',
    on: 'Análisis permitido', off: 'Análisis desactivado',
    error: 'No pudimos guardar tu elección. El análisis seguirá desactivado.'
  };
  panel.lang = english ? 'en' : 'es';
  panel.querySelector('summary').textContent = copy.title;
  panel.querySelector('p').textContent = copy.description;
  const indicator = panel.querySelector('output');
  const allow = panel.querySelector('[data-allow]');
  const decline = panel.querySelector('[data-decline]');
  allow.textContent = copy.yes;
  decline.textContent = copy.no;
  let started = false;
  function read() {
    try { return localStorage.getItem(key) === 'allow'; }
    catch { return false; }
  }
  function signal(value) {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: value });
  }
  function sync() {
    const enabled = read();
    indicator.textContent = enabled ? copy.on : copy.off;
    if (!enabled) {
      // Remove first-party cookies left by the old site, even on a first visit here.
      for (const name of ['_clck', '_clsk']) {
        if (!document.cookie.split(';').some(c => c.trim().startsWith(name + '='))) continue;
        const clear = name + '=; Max-Age=0; Path=/';
        document.cookie = clear;
        if (location.hostname === 'selahunidos.com') document.cookie = clear + '; Domain=selahunidos.com';
      }
      if (started) {
        signal('denied');
        location.reload();
      }
      return;
    }
    // Keep session recording away from the whole page that accepts email addresses.
    if (started || document.querySelector('#novedades[data-signups="open"]')) return;
    started = true;
    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    signal('granted');
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.clarity.ms/tag/zh9fbumaih';
    document.head.appendChild(tag);
  }
  function choose(choice) {
    try { localStorage.setItem(key, choice); }
    catch {
      if (started) {
        try { localStorage.removeItem(key); } catch {}
        signal('denied');
        location.reload();
      }
      indicator.textContent = copy.error;
      return;
    }
    sync();
  }
  allow.addEventListener('click', () => choose('allow'));
  decline.addEventListener('click', () => choose('deny'));
  window.addEventListener('storage', e => { if (!e.key || e.key === key) sync(); });
  window.addEventListener('pageshow', sync);
  panel.hidden = false;
  if (location.hash === '#analytics') panel.open = true;
  sync();
})();
