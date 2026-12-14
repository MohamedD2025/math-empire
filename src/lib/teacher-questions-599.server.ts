import QUESTIONS_JSON from "@/data/teacher-questions-599.json";
export const QUESTIONS = QUESTIONS_JSON as Array<{
  sourceNumber:number;unit:number;level:"easy"|"medium"|"hard";lesson:string;text:string;options:string[];answer:number;diagrams:[];
}>;
