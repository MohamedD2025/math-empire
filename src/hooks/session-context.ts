import { createContext } from "react";
import type { Session } from "@supabase/supabase-js";

export type SessionState = {
  session: Session | null;
  loading: boolean;
  user: Session["user"] | null;
};

export const SessionContext = createContext<SessionState | null>(null);
