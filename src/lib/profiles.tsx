import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export type Identity = { user_id: string; username: string; display_name: string | null; avatar_url: string | null };

export async function signAvatars(paths: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const uniq = [...new Set(paths.filter(Boolean))];
  if (!uniq.length) return m;
  const { data } = await supabase.storage.from("avatars").createSignedUrls(uniq, 3600);
  (data ?? []).forEach((d) => { if (d.signedUrl && d.path) m.set(d.path, d.signedUrl); });
  return m;
}

/** Current public identity (display name + avatar) for a set of users. */
export function useIdentities(ids: string[]) {
  const key = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ["identities", key],
    enabled: key.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_identities", { _ids: key });
      if (error) throw error;
      const urls = await signAvatars((data ?? []).map((d) => d.avatar_path ?? ""));
      const m = new Map<string, Identity>();
      (data ?? []).forEach((d) =>
        m.set(d.user_id, { user_id: d.user_id, username: d.username, display_name: d.display_name, avatar_url: d.avatar_path ? urls.get(d.avatar_path) ?? null : null }),
      );
      return m;
    },
  });
}

export function Avatar({ url, name, size = 24 }: { url?: string | null | undefined; name?: string | undefined; size?: number }) {
  return url ? (
    <img src={url} alt={name ?? ""} width={size} height={size} style={{ width: size, height: size }} className="shrink-0 rounded-full border border-primary/40 object-cover" />
  ) : (
    <span style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-full border border-primary/30 bg-gradient-to-br from-primary/25 to-accent/25 text-primary">
      <UserRound style={{ width: size * 0.6, height: size * 0.6 }} />
    </span>
  );
}

export function AuthorChip({ userId, fallback, identity }: { userId: string; fallback: string; identity?: Identity | undefined }) {
  const name = identity?.display_name || identity?.username || fallback;
  return (
    <Link to="/profile/$userId" params={{ userId }} className="inline-flex min-w-0 items-center gap-1.5 hover:text-foreground">
      <Avatar url={identity?.avatar_url} name={name} size={22} />
      <span dir="auto" className="truncate">{name}</span>
      {identity?.username && identity.display_name && <bdi dir="ltr" className="text-[10px] opacity-70">@{identity.username}</bdi>}
    </Link>
  );
}
