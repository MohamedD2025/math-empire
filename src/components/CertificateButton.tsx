import { useState } from "react";
import { Award, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { CertKind } from "@/lib/achievements";
import { renderCertificate, type CertificateContent } from "@/lib/certificate-themes";

async function studentName() {
  const { data: u } = await supabase.auth.getUser();
  const id = u.user?.id;
  if (!id) return "";
  const { data } = await supabase.rpc("public_profile", { _user_id: id });
  const row = data?.[0];
  return row?.display_name || row?.username || "";
}

async function loadImg(src: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  return img;
}

const CERTIFICATE_TEMPLATES: Record<CertKind, { original: string; fallback: string }> = {
  easy: { original: "/certificates/easy.webp", fallback: "/certificates/easy.svg" },
  medium: { original: "/certificates/medium.webp", fallback: "/certificates/medium.svg" },
  hard: { original: "/certificates/hard.webp", fallback: "/certificates/hard.svg" },
};

async function buildPdf(content: Omit<CertificateContent, "logo" | "template">) {
  const W = 1920;
  const H = 1080;
  const templateConfig = CERTIFICATE_TEMPLATES[content.theme as CertKind];
  if (!templateConfig) throw new Error("قالب الشهادة غير متاح لهذا المستوى.");

  const recipientName = content.name.trim();
  if (!recipientName) throw new Error("تعذّر تحديد اسم صاحب الشهادة.");
  let template: HTMLImageElement;
  let templateIsOriginal = true;
  try {
    template = await loadImg(templateConfig.original);
  } catch {
    // Keep certificate downloads working until the original artwork files are present.
    templateIsOriginal = false;
    template = await loadImg(templateConfig.fallback);
  }

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) throw new Error("تعذّر تجهيز تصميم الشهادة.");
  renderCertificate(g, W, H, { ...content, name: recipientName, template, templateIsOriginal });

  const { jsPDF } = await import("jspdf");
  const pageWidth = 297;
  const pageHeight = (pageWidth * 9) / 16;
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [pageWidth, pageHeight],
  });
  pdf.addImage(c.toDataURL("image/jpeg", 0.96), "JPEG", 0, 0, pageWidth, pageHeight);
  return pdf.output("blob");
}

async function download(blobP: Promise<Blob>) {
  const blob = await blobP;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Math-Empire-Certificate-16x9.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const btnCls =
  "inline-flex items-center gap-2 rounded-md bg-[#C9A227] px-5 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50";

export function AchievementCertificateButton({
  kind,
  heading,
  reason,
  label,
}: {
  kind: CertKind;
  heading: string;
  reason: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      await download(
        buildPdf({
          name: await studentName(),
          custom: { heading, reason },
          theme: kind,
        }),
      );
    } catch {
      toast.error("تعذّر إنشاء الشهادة");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button onClick={go} disabled={busy} className={btnCls}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />}{" "}
      {label ?? `تحميل ${heading}`}
    </button>
  );
}
