export type ImportedZipQuestion = {
  unit: number;
  level: "easy" | "medium" | "hard";
  lesson: string;
  text: string;
  options: string[];
  answer: number;
  diagrams: { image: string; alt: string }[];
};

type ZipEntry = {
  name: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localOffset: number;
};
const decoder = new TextDecoder("utf-8");

function entriesFromZip(buffer: ArrayBuffer): ZipEntry[] {
  const view = new DataView(buffer);
  const floor = Math.max(0, view.byteLength - 65_557);
  let end = -1;
  for (let i = view.byteLength - 22; i >= floor; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("ملف ZIP غير صالح أو غير مكتمل.");
  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const result: ZipEntry[] = [];
  let totalUncompressed = 0;
  for (let i = 0; i < count; i += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("تعذّر قراءة فهرس ملفات ZIP.");
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(new Uint8Array(buffer, cursor + 46, nameLength));
    if (!name.endsWith("/")) {
      if (uncompressedSize > 3_000_000) throw new Error("ملف داخل ZIP أكبر من الحد المسموح.");
      totalUncompressed += uncompressedSize;
      if (totalUncompressed > 20 * 1024 * 1024)
        throw new Error("الحجم الإجمالي للملفات داخل ZIP أكبر من الحد المسموح.");
      result.push({ name, method, compressedSize, uncompressedSize, localOffset });
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return result;
}

async function readZipEntry(buffer: ArrayBuffer, entry: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(buffer);
  const offset = entry.localOffset;
  if (view.getUint32(offset, true) !== 0x04034b50) throw new Error("أحد ملفات ZIP غير مكتمل.");
  const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
  const compressed = new Uint8Array(buffer, start, entry.compressedSize);
  let output: Uint8Array;
  if (entry.method === 0) output = compressed.slice();
  else if (entry.method === 8 && typeof DecompressionStream !== "undefined") {
    const stream = new Blob([compressed])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    output = new Uint8Array(await new Response(stream).arrayBuffer());
  } else throw new Error("طريقة ضغط أحد ملفات ZIP غير مدعومة.");
  if (output.length !== entry.uncompressedSize) throw new Error("حجم ملف داخل ZIP غير مطابق.");
  return output;
}

function imageDataUrl(bytes: Uint8Array, name: string) {
  const ext = name.toLowerCase().split(".").pop();
  const mime =
    ext === "jpg" || ext === "jpeg"
      ? "image/jpeg"
      : ext === "webp"
        ? "image/webp"
        : ext === "png"
          ? "image/png"
          : "";
  if (!mime) throw new Error("صيغة صورة غير مدعومة: " + name);
  if (Math.ceil(bytes.length / 3) * 4 > 2_999_000) {
    throw new Error("إحدى صور الأسئلة أكبر من الحد المسموح.");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(binary)}`;
}

function parseQuestion(raw: string) {
  const unit = Number(/^الوحدة:\s*(\d+)/m.exec(raw)?.[1]);
  const level = /^المستوى:\s*(easy|medium|hard)\s*$/m.exec(raw)?.[1];
  const lesson = /^الدرس:\s*(.+)$/m.exec(raw)?.[1]?.trim();
  const text = /^نص السؤال:\s*([\s\S]*?)\r?\n\s*الاختيارات:/m.exec(raw)?.[1]?.trim();
  const block = /^الاختيارات:\s*([\s\S]*?)\r?\n\s*الصور:/m.exec(raw)?.[1] ?? "";
  const options: string[] = [];
  let answer = -1;
  for (const line of block
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)) {
    const m = /^[أبجد]\s*[.、)]\s*(.+)$/.exec(line);
    if (!m) continue;
    if (/[—–-]\s*الإجابة الصحيحة\s*$/.test(m[1]!)) answer = options.length;
    options.push(m[1]!.replace(/\s*[—–-]\s*الإجابة الصحيحة\s*$/, "").trim());
  }
  if (
    ![1, 2, 3, 4].includes(unit) ||
    !level ||
    !lesson ||
    !text ||
    options.length !== 4 ||
    new Set(options).size !== 4 ||
    answer < 0
  ) {
    throw new Error("تعذّر قراءة سؤال أو اختياراته من ملف ZIP.");
  }
  const captions = new Map<string, string>();
  const imageBlock = raw.split(/^الصور:\s*$/m)[1] ?? "";
  for (const line of imageBlock.split(/\r?\n/)) {
    const m = /^\s*([^\s]+\.(?:png|jpe?g|webp))\s+[—–-]\s+(.+?)\s*$/.exec(line);
    if (m) captions.set(m[1]!, m[2]!);
  }
  return {
    unit,
    level: level as ImportedZipQuestion["level"],
    lesson,
    text,
    options,
    answer,
    captions,
  };
}

export async function parseQuestionZip(file: File): Promise<ImportedZipQuestion[]> {
  if (!file.name.toLowerCase().endsWith(".zip") || file.size > 15 * 1024 * 1024) {
    throw new Error("ارفع ملف ZIP بحجم لا يتجاوز 15 ميجابايت.");
  }
  const buffer = await file.arrayBuffer();
  const groups = new Map<string, ZipEntry[]>();
  for (const entry of entriesFromZip(buffer)) {
    const slash = entry.name.lastIndexOf("/");
    if (slash < 0) continue;
    const folder = entry.name.slice(0, slash);
    groups.set(folder, [...(groups.get(folder) ?? []), entry]);
  }
  const questions: ImportedZipQuestion[] = [];
  for (const files of groups.values()) {
    const qFile = files.find((x) => x.name.endsWith("/question.txt"));
    if (!qFile) continue;
    const parsed = parseQuestion(decoder.decode(await readZipEntry(buffer, qFile)));
    const diagrams: ImportedZipQuestion["diagrams"] = [];
    for (const [name, alt] of parsed.captions) {
      const image = files.find((x) => x.name.endsWith("/" + name));
      if (!image) throw new Error("صورة مفقودة من أحد الأسئلة: " + name);
      diagrams.push({ image: imageDataUrl(await readZipEntry(buffer, image), name), alt });
    }
    if (!diagrams.length) throw new Error("أحد الأسئلة لا يحتوي على رسمه المرفق.");
    const { captions: _captions, ...question } = parsed;
    questions.push({ ...question, diagrams });
  }
  if (!questions.length) throw new Error("لم يتم العثور على أسئلة مصنّفة داخل ملف ZIP.");
  return questions;
}
