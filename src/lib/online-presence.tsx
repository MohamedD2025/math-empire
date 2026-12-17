import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";

const OnlineUsersContext = createContext<ReadonlySet<string>>(new Set());

/** Shares one Realtime Presence connection across the application. */
export function OnlinePresenceProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(() => new Set());
  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setOnlineUsers(new Set());
      return;
    }

    let active = true;
    const channel = supabase.channel("math-empire-online-users", {
      config: { presence: { key: userId } },
    });
    const syncOnlineUsers = () => {
      if (!active) return;

      const nextIds = Object.keys(channel.presenceState());
      setOnlineUsers((currentUsers) => {
        if (
          currentUsers.size === nextIds.length &&
          nextIds.every((id) => currentUsers.has(id))
        ) {
          return currentUsers;
        }
        return new Set(nextIds);
      });
    };

    channel
      .on("presence", { event: "sync" }, syncOnlineUsers)
      .on("presence", { event: "join" }, syncOnlineUsers)
      .on("presence", { event: "leave" }, syncOnlineUsers)
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        void channel
          .track({ user_id: userId, online_at: new Date().toISOString() })
          .then((result) => {
            if (active && result === "ok") syncOnlineUsers();
          })
          .catch(() => {
            // Presence must never interrupt the app.
          });
      });

    return () => {
      active = false;
      setOnlineUsers(new Set());
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  return <OnlineUsersContext.Provider value={onlineUsers}>{children}</OnlineUsersContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useIsUserOnline(userId?: string) {
  const onlineUsers = useContext(OnlineUsersContext);
  return !!userId && onlineUsers.has(userId);
}
