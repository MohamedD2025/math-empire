import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ALLOWED_EXT, MAX_FILE, bytesMatchExt, extOf } from "./community-files";

// Server-side check after upload: the stored object exists, belongs to the caller,
// has the expected size and real file signature. Invalid objects are deleted.
export const verifyCommunityUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ path: z.string().min(3).max(300), size: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    const ext = extOf(data.path);
    if (!data.path.startsWith(`${context.userId}/`) || !(ALLOWED_EXT as readonly string[]).includes(ext) || data.size > MAX_FILE) {
      return { ok: false as const, error: "invalid" };
    }
    const bucket = context.supabase.storage.from("community-files");
    const { data: blob, error } = await bucket.download(data.path);
    const fail = async (reason: string) => {
      await bucket.remove([data.path]);
      return { ok: false as const, error: reason };
    };
    if (error || !blob) return fail("missing");
    if (blob.size !== data.size) return fail("size_mismatch");
    const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    if (!bytesMatchExt(head, ext)) return fail("bad_signature");
    return { ok: true as const };
  });
