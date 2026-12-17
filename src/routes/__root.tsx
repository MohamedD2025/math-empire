import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";

import { Toaster } from "@/components/ui/sonner";
import { OnlinePresenceProvider } from "@/lib/online-presence";
import { SessionProvider } from "@/components/SessionProvider";
import { SoftClickSound } from "@/components/SoftClickSound";
import { DeletedAccountWatcher } from "@/components/DeletedAccountWatcher";
import { InstallPrompt } from "@/components/InstallPrompt";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useSession } from "@/hooks/useSession";

function sanitizeAnalyticsEvent(event: BeforeSendEvent) {
  const url = new URL(event.url, window.location.origin);

  // Profile URLs can contain a user ID. Do not send those page views.
  if (url.pathname.startsWith("/profile/")) return null;

  // Query strings may contain tokens or other user-provided identifiers.
  url.search = "";
  url.hash = "";
  return { ...event, url: url.toString() };
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Math Empire | رياضيات الصف الثالث الإعدادي" },
      {
        name: "description",
        content:
          "Math Empire منصة لتعلم الرياضيات لطلاب الصف الثالث الإعدادي: اختبارات سهلة ومتوسطة وصعبة، ومساعد ذكي اسمه MODY، ومجتمع لطلاب الرياضيات.",
      },
      { property: "og:title", content: "Math Empire" },
      {
        property: "og:description",
        content: "اختبارات ومساعد ذكي ومجتمع لطلاب رياضيات الصف الثالث الإعدادي.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "google", content: "notranslate" },
      { name: "theme-color", content: "#0f172a" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Math Empire" },
      {
        name: "google-site-verification",
        content: "Yyo6foXp9JOiQsO66KY4jrigAVQEf8OsG0iVKLQXoiE",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preload", as: "image", href: "/icon-192-82.webp" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" translate="no" className="dark notranslate">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AuthenticatedOutlet() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isPublicEntry =
    pathname === "/" ||
    pathname === "/auth" ||
    pathname === "/privacy" ||
    pathname.startsWith("/api/");

  useEffect(() => {
    if (!loading && !session && !isPublicEntry) {
      navigate({ to: "/auth", replace: true });
    }
  }, [loading, session, isPublicEntry, navigate]);

  if (!isPublicEntry && (loading || !session)) {
    return (
      <main className="hero-surface flex min-h-screen items-center justify-center px-5">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
        <span className="sr-only">جارٍ التحقق من تسجيل الدخول...</span>
      </main>
    );
  }

  return <Outlet />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Register once for every visitor, not only after opening the notifications
  // controls. The same URL/scope is reused by the push-subscription flow.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const registerServiceWorker = () => {
      void navigator.serviceWorker
        .register("/service-worker.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // The app remains usable when service workers are unavailable.
        });
    };

    if (document.readyState === "complete") {
      registerServiceWorker();
    } else {
      window.addEventListener("load", registerServiceWorker, { once: true });
    }

    return () => window.removeEventListener("load", registerServiceWorker);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <SoftClickSound />
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <DeletedAccountWatcher />
        <InstallPrompt />
        <OnlinePresenceProvider>
          <Outlet />
        </OnlinePresenceProvider>
        <Analytics beforeSend={sanitizeAnalyticsEvent} />
        <footer className="border-t border-border px-5 py-6 text-center text-muted-foreground">
          <Link
            to="/privacy"
            className="mb-3 inline-flex rounded-md px-3 py-2 text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            سياسة الخصوصية
          </Link>
          <span className="gold-credit">
            Created By Mohamed Dawaba F
            <svg className="gold-heart" viewBox="0 0 32 29" aria-hidden="true">
              <path
                d="M16 28.5C15.4 28.5 14.8 28.3 14.4 27.8 10.4 24.3 1 16.1 1 9.3 1 4.7 4.7 1 9.3 1 11.9 1 14.4 2.3 16 4.3 17.6 2.3 20.1 1 22.7 1 27.3 1 31 4.7 31 9.3 31 16.1 21.6 24.3 17.6 27.8 17.2 28.3 16.6 28.5 16 28.5Z"
                fill="url(#goldHeartGrad)"
              />
              <defs>
                <linearGradient
                  id="goldHeartGrad"
                  x1="0"
                  y1="0"
                  x2="32"
                  y2="29"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0" stopColor="#b8860b" />
                  <stop offset="0.25" stopColor="#d4af37" />
                  <stop offset="0.45" stopColor="#fff3b0" />
                  <stop offset="0.6" stopColor="#f7e08b" />
                  <stop offset="0.8" stopColor="#d4af37" />
                  <stop offset="1" stopColor="#8a6a1f" />
                </linearGradient>
              </defs>
            </svg>
            R MR: Mohamed Barseem
          </span>
        </footer>
        <Toaster position="top-center" />
      </SessionProvider>
    </QueryClientProvider>
  );
}
