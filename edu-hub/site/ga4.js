// LAUNCH-L02 / FUNNEL-05 D4: GA4 adapter for the measure.js dispatcher.
// It forwards only events that measure.js already validated (enum props, public
// routes, DNT/GPC respected). It never reads page content, form values, storage,
// titles or private URLs, and it loads nothing when measure.js is disabled.
(() => {
  'use strict';
  const MEASUREMENT_ID = 'G-MDHX4CRM1E';  // Owner-provided GA4 ID, e.g. G-ABC123DEF4. Empty = adapter off.
  const HOST = 'wordtreegarden.com';  // Only the production site reports; previews and local tests stay inert.
  const OPT_OUT_KEY = 'wtg-analytics-optout';  // Set by the switch on /privacy/ (analytics-choice.js).
  const track = window.wtgTrack;
  const chosenOff = () => {
    // The only storage read here: this one per-browser choice, never page or family data.
    // Fail closed when storage cannot be read so a saved opt-out is never bypassed.
    try { return window.localStorage.getItem(OPT_OUT_KEY) === '1'; } catch (_) { return true; }
  };
  if (location.hostname !== HOST || !/^G-[A-Z0-9]{6,12}$/.test(MEASUREMENT_ID) || !track || track.enabled !== true || window.__wtgGa4 || chosenOff()) return;
  Object.defineProperty(window, '__wtgGa4', {value: true});

  // Only the public pathname plus UTM values that measure.js accepted on this pageview.
  const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  const pageLocation = (event) => {
    const query = new URLSearchParams();
    for (const key of UTM_KEYS) if (event.props[key]) query.set(key, event.props[key]);
    const qs = query.toString();
    return location.origin + event.path + (qs ? '?' + qs : '');
  };
  let referrer = '';
  try {
    const ref = new URL(document.referrer);
    if (ref.origin !== location.origin && /^https?:$/.test(ref.protocol)) referrer = ref.origin + '/';
  } catch (_) {}

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('consent', 'default', {ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted'});
  gtag('set', {allow_google_signals: false, allow_ad_personalization_signals: false});
  gtag('js', new Date());

  let configured = false;
  let stopped = false;
  function forward(event) {
    if (stopped || !event || typeof event.name !== 'string' || event.path !== location.pathname) return;
    if (event.name === 'pageview') {
      const loc = pageLocation(event);
      // `set` overrides document.location for every later hit on this page, so
      // other query strings (e.g. ?source=textbook) or hashes never reach GA4.
      gtag('set', {page_location: loc, page_referrer: referrer});
      if (!configured) {
        configured = true;
        gtag('config', MEASUREMENT_ID, {send_page_view: false});
      }
      gtag('event', 'page_view', {page_location: loc, page_referrer: referrer, route: event.props.route});
      return;
    }
    if (!configured) return;
    gtag('event', event.name, Object.assign({}, event.props));
  }

  // measure.js may have run first: replay its buffer, then follow live events.
  for (const event of track.buffer) forward(event);
  addEventListener('wtg:track', (e) => forward(e.detail));
  // Turned off on /privacy/ while this page is open: stop at once, not only on the next page.
  const stop = () => { stopped = true; window['ga-disable-' + MEASUREMENT_ID] = true; };
  addEventListener('wtg:analytics-optout', stop);
  window.addEventListener('storage', (e) => {
    if ((e.key === OPT_OUT_KEY && e.newValue === '1') || (e.key === null && chosenOff())) stop();
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
  document.head.appendChild(script);
})();
