import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Kabuklu } from "../components/Kabuklu";
import { GorunumSaglayici } from "../components/GorunumSaglayici";
import { DersSaglayici } from "../lib/lesson-context";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-3xl text-foreground">Sayfa bulunamadı</h1>
        <p className="mt-2 text-foreground">Aradığınız sayfa yok ya da taşınmış.</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-11 rounded-control bg-cini px-4 py-2 font-medium text-beyaz transition-colors hover:bg-cini-koyu"
          >
            Ana sayfaya dön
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
        <h1 className="text-2xl text-foreground">Sayfa yüklenemedi</h1>
        <p className="mt-2 text-foreground">
          Bir şeyler ters gitti. Yeniden deneyin ya da ana sayfaya dönün.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center min-h-11 rounded-control bg-cini px-4 py-2 font-medium text-beyaz transition-colors hover:bg-cini-koyu"
          >
            Yeniden dene
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center min-h-11 rounded-control border border-cizgi bg-beyaz px-4 py-2 font-medium text-kabuk transition-colors hover:bg-yumusak"
          >
            Ana sayfaya dön
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Fırından Taze" },
      {
        name: "description",
        content: "Öğretmen ve öğrenciler için aynı dersi paylaşan üç yapay zekâ aracı.",
      },
      { property: "og:title", content: "Fırından Taze" },
      {
        property: "og:description",
        content: "Öğretmen ve öğrenciler için aynı dersi paylaşan üç yapay zekâ aracı.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700&family=Lexend:wght@400;500&display=swap",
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
    <html lang="tr">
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
      <DersSaglayici>
        <GorunumSaglayici>
          <Kabuklu>
            <Outlet />
          </Kabuklu>
        </GorunumSaglayici>
      </DersSaglayici>
    </QueryClientProvider>
  );
}
