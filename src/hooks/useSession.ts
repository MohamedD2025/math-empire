import { useContext } from "react";
import { SessionContext } from "./session-context";

export function useSession() {
  const value = useContext(SessionContext);
  // All app routes are rendered beneath SessionProvider in the root route.
  return value ?? { session: null, loading: true, user: null };
}
