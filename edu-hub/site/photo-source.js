import { photoAvailable } from '/photo-capability.js';
export { photoAvailable };
export async function mountPhotoSource(host, { onApply }) {
    if (!photoAvailable) throw new Error('照片辨識在此版本未啟用');
    const frame = document.createElement('iframe');
    frame.title = '照片匯入詞語';
    frame.src = '/photo/index.html';
    frame.style.cssText = 'width:100%;border:0;min-height:20rem';
    let destroyed = false;
    const handle = async event => {
        if (destroyed || event.origin !== location.origin || event.source !== frame.contentWindow) return;
        if (event.data?.type === 'photo-height' && Number.isFinite(event.data.height)) {
            frame.style.height = `${Math.min(15000, Math.max(320, event.data.height))}px`;
        }
        if (event.data?.type === 'photo-apply' && Array.isArray(event.data.entries)) {
            let accepted = false;
            try { accepted = Boolean(await onApply(event.data.entries)); } catch (_) { accepted = false; }
            if (!destroyed) frame.contentWindow?.postMessage({type:'photo-result', id:event.data.id, accepted}, location.origin);
        }
    };
    window.addEventListener('message', handle);
    host.replaceChildren(frame);
    return { destroy() { destroyed = true; window.removeEventListener('message', handle); frame.remove(); } };
}
