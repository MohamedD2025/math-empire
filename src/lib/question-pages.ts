import type { DiagramRegion, QuestionDiagram } from "./question-diagrams";

const readURL = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("تعذّر قراءة الصورة."));
    reader.readAsDataURL(file);
  });

/** Browser-only, lazy PDF loading; page images retain the original artwork. */
export async function* questionPages(file: File): AsyncGenerator<string> {
  if (file.type !== "application/pdf") {
    const image = await loadImage(await readURL(file));
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر تجهيز الصورة.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    yield canvas.toDataURL("image/png");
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
      const viewport = page.getViewport({
        scale: Math.min(3, 2400 / Math.max(base.width, base.height)),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("تعذّر تجهيز صفحة PDF.");
      await page.render({ canvasContext: ctx, viewport }).promise;
      yield canvas.toDataURL("image/png");
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}

/**
 * Splits a page into overlapping horizontal bands.
 * Used only when the full-page pass reports that it missed visible questions.
 * The overlap protects questions and diagrams close to a band boundary.
 */
export async function splitQuestionPage(
  source: string,
  bandCount = 3,
  overlapRatio = 0.12,
): Promise<string[]> {
  const image = await loadImage(source);
  const count = Math.max(2, Math.min(4, Math.floor(bandCount)));
  const overlap = Math.max(0, Math.min(0.2, overlapRatio));
  const bandHeight = image.height / count;
  const result: string[] = [];

  for (let index = 0; index < count; index += 1) {
    const start = Math.max(
      0,
      Math.floor(index * bandHeight - (index > 0 ? bandHeight * overlap : 0)),
    );
    const end = Math.min(
      image.height,
      Math.ceil((index + 1) * bandHeight + (index < count - 1 ? bandHeight * overlap : 0)),
    );
    const height = Math.max(1, end - start);
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر تقسيم الصفحة لاستكمال استخراج الأسئلة.");
    ctx.drawImage(image, 0, start, image.width, height, 0, 0, image.width, height);
    result.push(canvas.toDataURL("image/png"));
  }

  return result;
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("تعذّر قراءة الشكل."));
    image.src = source;
  });
}

/** Adds a generous margin around a model-detected figure so labels and outer edges are not clipped. */
export function expandDiagramRegion(region: DiagramRegion): DiagramRegion {
  const marginX = Math.max(24, Math.ceil(region.width * 0.2));
  const marginY = Math.max(24, Math.ceil(region.height * 0.2));
  const left = Math.max(0, Math.floor(region.x - marginX));
  const top = Math.max(0, Math.floor(region.y - marginY));
  const right = Math.min(1000, Math.ceil(region.x + region.width + marginX));
  const bottom = Math.min(1000, Math.ceil(region.y + region.height + marginY));
  return {
    x: left,
    y: top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
    alt: region.alt,
  };
}

export async function cropQuestionDiagrams(
  source: string,
  regions: DiagramRegion[],
): Promise<QuestionDiagram[]> {
  if (!regions.length) return [];
  const image = await loadImage(source);
  return regions.map((region) => {
    const expanded = expandDiagramRegion(region);
    const x = Math.max(0, Math.floor((expanded.x * image.width) / 1000));
    const y = Math.max(0, Math.floor((expanded.y * image.height) / 1000));
    const right = Math.min(
      image.width,
      Math.ceil(((expanded.x + expanded.width) * image.width) / 1000),
    );
    const bottom = Math.min(
      image.height,
      Math.ceil(((expanded.y + expanded.height) * image.height) / 1000),
    );
    const width = Math.max(1, right - x);
    const height = Math.max(1, bottom - y);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر حفظ الشكل؛ لم يتم حفظ السؤال بدون رسمه.");
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    // WebP keeps detailed diagrams smaller while preserving a readable image.
    const compressedImage = canvas.toDataURL("image/webp", 0.92);
    return { image: compressedImage, alt: region.alt };
  });
}
