import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ALLOWED_EXT, MAX_FILE, MIME_BY_EXT, bytesMatchExt, extOf } from "./community-files";
import { filterLinkedGroupChatAttachmentPaths } from "./group-chat-attachments";

const AUDIO_EXT = ["webm", "ogg", "m4a"] as const;
const AUDIO_MIME: Record<string, string> = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
};
function audioMatches(h: Uint8Array, ext: string) {
  if (ext === "webm") return h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3;
  if (ext === "ogg") return h[0] === 0x4f && h[1] === 0x67 && h[2] === 0x67 && h[3] === 0x53;
  if (ext === "m4a") return h[4] === 0x66 && h[5] === 0x74 && h[6] === 0x79 && h[7] === 0x70;
  return false;
}

const BUCKET = "group-chat-files";

const attachmentSchema = z.object({
  path: z.string().min(3).max(300),
  name: z.string().min(1).max(200),
  size: z.number().int().positive().max(MAX_FILE),
});

export const sendGroupChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        body: z.string().max(2000),
        attachment: attachmentSchema.nullable(),
        replyTo: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const body = data.body.trim();
    const att = data.attachment;
    if (!body && !att) return { ok: false as const, error: "empty" };
    if (att) {
      const ext = extOf(att.path);
      const bucket = context.supabase.storage.from(BUCKET);
      const reject = async (error: string) => {
        await bucket.remove([att.path]);
        return { ok: false as const, error };
      };
      const isAudio = (AUDIO_EXT as readonly string[]).includes(ext);
      if (
        !att.path.startsWith(`${context.userId}/`) ||
        att.path.includes("..") ||
        !(isAudio || (ALLOWED_EXT as readonly string[]).includes(ext)) ||
        extOf(att.name) !== ext
      ) {
        return reject("invalid_type");
      }
      const { data: blob, error } = await bucket.download(att.path);
      if (error || !blob) return reject("missing");
      if (blob.size !== att.size || blob.size > MAX_FILE) return reject("size");
      const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      if (isAudio ? !audioMatches(head, ext) : !bytesMatchExt(head, ext))
        return reject("bad_signature");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let replyTo: string | null = null;
    if (data.replyTo) {
      const { data: orig } = await context.supabase
        .from("group_chat_messages")
        .select("id")
        .eq("id", data.replyTo)
        .maybeSingle();
      replyTo = orig?.id ?? null;
    }
    const { data: savedMessage, error } = await supabaseAdmin
      .from("group_chat_messages")
      .insert({
        reply_to_id: replyTo,
        user_id: context.userId,
        body,
        attachment_path: att?.path ?? null,
        attachment_name: att?.name ?? null,
        attachment_type: att
          ? (MIME_BY_EXT[extOf(att.path)] ?? AUDIO_MIME[extOf(att.path)] ?? null)
          : null,
        attachment_size: att?.size ?? null,
      })
      .select("id, user_id, body, attachment_name")
      .single();
    if (error || !savedMessage) {
      console.error(error);
      return { ok: false as const, error: "save_failed" };
    }
    try {
      const { sendGroupChatPushNotifications } = await import("./web-push.server");
      await sendGroupChatPushNotifications(savedMessage);
    } catch (pushError) {
      // Push delivery is best-effort and must never undo a successfully saved chat message.
      console.error("[Group Chat] Push notification delivery failed:", pushError);
    }
    return { ok: true as const };
  });

export const signGroupChatAttachments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ paths: z.array(z.string().min(1).max(300)).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const requestedPaths = [...new Set(data.paths)];
    if (!requestedPaths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { data: messages, error } = await context.supabase
      .from("group_chat_messages")
      .select("attachment_path")
      .in("attachment_path", requestedPaths);
    if (error) throw new Error("Unable to verify group-chat attachments.");

    const paths = filterLinkedGroupChatAttachmentPaths(
      requestedPaths,
      (messages ?? []).map((message) => message.attachment_path),
    );
    if (!paths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: files, error: signingError } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrls(paths, 3600);
    if (signingError) throw new Error("Unable to prepare group-chat attachments.");

    return {
      urls: (files ?? []).flatMap((file) =>
        file.path && file.signedUrl ? [{ path: file.path, signedUrl: file.signedUrl }] : [],
      ),
    };
  });

