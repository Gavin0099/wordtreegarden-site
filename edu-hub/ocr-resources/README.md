# Local OCR resources

These small licensed files accompany the exact browser assets accepted in RC5. They are served only when the
user chooses local photo OCR; images are processed locally. `fetch_photo_assets.py` downloads the pinned model and runtime tarball, verifies
their SHA-256 and extracts only the three named files; `build_site.py` checks
every file against its fixed SHA-256 before writing the site.

* Downloaded `ort.*` and `ort-wasm-*`: ONNX Runtime Web 1.22.0, MIT, from
  https://www.npmjs.com/package/onnxruntime-web/v/1.22.0 . License:
  `onnxruntime-license.txt`.
* Downloaded `ppocr-v5-rec-mobile.onnx`: PP-OCRv5 mobile recognition model converted to
  ONNX and distributed by RapidOCR. The exact model's Git blob is
  `c17085ed5701ca2463955e1eff0cfa0baac4c666`; it matches
  https://github.com/403323726/PP-OCRv5/blob/376ddfd95322d6fcf41b489abc3780ff53b235ee/rec/ch_PP-OCRv5_rec_mobile.onnx .
  That mirror attributes the models to PaddleOCR/RapidOCR under Apache-2.0;
  the license is retained in `paddleocr-license.txt`.
* `ppocr-v5-characters.json` is extracted from the model's `character` metadata
  by `scripts/prepare-photo-ocr-assets.py` in `chinese-writing-practice` commit
  `8cfa9aec450e2a9290386214dda2f406b792a052`. It contains 18,383 entries.

The pinned digests in `tools/build_site.py` are the integrity authority for all
seven files, including both licenses. This folder contains no input photographs.
