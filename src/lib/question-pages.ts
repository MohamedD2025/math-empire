import type { DiagramRegion, QuestionDiagram } from "./question-diagrams";

const readURL = (file: File) => new Promise<string>((resolve, reject) => {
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
      const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(base.width, base.height)) });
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
/**
 * Split a rendered page into three overlapping reading regions. The model
 * sees fewer, larger characters per request while every point remains in at
 * least one complete region. Diagram coordinates are relative to each region.
 */
export async function questionSections(source: string): Promise<string[]> {
  const image = await loadImage(source);
  const splitAlongY = image.height >= image.width;
  const axisLength = splitAlongY ? image.height : image.width;
  const overlap = Math.round(axisLength * 0.08);
  const sections: string[] = [];

  for (let index = 0; index < 3; index += 1) {
    const start = Math.max(
      0,
      Math.floor((index * axisLength) / 3) - (index === 0 ? 0 : overlap),
    );
    const end = Math.min(
      axisLength,
      Math.ceil(((index + 1) * axisLength) / 3) + (index === 2 ? 0 : overlap),
    );
    const width = splitAlongY ? image.width : end - start;
    const height = splitAlongY ? end - start : image.height;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذّر تجهيز أجزاء صفحة الأسئلة.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);

    if (splitAlongY) {
      ctx.drawImage(image, 0, start, image.width, end - start, 0, 0, width, height);
    } else {
      ctx.drawImage(image, start, 0, end - start, image.height, 0, 0, width, height);
    }

    // JPEG keeps printed text sharp while reducing request size substantially.
    sections.push(canvas.toDataURL("image/jpeg", 0.94));
  }

  return sections;
}
