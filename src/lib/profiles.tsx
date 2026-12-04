import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import type { Identity } from "@/lib/identity";

export function Avatar({
  url,
  name,
  size = 24,
}: {
  url?: string | null | undefined;
  name?: string | undefined;
  size?: number;
}) {
  return url ? (
    <img
      src={url}
      alt={name ?? ""}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full border border-primary/40 object-cover"
    />
  ) : (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full border border-primary/30 bg-gradient-to-br from-primary/25 to-accent/25 text-primary"
    >
      <UserRound style={{ width: size * 0.6, height: size * 0.6 }} />
    </span>
  );
}

export function AuthorChip({
  userId,
  fallback,
  identity,
}: {
  userId: string;
  fallback: string;
  identity?: Identity | undefined;
}) {
  const name = identity?.display_name || identity?.username || fallback;
  return (
    <Link
      to="/profile/$userId"
      params={{ userId }}
      className="inline-flex min-w-0 items-center gap-1.5 hover:text-foreground"
    >
      <Avatar url={identity?.avatar_url} name={name} size={22} />
      <span dir="auto" className="truncate">
        {name}
      </span>
      {identity?.username && identity.display_name && (
        <bdi dir="ltr" className="text-[10px] opacity-70">
          @{identity.username}
        </bdi>
      )}
    </Link>
  );
}
