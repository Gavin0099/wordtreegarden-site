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
  const PUBLIC = /^\/(?:|resources\/|app\/|privacy\/|reading\/|reading\/[a-z0-9-]+\/|tools\/(?:chinese-worksheet|chinese-exam|english-dictation|english-spelling|english-flashcards|english-story-exam|math-exam)\/)$/;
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
    'chinese_worksheet', 'chinese_exam', 'english_dictation', 'english_spelling', 'english_flashcards', 'english_story_exam', 'math_exam'];
  const TOOLS = ['zh_worksheet', 'zh_exam', 'en_dictation', 'en_spelling', 'en_cards', 'en_story_exam', 'math_exam', 'reading'];
  const tool = {
    chinese_worksheet: 'zh_worksheet', chinese_exam: 'zh_exam',
    english_dictation: 'en_dictation', english_spelling: 'en_spelling',
    english_flashcards: 'en_cards', english_story_exam: 'en_story_exam', math_exam: 'math_exam',
  }[routeKey(path)];
  const FUNNEL_TOOLS = TOOLS.filter(value => value !== 'reading');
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
    tool_start: {tool: FUNNEL_TOOLS, via: ['textbook', 'typed', 'example', 'resume', 'link', 'photo']},
    lesson_apply: {tool: FUNNEL_TOOLS, outcome: ['applied', 'failed', 'cancelled']},
    generate_blocked: {tool: FUNNEL_TOOLS, reason: ['empty', 'needs_reading', 'load_failed', 'invalid_input', 'other']},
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
    tool_start: ['tool', 'via'], lesson_apply: ['tool', 'outcome'], generate_blocked: ['tool', 'reason'],
    share_click: ['route', 'outcome'], app_click: ['target'], family_cta_click: ['from'], pwa_install: ['outcome'],
    pageview: ['route']};
  const allowed = (rule, value) => typeof value === 'string' &&
    (Array.isArray(rule) ? rule.includes(value) : rule.test(value));
  const buffer = [];
  const LIMIT = 100;
  const STEP_FIELD = {tool_start: 'via', lesson_apply: 'outcome', generate_blocked: 'reason'};
  const stepField = name => Object.prototype.hasOwnProperty.call(STEP_FIELD, name) ? STEP_FIELD[name] : undefined;
  let started = false;

  function track(name, props) {
    const schema = Object.prototype.hasOwnProperty.call(SCHEMA, name) ? SCHEMA[name] : null;
    if (!schema || optedOut()) return false;
    if (stepField(name) && (!tool || props?.tool !== tool)) return false;
    if (name === 'tool_start' && started) return false;
    const clean = {};
    for (const key of Object.keys(schema)) {
      const value = props && Object.prototype.hasOwnProperty.call(props, key) ? props[key] : undefined;
      if (value === undefined) continue;
      if (!allowed(schema[key], value)) return false;
      clean[key] = value;
    }
    if ((REQUIRED[name] || []).some(key => !(key in clean))) return false;
    if (name === 'tool_start') started = true;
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

  if (tool) {
    function toolStep(name, value) {
      try {
        const field = stepField(name);
        if (field) track(name, {tool, [field]: value});
      } catch (_) { /* Measurement must not interrupt the tool. */ }
    }
    Object.defineProperty(window, 'wtgToolStep', {value: toolStep});
    const chinese = tool === 'zh_worksheet' || tool === 'zh_exam';
    const starts = chinese ? {
      click: [
        ['[data-last-resume], [data-last-next]', 'resume'],
        ['[data-source="textbook"], [data-apply], [data-all-words], .exam-picker-disclosure:not([open]) > summary, #ctx-use-lesson-story', 'textbook'],
        ['.zh-sample, #exam-example, #ctx-use-sample-targets', 'example'],
        ['[data-source="photo"], [data-empty-photo]', 'photo'],
      ],
      input: [['#zh-input, #words, #ctx-title, #ctx-article, #ctx-targets-input, .zh-reading-row input, .ctx-reading-row input', 'typed']],
      change: [['[data-field], [data-list] input, [data-kind], [data-extensions] input', 'textbook']],
    } : tool === 'math_exam' ? {
      click: [['#math-generate', 'textbook']],
      change: [['.math-controls input', 'textbook']],
    } : {
      click: [['#english-example, #english-picture-words, #sentence-apply', 'example']],
      input: [['#dictation-input', 'typed']],
      change: [['#story-grade, #story-topic, #story-choice, #english-pack', 'example']],
    };
    for (const [type, rules] of Object.entries(starts)) {
      document.addEventListener(type, event => {
        if (!event.isTrusted || started) return;
        const match = rules.find(([selector]) => event.target?.closest?.(selector));
        if (match) toolStep('tool_start', match[1]);
      }, true);
    }
  }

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
