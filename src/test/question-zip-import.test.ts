import { describe, expect, it } from "vitest";
import { parseQuestionZip } from "@/lib/question-zip-import";

function zipStored(files: Array<{ name: string; text: string }>) {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  let centralSize = 0;

  for (const file of files) {
    const name = enc.encode(file.name);
    const data = enc.encode(file.text);
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    locals.push(local);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);
    centrals.push(central);
    offset += local.length;
    centralSize += central.length;
  }

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const all = new Uint8Array(offset + centralSize + end.length);
  let cursor = 0;
  for (const part of [...locals, ...centrals, end]) {
    all.set(part, cursor);
    cursor += part.length;
  }
  const file = new File([all], "sample.zip", { type: "application/zip" });
  Object.defineProperty(file, "arrayBuffer", { value: async () => all.buffer });
  return file;
}

describe("classified question ZIP importer", () => {
  it("accepts classified questions from unit four", async () => {
    const question = [
      "الوحدة: 4",
      "المستوى: medium",
      "الدرس: 4-1 مقاييس التشتت",
      "نص السؤال: ما المدى؟",
      "الاختيارات:",
      "أ. 2",
      "ب. 3 — الإجابة الصحيحة",
      "ج. 4",
      "د. 5",
      "الصور:",
      "diagram.png — رسم بياني",
    ].join("\n");
    const zip = zipStored([
      { name: "questions/q1/question.txt", text: question },
      { name: "questions/q1/diagram.png", text: "png-bytes" },
    ]);
    const parsed = await parseQuestionZip(zip);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.unit).toBe(4);
    expect(parsed[0]?.diagrams).toHaveLength(1);
  });

  it("preserves lesson, difficulty, answer, choices, and image", async () => {
    const question = [
      "الوحدة: 1",
      "المستوى: easy",
      "الدرس: 1-1 قوى القوى",
      "نص السؤال: ما ناتج 2 × 2؟",
      "الاختيارات:",
      "أ. 3",
      "ب. 4 — الإجابة الصحيحة",
      "ج. 5",
      "د. 6",
      "الصور:",
      "diagram.png — رسم توضيحي للسؤال",
    ].join("\n");
    const zip = zipStored([
      { name: "questions/q1/question.txt", text: question },
      { name: "questions/q1/diagram.png", text: "png-bytes" },
    ]);
    const parsed = await parseQuestionZip(zip);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      unit: 1,
      level: "easy",
      lesson: "1-1 قوى القوى",
      text: "ما ناتج 2 × 2؟",
      options: ["3", "4", "5", "6"],
      answer: 1,
    });
    expect(parsed[0]?.diagrams).toHaveLength(1);
    expect(parsed[0]?.diagrams[0]?.image).toMatch(/^data:image\/png;base64,/);
    expect(parsed[0]?.diagrams[0]?.alt).toBe("رسم توضيحي للسؤال");
  });
});
