import type { DiagramRegion, QuestionDiagram } from "./question-diagrams";

const MAX_REQUEST_IMAGE_CHARS = 3_800_000;

const readURL = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("تعذّر قراءة الصورة."));
  reader.readAsDataURL(file);
});

function canvasToUploadDataURL(canvas: HTMLCanvasElement) {
  // Vercel Server Functions have a small request-body limit. Compress each
  // page before base64 encoding so the JSON request stays safely below it.
  for (const quality of [0.9, 0.86, 0.82, 0.78, 0.74]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= MAX_REQUEST_IMAGE_CHARS) return data;
  }
  throw new Error("الصورة كبيرة جدًا بعد تجهيزها. قصّ الصفحة إلى أجزاء أصغر أو استخدم صورة بدقة أقل.");
}

/** Browser-only PDF loading; render one page at a time and retain math diagrams. */
export async function* questionPages(file: File): AsyncGenerator<string> {
  if (file.type !== "application/pdf") {
    const image = await loadImage(await readURL(file));
    const scale = Math.min(1, 2200 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر تجهيز الصورة.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    yield canvasToUploadDataURL(canvas);
    return;
  }

  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await task.promise;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2.75, 2200 / Math.max(base.width, base.height)) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("تعذّر تجهيز صفحة PDF.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      yield canvasToUploadDataURL(canvas);
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}

/**
 * Split a dense worksheet page into overlapping reading bands. Smaller crops
 * make every printed question legible to vision models and the overlap avoids
 * cutting a question that crosses a band boundary.
 */
export async function splitQuestionPage(source: string, bands = 3): Promise<string[]> {
  const image = await loadImage(source);
  const horizontalBands = image.height >= image.width;
  const axisLength = horizontalBands ? image.height : image.width;
  const overlap = Math.round(axisLength * 0.045);
  const results: string[] = [];

  for (let index = 0; index < bands; index += 1) {
    const start = Math.max(0, Math.floor((index * axisLength) / bands) - (index === 0 ? 0 : overlap));
    const end = Math.min(
      axisLength,
      Math.ceil(((index + 1) * axisLength) / bands) + (index === bands - 1 ? 0 : overlap),
    );
    const width = horizontalBands ? image.width : end - start;
    const height = horizontalBands ? end - start : image.height;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر تقسيم صفحة الأسئلة.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    if (horizontalBands) {
      ctx.drawImage(image, 0, start, image.width, end - start, 0, 0, width, height);
    } else {
      ctx.drawImage(image, start, 0, end - start, image.height, 0, 0, width, height);
    }
    results.push(canvasToUploadDataURL(canvas));
  }
  return results;
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("تعذّر قراءة الشكل."));
    image.src = source;
  });
}

export async function cropQuestionDiagrams(source: string, regions: DiagramRegion[]): Promise<QuestionDiagram[]> {
  if (!regions.length) return [];
  const image = await loadImage(source);
  return regions.map((region) => {
    // Small outer margin protects vertex labels, arrowheads and axis ticks.
    const x = Math.max(0, Math.floor((region.x - 8) * image.width / 1000));
    const y = Math.max(0, Math.floor((region.y - 8) * image.height / 1000));
    const width = Math.min(image.width - x, Math.ceil((region.width + 16) * image.width / 1000));
    const height = Math.min(image.height - y, Math.ceil((region.height + 16) * image.height / 1000));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر حفظ الشكل؛ لم يتم حفظ السؤال بدون رسمه.");
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    return { image: canvas.toDataURL("image/png"), alt: region.alt };
  });
}
