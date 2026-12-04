// Shared (browser + server) rules for Community attachments.
export const ALLOWED_EXT = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "xls",
  "xlsx",
  "png",
  "jpg",
  "jpeg",
] as const;
export const MAX_FILE = 10 * 1024 * 1024;

export const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

const SIG = {
  pdf: [0x25, 0x50, 0x44, 0x46], // %PDF
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpg: [0xff, 0xd8, 0xff],
  zip: [0x50, 0x4b, 0x03, 0x04], // docx/pptx/xlsx
  ole: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], // doc/ppt/xls
};
const SIG_BY_EXT: Record<string, number[]> = {
  pdf: SIG.pdf,
  png: SIG.png,
  jpg: SIG.jpg,
  jpeg: SIG.jpg,
  docx: SIG.zip,
  pptx: SIG.zip,
  xlsx: SIG.zip,
  doc: SIG.ole,
  ppt: SIG.ole,
  xls: SIG.ole,
};

export const extOf = (name: string) =>
  name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";

export const isPreviewableImage = (name: string) => ["png", "jpg", "jpeg"].includes(extOf(name));

/** Checks the real file contents (magic bytes) match the extension. */
export function bytesMatchExt(head: Uint8Array, ext: string) {
  const sig = SIG_BY_EXT[ext];
  return sig !== undefined && sig.every((b, i) => head[i] === b);
}

export async function validateLocalFile(file: File): Promise<string | null> {
  const ext = extOf(file.name);
  if (!(ALLOWED_EXT as readonly string[]).includes(ext))
    return "نوع الملف غير مدعوم · Unsupported file type.";
  if (file.size === 0) return "الملف فارغ · The file is empty.";
  if (file.size > MAX_FILE) return "الملف أكبر من 10 ميجابايت · File is larger than 10 MB.";
  if (file.type && /(javascript|html|svg|x-msdownload|x-sh|executable)/i.test(file.type))
    return "نوع الملف غير آمن · Unsafe file type.";
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!bytesMatchExt(head, ext))
    return "محتوى الملف لا يطابق نوعه أو الملف تالف · File content doesn't match its type.";
  return null;
}
