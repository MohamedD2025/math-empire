import { useRef, useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { startAttempt, submitAnswer } from "@/lib/points.functions";
import { EASY_BANK, MEDIUM_BANK, HARD_BANK, type BankQuestion } from "@/lib/test-bank";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { CertificateButton } from "@/components/CertificateButton";
import { JustEarned } from "@/components/MyCertificates";
import { maxStreak } from "@/lib/achievements";
import { fmt, QuestionText, type TestQuestion } from "@/components/QuestionText";

export const UNIT_LABEL = "الوحدة الأولى";
const UNITS = [
  { id: 1, label: "الوحدة الأولى: الأعداد والعمليات عليها" },
  { id: 2, label: "الوحدة الثانية: الجبر" },
  { id: 3, label: "الوحدة الثالثة: الهندسة" },
  { id: 4, label: "الوحدة الرابعة: الإحصاء" },
];
const BANK_BY_LEVEL: Record<"easy" | "medium" | "hard", BankQuestion[]> = {
  easy: EASY_BANK,
  medium: MEDIUM_BANK,
  hard: HARD_BANK,
};
/** Questions belong to a unit by their lesson number prefix (e.g. "2-3 ..." → unit 2). */
let EXTRA: (BankQuestion & { unit: number; level: string })[] = [];
¶»§q«^