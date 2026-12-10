import { useState } from "react";
import { Award, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import logoAsset from "@/assets/math-empire-site-logo.png.asset.json";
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

async function buildPdf(content: Omit<CertificateContent, "logo">) {
  const W = 2480,
    H = 1754;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  let logo: HTMLImageElement | null = null;
  try {
    logo = await loadImg(logoAsset.url);
  } catch {
    /* logo optional */
  }
  renderCertificate(g, W, H, { ...content, logo });
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  pdf.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 297, 210);
  return pdf.output("blob");
}

async function download(blobP: Promise<Blob>) {
  const blob = await blobP;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Math-Empire-Certificate.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const btnCls =
  "inline-flex items-center gap-2 rounded-md bg-[#C9A227] px-5 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50";

export function CertificateButton({ title, score }: { title: string; score: number }) {
  const [busy, setBusy] = useState(false);
  if (score < 90) return null;
  async function go() {
    setBusy(true);
    try {
      await download(buildPdf({ name: await studentName(), title, score }));
    } catch {
      toast.error("تعذّر إنشاء الشهادة");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button onClick={go} disabled={busy} className={btnCls}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />} تحميل
      شهادة التقدير
    </button>
  );
}

export function AchievementCertificateButton({
  kind,
  heading,
  reason,
  label,
  certificateId,
}: {
  kind: CertKind;
  heading: string;
  reason: string;
  label?: string;
  certificateId?: string;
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
          ...(certificateId ? { certificateId } : {}),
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
