import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const isServer = typeof window === "undefined";
  const connection =
    typeof navigator === "undefined"
      ? undefined
      : (
          navigator as Navigator & {
            connection?: {
              saveData?: boolean;
              effectiveType?: string;
            };
          }
        ).connection;
  const isDataSaverEnabled = Boolean(connection?.saveData);
  const isSlowConnection = ["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
  const useDataSaver = isDataSaverEnabled || isSlowConnection;

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60_000,
        // The server QueryClient is request-scoped; on browsers, release
        // inactive page data sooner to keep memory usage predictable.
        gcTime: isServer ? Infinity : 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Avoid speculative downloads when the browser reports a constrained
    // connection or Data Saver mode. Normal connections keep intent preloading.
    defaultPreload: useDataSaver ? false : "intent",
    defaultPreloadStaleTime: 30_000,
  });

  return router;
};
