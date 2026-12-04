import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Identity = {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

export async function signAvatars(paths: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const uniq = [...new Set(paths.filter(Boolean))];
  if (!uniq.length) return m;
  const { data } = await supabase.storage.from("avatars").createSignedUrls(uniq, 3600);
  (data ?? []).forEach((d) => {
    if (d.signedUrl && d.path) m.set(d.path, d.signedUrl);
  });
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
        m.set(d.user_id, {
          user_id: d.user_id,
          username: d.username,
          display_name: d.display_name,
          avatar_url: d.avatar_path ? (urls.get(d.avatar_path) ?? null) : null,
        }),
      );
      return m;
    },
  });
}
