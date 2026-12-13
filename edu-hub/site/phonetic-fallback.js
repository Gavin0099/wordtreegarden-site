// Unicode Unihan 17.0.0; source details and exceptions: PHONETIC-NOTICE.md.
let pending;
export function loadFallback() {
  if (pending) return pending;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  pending = fetch('/phonetic-fallback-data.json', {signal: controller.signal}).then(r => {
    if (!r.ok) throw new Error('reading fallback unavailable');
    return r.json();
  }).catch(error => { pending = undefined; throw error; }).finally(() => clearTimeout(timeout));
  return pending;
}
export const validReading = value => typeof value === 'string' && /^(?:˙[\u3105-\u312f\u31a0-\u31bf]{1,3}|[\u3105-\u312f\u31a0-\u31bf]{1,3}[ˊˇˋ˙]?)$/.test(value);
export function resolveReading(char, explicit, db, fallback) {
  if (explicit) return explicit;
  const raw = db?.[char]?.zhuyin;
  const candidates = Array.isArray(raw) ? raw : [raw];
  const primary = candidates.filter(value => typeof value === 'string')
    .map(value => value.split('<br>')[0].trim().replace(/ˉ$/u, '')).find(validReading);
  return primary || (validReading(fallback?.[char]) ? fallback[char] : '');
}
