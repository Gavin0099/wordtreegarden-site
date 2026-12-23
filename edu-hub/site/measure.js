// GROW-E01 / FUNNEL-05 D1: local, network-free measurement dispatcher.
// Nothing here sends a request. Events are validated against fixed enums and
// published as a `wtg:track` CustomEvent plus a small in-memory buffer, so a
// future Owner-approved adapter (D4) can forward them. Private or Family
// routes never get a working dispatcher (privacy risks R1/R2 in lineD spec).
(() => {
  'use strict';
  if (window.wtgTrack) return;
  const noop = () => false;
  noop.buffer = Object.freeze([]);
  noop.enabled = false;
  const path = location.pathname;
  const PUBLIC = /^\/(?:|resources\/|app\/|privacy\/|reading\/|reading\/[a-z0-9-]+\/|tools\/(?:chinese-worksheet|chinese-exam|english-dictation|english-spelling|english-flashcards|english-story-exam)\/)$/;
  const PRIVATE = /^\/(?:account|workbench|teacher|photo|sync|english-trial|beta|api|zh-worksheet|q)(?:[/.]|$)/i;
  const optedOut = () => {
    try {
      return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
    } catch (_) { return true; }
  };
  if (PRIVATE.test(path) || !PUBLIC.test(path) || optedOut()) {
    Object.defineProperty(window, 'wtgTrack', {value: noop});
    return;
  }

  const routeKey = (pathname) => {
    if (pathname === '/') return 'home';
    if (pathname === '/reading/') return 'reading';
    if (pathname === '/reading/library/') return 'reading_library';
    if (pathname.startsWith('/reading/')) return 'reading_article';
    return pathname.replace(/^\/(?:tools\/)?|\/$/g, '').replace(/-/g, '_');
  };
  const ROUTES = ['home', 'resources', 'app', 'privacy', 'reading', 'reading_library', 'reading_article',
    'chinese_worksheet', 'chinese_exam', 'english_dictation', 'english_spelling', 'english_flashcards', 'english_story_exam'];
  const TOOLS = ['zh_worksheet', 'zh_exam', 'en_dictation', 'en_spelling', 'en_cards', 'en_story_exam', 'reading'];
  const BANDS = ['low', 'middle', 'high'];
  const UTM = {
    utm_source: ['site_share', 'line', 'line_openchat', 'facebook', 'teacher', 'print', 'ios_app'],
    utm_medium: ['share_button', 'social', 'community', 'group', 'referral', 'qr', 'app'],
    utm_campaign: /^(?:share|teacher_share|worksheet_footer|app_link|20\d{4}_[a-z0-9_]{1,30})$/,
    utm_content: /^[a-z][a-z0-9_]{0,39}$/,
  };
  // Every property is an enum (array) or a fixed-format pattern. Anything else is dropped.
  const SCHEMA = {
    pageview: {route: ROUTES, ...UTM},
    tool_generate: {tool: TOOLS, source: ['textbook', 'custom', 'example', 'photo', 'review', 'context']},
    print_request: {tool: TOOLS, method: ['print_dialog', 'mobile_pdf']},
    pdf_saved: {tool: TOOLS},
    reading_start: {band: BANDS},
    reading_complete: {band: BANDS},
    share_click: {route: ROUTES, outcome: ['native', 'copied', 'manual', 'cancelled']},
    app_click: {target: ['ios_app', 'english_trial', 'english_app', 'app_page'], from: ROUTES},
    family_cta_click: {from: ROUTES},
    pwa_install: {outcome: ['accepted', 'dismissed', 'installed']},
  };
  const REQUIRED = {tool_generate: ['tool'], print_request: ['tool'], pdf_saved: ['tool'],
    share_click: ['route', 'outcome'], app_click: ['target'], family_cta_click: ['from'], pwa_install: ['outcome'],
    pageview: ['route']};
  const allowed = (rule, value) => typeof value === 'string' &&
    (Array.isArray(rule) ? rule.includes(value) : rule.test(value));
  const buffer = [];
  const LIMIT = 100;

  function track(name, props) {
    const schema = Object.prototype.hasOwnProperty.call(SCHEMA, name) ? SCHEMA[name] : null;
    if (!schema || optedOut()) return false;
    const clean = {};
    for (const key of Object.keys(schema)) {
      const value = props && Object.prototype.hasOwnProperty.call(props, key) ? props[key] : undefined;
      if (value === undefined) continue;
      if (!allowed(schema[key], value)) return false;
      clean[key] = value;
    }
    if ((REQUIRED[name] || []).some(key => !(key in clean))) return false;
    // Only the matched public pathname is ever attached; never query, hash or titles.
    const event = Object.freeze({name, path, props: Object.freeze(clean), t: Date.now()});
    buffer.push(event);
    if (buffer.length > LIMIT) buffer.shift();
    try { window.dispatchEvent(new CustomEvent('wtg:track', {detail: event})); } catch (_) {}
    return true;
  }
  track.enabled = true;
  track.route = routeKey(path);
  Object.defineProperty(track, 'buffer', {get: () => buffer.slice()});
  Object.defineProperty(window, 'wtgTrack', {value: track});

  const params = new URLSearchParams(location.search);
  const view = {route: track.route};
  for (const key of Object.keys(UTM)) {
    const value = (params.get(key) || '').toLowerCase();
    if (value && allowed(UTM[key], value)) view[key] = value;
  }
  track('pageview', view);

  // App and Family entry points are tracked by a delegated listener so
  // no page markup changes are needed. The listener exists only on public routes.
  document.addEventListener('click', (event) => {
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    let url;
    try { url = new URL(link.getAttribute('href'), location.href); } catch (_) { return; }
    if (url.hostname === 'apps.apple.com') track('app_click', {target: 'ios_app', from: track.route});
    else if (url.origin === location.origin && url.pathname.startsWith('/english-trial/')) track('app_click', {target: 'english_trial', from: track.route});
    else if (url.hostname === 'gavin0099.github.io' && url.pathname.startsWith('/english-vocab-trainer/') &&
             !/\/(?:privacy|support)\.html$/.test(url.pathname)) track('app_click', {target: 'english_app', from: track.route});
    else if (track.route === 'english_story_exam' && url.origin === location.origin && url.pathname === '/app/') track('app_click', {target: 'app_page', from: track.route});
    else if (url.origin === location.origin && url.pathname.startsWith('/account/')) track('family_cta_click', {from: track.route});
  }, true);
})();
