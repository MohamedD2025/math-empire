import type { QuestionDiagram } from "@/lib/question-diagrams";

export type TestQuestion = {
  id: number;
  text: string;
  options: string[];
  answer: number;
  selected?: number;
  diagrams?: QuestionDiagram[];
};

export const fmt = (opt: string) =>
  /[\u0600-\u06FF]/.test(opt) ? opt : String.fromCharCode(96) + opt + String.fromCharCode(96);
