const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionButton = document.querySelector('.motion');
const menu = document.querySelector('.menu-toggle');

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
}

if (menu) {
  menu.hidden = false;
  menu.addEventListener('click', event => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    setMenu(opening);
    if (opening && event.detail === 0) document.querySelector('#main-nav a').focus();
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
}

if (motionButton) {
  motionButton.hidden = false;
  motionButton.addEventListener('click', () => {
    const paused = document.body.classList.toggle('is-still');
    motionButton.setAttribute('aria-label', paused ? 'Reanudar animaciones' : 'Pausar animaciones');
  });
}

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('entering');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .08 });
  document.querySelectorAll('[data-reveal]').forEach(section => reveal.observe(section));
}

// Local visual reaction only. No counts or activity are sent to the service.
const heart = document.querySelector('.reaction');
if (heart) {
  heart.hidden = false;
  heart.addEventListener('click', () => {
    const still = reducedMotion.matches || document.body.classList.contains('is-still');
    const icon = heart.querySelector('svg');
    if (still || !icon.animate) {
      heart.classList.toggle('highlighted');
      return;
    }
    icon.animate({ scale: [1, .78, 1.24, 1] }, { duration: 460 });
    for (let i = 0; i < 6; i++) {
      const particle = document.createElement('i');
      particle.setAttribute('aria-hidden', 'true');
      particle.textContent = '♥';
      heart.append(particle);
      const x = (i - 2.5) * 30;
      const y = -70 - Math.random() * 78;
      const flight = particle.animate([
        { transform: 'scale(.3)', opacity: 0 },
        { opacity: 1, offset: .25 },
        { transform: `translate(${x}px, ${y}px) rotate(${x}deg) scale(1.2)`, opacity: 0 }
      ], { duration: 950, delay: i * 35, easing: 'ease-out' });
      flight.onfinish = () => particle.remove();
    }
  });
}

// Preview links open the media itself if the browser lacks dialog support.
const tour = document.querySelector('.tour');
if (tour?.showModal) {
  const steps = [...tour.querySelectorAll('[data-step]')];
  const views = tour.querySelectorAll('[data-view]');
  const play = tour.querySelector('.autoplay');
  const expand = tour.querySelector('.expand');
  const errorMessage = tour.querySelector('.video-error');
  const count = tour.querySelector('.step-count');
  let index = 0;
  let video;
  let guided;
  let playing = false;
  let timer;
  let touchStart;

  function pause() {
    clearTimeout(timer);
    video?.pause();
    playing = false;
    play.setAttribute('aria-label', video && !guided ? 'Reproducir video' : 'Reproducir demo');
    play.classList.remove('playing');
  }

  function resetMedia() {
    pause();
    steps[index].style.removeProperty('--played');
    if (video?.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    video = null;
    errorMessage.hidden = true;
  }

  function advance() {
    if (!playing || !tour.open) return;
    if (guided && index < steps.length - 1) show(index + 1, true);
    else pause();
  }

  async function resume() {
    playing = true;
    play.setAttribute('aria-label', guided ? 'Pausar demo' : 'Pausar video');
    play.classList.add('playing');
    if (!video) {
      timer = setTimeout(advance, 5500);
      return;
    }

    // Assign only the requested source. Pausing keeps the current frame.
    const clip = video;
    errorMessage.hidden = true;
    if (!clip.hasAttribute('src') || clip.error) clip.src = clip.dataset.src;
    clip.muted = true;
    try {
      await clip.play();
    } catch (error) {
      if (clip !== video || error.name === 'AbortError') return;
      pause();
      errorMessage.hidden = error.name === 'NotAllowedError';
    }
  }

  function show(position, start) {
    resetMedia();
    index = (position + steps.length) % steps.length;
    const current = steps[index];
    steps.forEach(step => step.removeAttribute('aria-current'));
    current.setAttribute('aria-current', 'step');
    count.textContent = (index + 1) + ' / ' + steps.length;
    views.forEach(view => {
      view.hidden = view.dataset.view !== current.dataset.step;
    });
    const media = tour.querySelector('.screen [data-view]:not([hidden])');
    video = media.matches('video') ? media : null;
    expand.href = video ? video.dataset.src : media.src;

    if (start && (video || (guided && index < steps.length - 1))) resume();
    else pause();
  }

  function goTo(position) {
    show(position, playing);
  }

  document.querySelectorAll('[data-tour]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      guided = link.hasAttribute('data-play');
      const manual = reducedMotion.matches || document.body.classList.contains('is-still');
      tour.showModal();
      tour.scrollTop = 0;
      show(steps.findIndex(step => step.dataset.step === link.dataset.tour), !manual);
    });
  });

  tour.querySelectorAll('video').forEach(clip => {
    clip.addEventListener('timeupdate', () => {
      if (clip !== video || !clip.duration) return;
      steps[index].style.setProperty('--played', (100 * clip.currentTime / clip.duration) + '%');
    });
    clip.addEventListener('ended', () => {
      if (clip === video) advance();
    });
    clip.addEventListener('error', () => {
      if (clip !== video || !clip.error) return;
      pause();
      errorMessage.hidden = false;
    });
  });
  play.addEventListener('click', () => {
    if (playing) return pause();
    if (!video) guided = true;
    if (index === steps.length - 1) show(0, true);
    else resume();
  });
  expand.addEventListener('click', pause);
  steps.forEach((step, i) => step.addEventListener('click', () => goTo(i)));
  tour.querySelector('.previous').addEventListener('click', () => goTo(index - 1));
  tour.querySelector('.next').addEventListener('click', () => goTo(index + 1));
  tour.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') goTo(index - 1);
    if (event.key === 'ArrowRight') goTo(index + 1);
  });
  tour.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  tour.addEventListener('touchend', event => {
    if (!touchStart) return;
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) goTo(index - Math.sign(dx));
    touchStart = null;
  });
  tour.querySelector('.close').addEventListener('click', () => tour.close());
  tour.addEventListener('click', event => {
    if (event.target === tour) tour.close();
  });
  tour.addEventListener('close', resetMedia);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  reducedMotion.addEventListener('change', pause);
}

const status = document.getElementById('share-status');
let statusTimer;
async function shareSelah(event) {
  event.preventDefault();
  const url = document.querySelector('link[rel="canonical"]').href;
  const text = document.querySelector('meta[property="og:description"]').content;
  clearTimeout(statusTimer);
  status.textContent = '';
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, text, url });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = 'Enlace de Selah copiado.';
    statusTimer = setTimeout(() => { status.textContent = ''; }, 3500);
  } catch {
    status.textContent = url;
    statusTimer = setTimeout(() => { status.textContent = ''; }, 15000);
  }
}

document.querySelectorAll('[data-share]').forEach(control => {
  control.hidden = false;
  control.addEventListener('click', shareSelah);
});

// Only the public homepage may request impressions, never local or preview builds.
const banner = document.querySelector('.site-banner');
if (banner && location.origin === 'https://selahunidos.com') {
  const unit = banner.querySelector('ins');
  if (/^\d+$/.test(unit.dataset.adSlot) && matchMedia('(min-width: 320px)').matches) {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + unit.dataset.adClient;
    script.onload = () => {
      banner.hidden = false;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        banner.hidden = true;
      }
    };
    document.head.appendChild(script);
  }
}