export const teacherListGroupChat = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("group_chat_messages")
      .select(
        "id, user_id, body, attachment_path, attachment_name, attachment_size, created_at, reply_to_id",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const msgs = (rows ?? []).reverse();
    const { data: reactions } = msgs.length
      ? await supabaseAdmin
          .from("group_chat_reactions")
          .select("message_id, user_id, emoji")
          .in(
            "message_id",
            msgs.map((m) => m.id),
          )
      : { data: [] };
    const ids = [...new Set(msgs.map((m) => m.user_id))];
    const { data: idents } = ids.length
      ? await supabaseAdmin.rpc("public_identities", { _ids: ids })
      : { data: [] };
    const avatarPaths = (idents ?? []).map((i) => i.avatar_path).filter((p): p is string => !!p);
    const attPaths = msgs.map((m) => m.attachment_path).filter((p): p is string => !!p);
    const sign = async (bucket: string, paths: string[]) => {
      const m = new Map<string, string>();
      if (!paths.length) return m;
      const { data: s } = await supabaseAdmin.storage.from(bucket).createSignedUrls(paths, 3600);
      (s ?? []).forEach((x) => {
        if (x.signedUrl && x.path) m.set(x.path, x.signedUrl);
      });
      return m;
    };
    const [av, at] = await Promise.all([sign("avatars", avatarPaths), sign(BUCKET, attPaths)]);
    const identities = (idents ?? []).map((i) => ({
      user_id: i.user_id,
      username: i.username,
      display_name: i.display_name,
      avatar_url: i.avatar_path ? (av.get(i.avatar_path) ?? null) : null,
    }));
    return {
      messages: msgs.map((m) => ({
        ...m,
        attachment_url: m.attachment_path ? (at.get(m.attachment_path) ?? null) : null,
      })),
      identities,
      reactions: reactions ?? [],
    };
  });

export const teacherDeleteGroupMessage = createServerFn({ method: "POST" })
  .validator((d) =>
    z.object({ token: z.string().min(10).max(200), id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("group_chat_messages")
      .select("attachment_path")
      .eq("id", data.id)
      .maybeSingle();
    const { error } = await supabaseAdmin.from("group_chat_messages").delete().eq("id", data.id);
    if (error) throw error;
    if (row?.attachment_path)
      await supabaseAdmin.storage.from(BUCKET).remove([row.attachment_path]);
    return { ok: true };
  });

export const teacherDeleteAllGroupMessages = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const paths = new Set<string>();
    let count = 0;
    for (let offset = 0; ; offset += 1000) {
      const { data: rows, error } = await supabaseAdmin
        .from("group_chat_messages")
        .select("id, attachment_path")
        .order("id", { ascending: true })
        .range(offset, offset + 999);
      if (error) throw error;
      count += rows.length;
      rows.forEach((row) => {
        if (row.attachment_path) paths.add(row.attachment_path);
      });
      if (rows.length < 1000) break;
    }

    const { error: reactionsError } = await supabaseAdmin
      .from("group_chat_reactions")
      .delete()
      .not("message_id", "is", null);
    if (reactionsError) throw reactionsError;

    const { error: deleteError } = await supabaseAdmin
      .from("group_chat_messages")
      .delete()
      .not("id", "is", null);
    if (deleteError) throw deleteError;

    const allPaths = [...paths];
    for (let i = 0; i < allPaths.length; i += 100) {
      const { error } = await supabaseAdmin.storage.from(BUCKET).remove(allPaths.slice(i, i + 100));
      if (error) throw new Error("تم حذف الرسائل، لكن تعذّر حذف بعض المرفقات.");
    }
    return { ok: true, count };
  });
