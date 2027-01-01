import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import { createWorker, OEM } from "tesseract.js";
import { maxScanPages, maxScanText } from "../lib/scan";

// Lazy entry point. Normal PDF and Word uploads never load these workers.
export async function scanPdf(
  file: File,
  progress: (message: string) => void,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = getDocument({
    data: bytes,
    useWasm: false,
    useWorkerFetch: false,
    maxImageSize: 20_000_000,
    canvasMaxAreaInBytes: 16_000_000,
    stopAtErrors: true,
  });
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  const canvas = document.createElement("canvas");
  const read = async () => {
    const pdf = await task.promise;
    if (pdf.numPages > maxScanPages) throw Error();
    signal.throwIfAborted();
    worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr",
      langPath: "/ocr",
      gzip: false,
      cacheMethod: "none",
      workerBlobURL: false,
      errorHandler: () => fail(),
    });
    if (signal.aborted) {
      await worker.terminate();
      signal.throwIfAborted();
    }
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      progress(
        "Reading scan on this device · Page " + i + " of " + pdf.numPages,
      );
      const page = await pdf.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: 2100 / Math.max(width, height),
      });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      signal.throwIfAborted();
      const { data } = await worker.recognize(canvas);
      if (data.text.trim() && data.confidence >= 45)
        pages.push(data.text.trim());
      page.cleanup();
    }
    const text = pages.join("\n").slice(0, maxScanText);
    if (text.length < 35) throw Error();
    return text;
  };
  let fail: () => void;
  const stopped = new Promise<never>((_, reject) => {
    fail = () => reject(Error("OCR unavailable"));
    signal.addEventListener("abort", fail, { once: true });
  });
  try {
    return await Promise.race([read(), stopped]);
  } finally {
    signal.removeEventListener("abort", fail!);
    await worker?.terminate();
    await task.destroy();
    canvas.width = canvas.height = 0;
  }
}
