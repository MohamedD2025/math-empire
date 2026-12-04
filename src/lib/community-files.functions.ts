import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ALLOWED_EXT, MAX_FILE, bytesMatchExt, extOf } from "./community-files";
import { filterVisibleStoragePaths } from "./storage-visibility";

export const getCommunityAttachmentUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        paths: z.array(z.string().min(1).max(300)).max(500),
        download: z.union([z.string().max(255), z.boolean()]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const requestedPaths = [...new Set(data.paths)];
    if (!requestedPaths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { data: posts, error } = await context.supabase
      .from("community_posts")
      .select("attachment_path")
      .in("attachment_path", requestedPaths);
    if (error) throw new Error("Unable to verify community attachment access.");

    const paths = filterVisibleStoragePaths(
      requestedPaths,
      (posts ?? []).map((post) => post.attachment_path),
    );
    if (!paths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: files, error: signingError } = await supabaseAdmin.storage
      .from("community-files")
      .createSignedUrls(
        paths,
        data.download === undefined ? 3600 : 300,
        data.download === undefined ? undefined : { download: data.download },
      );
    if (signingError) throw new Error("Unable to prepare community attachments.");

    return {
      urls: (files ?? []).flatMap((file) =>
        file.path && file.signedUrl ? [{ path: file.path, signedUrl: file.signedUrl }] : [],
      ),
    };
  });

// Server-side check after upload: the stored object exists, belongs to the caller,
// has the expected size and real file signature. Invalid objects are deleted.
export const verifyCommunityUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z.object({ path: z.string().min(3).max(300), size: z.number().int().positive() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const ext = extOf(data.path);
    if (
      !data.path.startsWith(`${context.userId}/`) ||
      !(ALLOWED_EXT as readonly string[]).includes(ext) ||
      data.size > MAX_FILE
    ) {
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
