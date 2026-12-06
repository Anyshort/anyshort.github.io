(() => {
  const endpoint = document.currentScript.dataset.endpoint;
  const root = document.documentElement.dataset;
  const available = root.visitAllowed === 'true';
  const params = new URLSearchParams(location.search);
  const storageKey = 'anyshort-meta-consent-v1';
  let consent = '';
  let pageSent = false;
  let pixelStarted = false;

  function post(type, flags, placement = '') {
    let referrer = '';
    try { referrer = new URL(document.referrer).hostname; } catch {}
    const payload = {
      type, placement, available, device: root.visitDevice,
      referrer, channel: params.get('utm_source')?.slice(0, 100), campaign: params.get('utm_campaign')?.slice(0, 100),
      ...flags,
    };
    void fetch(endpoint, {
      method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(payload),
    }).catch(() => {});
  }

  function initPixel(ids) {
    if (!window.fbq) {
      const queue = (...args) => {
        if (queue.callMethod) queue.callMethod(...args);
        else queue.queue.push(args);
      };
      Object.assign(queue, { queue: [], push: queue, loaded: true, version: '2.0' });
      window.fbq = queue;
      window._fbq ||= queue;
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.append(script);
    }
    window.fbq('consent', 'grant');
    if (pixelStarted) return;
    for (const id of ids) {
      window.fbq('set', 'autoConfig', false, id);
      window.fbq('init', id);
    }
    pixelStarted = true;
  }

  function cookie(name) {
    const found = document.cookie.split('; ').find((value) => value.startsWith(name + '='));
    return found?.slice(name.length + 1);
  }

  function conversion(config, type, placement) {
    if (!available || consent !== 'yes' || !config.pixelIds.length) return;
    if (type === 'view' && pageSent) return;
    if (type === 'view') pageSent = true;
    initPixel(config.pixelIds);
    const id = crypto.randomUUID();
    const names = type === 'view' ? ['PageView', ...(config.viewContent ? ['ViewContent'] : [])]
      : [...(config.downloadClick ? ['DownloadClick'] : []), ...config.customEvents];
    for (const name of names) {
      const method = ['PageView', 'ViewContent'].includes(name) ? 'track' : 'trackCustom';
      window.fbq(method, name, {}, { eventID: id + '_' + name });
    }
    if (config.capi && names.length) {
      const clickId = params.get('fbclid');
      const fbc = cookie('_fbc') || (/^[\w-]{1,300}$/.test(clickId || '') ? 'fb.1.' + Date.now() + '.' + clickId : undefined);
      post(type, { marketing: true, id, fbp: cookie('_fbp'), fbc }, placement);
    }
  }

  function configureConsent(config) {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (value && value.expires > Date.now()) consent = value.choice;
    } catch {}

    const template = document.querySelector('#advertising-controls');
    const fragment = template.content.cloneNode(true);
    const panel = fragment.querySelector('.advertising-panel');
    const options = fragment.querySelector('.advertising-options');
    function choose(choice) {
      consent = choice;
      try { localStorage.setItem(storageKey, JSON.stringify({ choice, expires: Date.now() + 180 * 86400000 })); } catch {}
      panel.hidden = true;
      if (choice === 'yes') conversion(config, 'view');
      else if (pixelStarted) window.fbq('consent', 'revoke');
    }
    fragment.querySelector('[data-choice="yes"]').addEventListener('click', () => choose('yes'));
    fragment.querySelector('[data-choice="no"]').addEventListener('click', () => choose('no'));
    options.addEventListener('click', () => { panel.hidden = !panel.hidden; });
    panel.hidden = consent === 'yes' || consent === 'no';
    document.querySelector('main').append(options);
    document.body.append(panel);
    if (consent === 'yes') conversion(config, 'view');
  }

  async function start() {
    const result = await fetch(endpoint, { credentials: 'omit', mode: 'cors' });
    if (!result.ok) return;
    const config = await result.json();
    if (config.logging) post('view', { log: true });
    if (!available) return;
    if (config.pixelIds.length) configureConsent(config);
    if (!config.logging && !config.pixelIds.length) return;
    document.addEventListener('click', (event) => {
      const link = event.target.closest?.('a.cover-link, a.tile, a#download');
      if (!link) return;
      const placement = link.id === 'download' ? 'button' : link.classList.contains('cover-link') ? 'cover' : 'poster';
      if (config.logging) post('click', { log: true }, placement);
      conversion(config, 'click', placement);
    }, { capture: true });
  }
  void start().catch(() => {});
})();
