import {readToolScope, captureToolScope, checkToolScope} from './lesson-transfer.js';

const controllers = new Set();
const style = document.createElement('style');
style.textContent = 'html:not(.private-visible) [data-private-root]{display:none!important}\n' +
  '@media print{html:not(.print-allowed) [data-private-root]{display:none!important}}\n' +
  'html:not(.private-visible) [data-private-root] *{user-select:none}';
(document.head || document.documentElement).appendChild(style);

export function createPrivateSurface({name, clear, onState = () => {}, clock = window,
    guard = {readToolScope, captureToolScope, checkToolScope}}) {
  let state = 'paused', identity = null, binding = null, generation = 0, initialized = false;
  let expiryKey = '', expiryTimers = [], printTimer = null;
  const roots = new Set(), tracked = new Set(), listeners = [];
  const banner = document.createElement('div');
  banner.setAttribute('role', 'status');
  banner.textContent = '身分確認中，私人內容暫時隱藏';
  function attachBanner() {
    if (document.body && !banner.parentNode) document.body.prepend(banner);
  }
  function listen(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    listeners.push(() => target.removeEventListener(type, fn, options));
  }
  function releaseOutput() {
    removePrint();
    for (const dispose of tracked) dispose();
  }
  function render() {
    const visible = state !== 'paused';
    document.documentElement.classList.toggle('private-visible', visible);
    attachBanner();
    banner.hidden = visible;
  }
  function schedule() {
    let expires;
    try { expires = window.EduFamilySync?.getToolIdentity?.()?.expires; } catch {}
    const key = Number.isFinite(expires) ? String(expires) : '';
    if (key === expiryKey) return;
    expiryKey = key;
    for (const timer of expiryTimers) clock.clearTimeout(timer);
    expiryTimers = [];
    if (!key) return;
    const now = typeof clock.now === 'function' ? clock.now() : Date.now();
    for (const at of [expires * 1000, expires * 1000 + 30000]) {
      if (at >= now) expiryTimers.push(clock.setTimeout(() => {
        if (at - now > 2147483647) expiryKey = '';
        check();
      }, Math.min(at - now, 2147483647)));
    }
  }
  function check() {
    const result = guard.readToolScope();
    let next = state, reason = null;
    if (result.status === 'invalid') {
      if (!initialized || state !== 'ephemeral') reason = 'invalid';
      next = 'ephemeral';
      identity = null; binding = null;
    } else {
      const changed = initialized && (state === 'ephemeral' ||
        (identity != null && result.identityKey != null && identity !== result.identityKey) ||
        (binding != null && result.bindingKey != null && binding !== result.bindingKey));
      if (changed) reason = 'identity-changed';
      if (result.identityKey != null) identity = result.identityKey;
      if (result.bindingKey != null) binding = result.bindingKey;
      next = result.status === 'valid' ? 'valid' : 'paused';
    }
    const previous = state;
    state = next; initialized = true;
    if (reason) generation++;
    if (reason || (previous !== 'paused' && next === 'paused')) releaseOutput();
    if (reason) clear(reason);
    render(); schedule();
    if (previous !== state || reason) onState(state);
    return state;
  }
  function allowOutput() { return check() !== 'paused'; }
  function capture() {
    const capturedState = check(), capturedGeneration = generation;
    const token = capturedState === 'valid' ? guard.captureToolScope() : null;
    return {still() {
      if (check() !== capturedState || generation !== capturedGeneration || capturedState === 'paused') return false;
      return capturedState === 'ephemeral' || Boolean(token && guard.checkToolScope(token).status === 'valid');
    }};
  }
  function removePrint() {
    document.documentElement.classList.remove('print-allowed');
    if (printTimer !== null) clock.clearTimeout(printTimer);
    printTimer = null;
  }
  function beforePrint() {
    if (!allowOutput()) { removePrint(); return; }
    document.documentElement.classList.add('print-allowed');
    if (printTimer !== null) clock.clearTimeout(printTimer);
    printTimer = clock.setTimeout(removePrint, 60000);
  }
  const surface = {
    root(el) { el.dataset.privateRoot = name; roots.add(el); return el; },
    state: () => state, check, allowOutput,
    allowPrivateRead: () => check() === 'valid', capture,
    print(fn) {
      if (!allowOutput()) return;
      document.documentElement.classList.add('print-allowed');
      try { return fn(); } finally { removePrint(); }
    },
    track(item, authorization = capture()) {
      function dispose() {
        if (!tracked.delete(dispose)) return;
        try { item.window?.close(); } catch {}
        try { if (item.url) URL.revokeObjectURL(item.url); } catch {}
        if (item.element) {
          roots.delete(item.element);
          item.element.remove();
        }
        item.cleanup?.();
      }
      tracked.add(dispose);
      if (!authorization.still()) dispose();
      return dispose;
    },
    status: banner,
  };
  for (const type of ['visibilitychange']) listen(document, type, check);
  for (const type of ['focus', 'pageshow', 'storage', 'edu-family-sync-changed', 'edu-family-scope-change']) listen(window, type, check);
  listen(window, 'pagehide', releaseOutput);
  for (const type of ['pointerdown', 'keydown', 'input', 'copy', 'cut']) listen(document, type, event => {
    if (check() === 'paused' && (type === 'copy' || type === 'cut') &&
        [...roots].some(root => root === event.target || root.contains(event.target))) event.preventDefault();
  }, true);
  listen(window, 'beforeprint', beforePrint, true);
  listen(document, 'beforeprint', beforePrint, true);
  listen(window, 'afterprint', removePrint);
  listen(document, 'DOMContentLoaded', attachBanner);
  const interval = clock.setInterval(check, 1000);
  render();
  controllers.add(() => {
    listeners.forEach(off => off());
    clock.clearInterval(interval); expiryTimers.forEach(timer => clock.clearTimeout(timer));
    releaseOutput(); banner.remove();
  });
  return surface;
}

export const __test = {__resetForTest() { for (const dispose of controllers) dispose(); controllers.clear(); }};
