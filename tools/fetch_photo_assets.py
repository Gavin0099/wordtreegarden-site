"""Fetch only the fixed, SHA-verified local OCR runtime inputs for CI."""
import hashlib
import io
from pathlib import Path
import sys
import tarfile
from urllib.request import urlopen

from build_site import PHOTO_ASSETS, checked

ROOT = Path(__file__).resolve().parents[1]
RESOURCES = ROOT / 'edu-hub/ocr-resources'
MODEL = 'https://raw.githubusercontent.com/403323726/PP-OCRv5/376ddfd95322d6fcf41b489abc3780ff53b235ee/rec/ch_PP-OCRv5_rec_mobile.onnx'
NPM = 'https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.22.0.tgz'
NPM_SHA256 = 'e293551f9d36d003e293d0f2937fee7b3dfdcef76d71d1449b55e2d4157c7aea'
RUNTIME = ('ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm')

def download(url, digest):
    with urlopen(url, timeout=120) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError('Downloaded OCR resource failed SHA-256 verification')
    return data

def prepare(target):
    target.mkdir(parents=True, exist_ok=False)
    for name in ('onnxruntime-license.txt', 'paddleocr-license.txt', 'ppocr-v5-characters.json'):
        (target / name).write_bytes(checked(RESOURCES / name, PHOTO_ASSETS[name]))
    model = 'ppocr-v5-rec-mobile.onnx'
    (target / model).write_bytes(download(MODEL, PHOTO_ASSETS[model]))
    archive = download(NPM, NPM_SHA256)
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as tar:
        for name in RUNTIME:
            entry = tar.extractfile('package/dist/' + name)
            if entry is None:
                raise ValueError('Missing runtime asset: ' + name)
            data = entry.read()
            if hashlib.sha256(data).hexdigest() != PHOTO_ASSETS[name]:
                raise ValueError('Runtime asset failed SHA-256: ' + name)
            (target / name).write_bytes(data)

if __name__ == '__main__':
    prepare(Path(sys.argv[1]))
