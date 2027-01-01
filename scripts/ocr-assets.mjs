// Serve only the PDF worker, English data and the LSTM builds used in the
// browser. These are generated from npm's locked packages at install time.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join, basename } from "node:path";
const dest = "public/ocr";
mkdirSync(dest, { recursive: true });
for (const path of [
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js/dist/worker.min.js.LICENSE.txt",
  ...["", "-simd", "-relaxedsimd"].map(
    (variant) => "tesseract.js-core/tesseract-core" + variant + "-lstm.wasm.js",
  ),
]) {
  copyFileSync(join("node_modules", path), join(dest, basename(path)));
}
// Avoid ambiguity between HTTP content-encoding and file compression.
writeFileSync(
  join(dest, "eng.traineddata"),
  gunzipSync(
    readFileSync(
      "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    ),
  ),
);
