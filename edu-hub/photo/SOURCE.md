# Photo import source

The photo modules, `panel.html`, `learning.css`, and `vocabulary.css` originate from `chinese-writing-practice` commit `8cfa9aec450e2a9290386214dda2f406b792a052`. The panel was extracted from `vocabulary.html`; `photoImport.mjs` was adapted to the session-only callback and the local worksheet dictionary. `frame.js` is the local isolation bridge. The original `makeWord` validation is retained in `vocabularyData.mjs`.

The optional OCR asset directory is supplied to the build explicitly and checked against the hashes in `tools/build_site.py`. The resulting `source-manifest.json` records those hashes and the source commit. The ONNX Runtime and PaddleOCR license files travel with those assets. No model or user photo is stored here.
