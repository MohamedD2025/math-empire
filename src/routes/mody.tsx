import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Bot, ImagePlus, MessageSquarePlus, Send, User2, X } from "lucide-react";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { MarkdownText } from "@/components/MarkdownText";
import { detectDir } from "@/lib/text-direction";
import { CopyButton } from "@/components/CopyButton";
import { VoiceTextarea } from "@/components/VoiceTextarea";
import { useSession } from "@/hooks/useSession";
import {
  getModyChat,
  sendModyMessage,
  startModyChat,
} from "@/lib/mody.functions";

export const Route = createFileRoute("/mody")({
  head: () => ({
    meta: [
      { title: "MODY | مساعدك الذكي في الرياضيات" },
      {
        name: "description",
        content:
          "اسأل MODY، مساعد الرياضيات الذكي في Math Empire، عن أي مسألة في منهج الصف الثالث الإعدادي واحصل على شرح خطوة بخطوة.",
      },
      { property: "og:title", content: "MODY | مساعدك الذكي في الرياضيات" },
      {
        property: "og:description",
        content:
          "اكتب مسألتك لـ MODY واحصل على طريقة الحل والشرح والأخطاء الشائ¶»§q«^