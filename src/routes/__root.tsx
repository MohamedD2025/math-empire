import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { DeletedAccountWatcher } from "@/components/DeletedAccountWatcher";
import { InstallPrompt } from "@/components/InstallPrompt";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

const ICON_VERSION = "2";

const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700&family=Inter+Tight:wght@400;500;600&display=swap";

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
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Fonts are preloaded here and applied by the non-blocking script below,
      // so the Google Fonts stylesheet no longer delays the first paint.
      { rel: "preload", as: "style", href: FONTS_HREF },
      // Global site icon. The ?v= suffix busts the browser's aggressive favicon cache,
      // so bump it whenever the icon files in /public change.
      { rel: "icon", href: `/favicon.ico?v=${ICON_VERSION}`, sizes: "any" },
      {
        rel: "icon",
        href: `/favicon-32x32.png?v=${ICON_VERSION}`,
        type: "image/png",
        sizes: "32x32",
      },
      {
        rel: "icon",
        href: `/favicon-48x48.png?v=${ICON_VERSION}`,
        type: "image/png",
        sizes: "48x48",
      },
      {
        rel: "icon",
        href: `/icon-192.png?v=${ICON_VERSION}`,
        type: "image/png",
        sizes: "192x192",
      },
      {
        rel: "apple-touch-icon",
        href: `/apple-touch-icon.png?v=${ICON_VERSION}`,
        sizes: "180x180",
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [
      {
        children: `(function(){var l=document.createElement('link');l.rel='stylesheet';l.href=${JSON.stringify(FONTS_HREF)};document.head.appendChild(l);})();`,
      },
    ],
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

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <DeletedAccountWatcher />
      <InstallPrompt />
      <Outlet />
      <footer className="border-t border-border px-5 py-6 text-center text-muted-foreground">
        <span className="gold-credit">
          Created by Mohamed Dawaba F
          <svg className="gold-heart" viewBox="0 0 32 29" aria-hidden="true">
            <path
              d="M16 28.5C15.4 28.5 14.8 28.3 14.4 27.8 10.4 24.3 1 16.1 1 9.3 1 4.7 4.7 1 9.3 1 11.9 1 14.4 2.3 16 4.3 17.6 2.3 20.1 1 22.7 1 27.3 1 31 4.7 31 9.3 31 16.1 21.6 24.3 17.6 27.8 17.2 28.3 16.6 28.5 16 28.5Z"
              fill="url(#goldHeartGrad)"
            />
            <defs>
              <linearGradient id="goldHeartGrad" x1="0" y1="0" x2="32" y2="29" gradientUnits="userSpaceOnUse">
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
    </QueryClientProvider>
  );
}
