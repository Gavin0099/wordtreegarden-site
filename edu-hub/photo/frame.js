let sequence = 0;
const pending = new Map();
window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'photo-result') return;
    const resolve = pending.get(event.data.id);
    if (resolve) { pending.delete(event.data.id); resolve(event.data.accepted === true); }
});
let controller;
try {
const { initPhotoImport } = await import('./photoImport.js');
controller = initPhotoImport({ onApply(entries) {
    return new Promise(resolve => {
        const id = ++sequence;
        pending.set(id, resolve);
        parent.postMessage({type:'photo-apply', id, entries}, location.origin);
    });
} });
document.getElementById('photoStartup').disabled = false;
document.getElementById('photoInitStatus').textContent = '照片辨識已準備好。';
} catch (error) {
    document.getElementById('photoInitStatus').textContent = '照片辨識無法啟動，請重新整理再試。';
    console.error('Photo initialization failed', error);
}
window.addEventListener('pagehide', () => { controller?.destroy(); for (const resolve of pending.values()) resolve(false); pending.clear(); });
const panel = document.getElementById('photoPanel');
new ResizeObserver(() => parent.postMessage({type:'photo-height', height:Math.ceil(panel.getBoundingClientRect().height)}, location.origin)).observe(panel);
