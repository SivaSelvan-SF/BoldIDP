import { defineConfig, passthroughImageService } from "astro/config";
import { appendFileSync, existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import nimbus, {
  defineConfig as defineNimbusConfig,
} from "@cloudflare/nimbus-docs";
import { tableScroll } from "@cloudflare/nimbus-docs/markdown";
import rawSidebarItems from "./bold-idp-toc.json";

const basePath = process.env.BASE_PATH || "/";
const basePrefix = basePath.replace(/\/+$/, "");
const latestRelease = "v1-0-0";

const latestNotes = `/release-notes/${latestRelease}`;

/** Short addresses -> current pages. Every target must be a page that exists (no chains, no 404s). */
const redirectMap: Record<string, string> = {
  // Replaced by Docker and Windows (nginx) deployment
  "/admin-guide/deployment/iis": "/admin-guide/deployment/windows",
  "/admin-guide/deployment/azure-app-service": "/admin-guide/deployment/docker",
  "/": "/overview",
  "/index": "/overview",
  "/release-notes": latestNotes,
  // Merged into Documents and Review and approval
  "/user-guide/upload-documents": "/user-guide/documents",
  "/user-guide/documents-list": "/user-guide/documents",
  "/user-guide/document-viewer": "/user-guide/documents",
  "/user-guide/document-actions": "/user-guide/documents",
  "/user-guide/review-queue": "/user-guide/review-and-approval",
  "/user-guide/review-workspace": "/user-guide/review-and-approval",
  "/user-guide/review-outcomes": "/user-guide/review-and-approval",
  "/user-guide/export": "/user-guide/review-and-approval",
  // Watched folders are hidden in this release
  "/user-guide/integrations/watched-folders": "/user-guide/integrations/overview",
  "/admin-guide/sources/watched-folders": "/user-guide/integrations/overview",
  // Merged into Analytics and monitoring
  "/user-guide/analytics": "/user-guide/analytics-and-monitoring",
  "/user-guide/monitor": "/user-guide/analytics-and-monitoring",
  // Merged into Administration
  "/admin-guide/users": "/admin-guide/administration",
  "/admin-guide/roles": "/admin-guide/administration",
  "/admin-guide/organizations": "/admin-guide/administration",
  "/admin-guide/ai-settings": "/admin-guide/administration",
  "/admin-guide/audit-log": "/admin-guide/administration",
  // Merged into Schemas
  "/admin-guide/schemas/catalog": "/admin-guide/schemas",
  "/admin-guide/schemas/edit-schema": "/admin-guide/schemas",
  "/admin-guide/schemas/classification": "/admin-guide/schemas",
  // Merged into Getting started
  "/user-guide/sign-in": "/user-guide/getting-started",
  "/user-guide/accept-invitation": "/user-guide/getting-started",
  "/user-guide/home": "/user-guide/getting-started",
};

/**
 * @astrojs/sitemap always names its file sitemap-0.xml. Search wants /sitemap-bold-idp.xml, so rename it
 * and delete the unneeded sitemap-index.xml and sitemap.xml. It is registered from redirectVariants() below, so it
 * is added after Nimbus's own sitemap integrations and its build hook runs after theirs.
 */
function renameSitemap() {
  return {
    name: "boldidp-rename-sitemap",
    hooks: {
      "astro:build:done": ({ dir }: { dir: URL }) => {
        const out = fileURLToPath(dir);
        const from = join(out, "sitemap-0.xml");
        if (!existsSync(from)) {
          console.warn("[rename-sitemap] dist/sitemap-0.xml not found; nothing renamed");
          return;
        }
        renameSync(from, join(out, "sitemap-bold-idp.xml"));
        // The index and its sitemap.xml copy are not needed: robots.txt links to the sitemap directly.
        for (const name of ["sitemap-index.xml", "sitemap.xml"]) rmSync(join(out, name), { force: true });
      },
    },
  };
}

/**
 * Astro writes one dist/_redirects line per entry above, for the exact address only. Google also has these
 * addresses with a trailing slash and as .html / .md files, and has current pages as .html files
 * (/overview.html). Without a rule those answer 404 or Astro's "Redirecting to" page (200 + noindex), so this
 * appends real 301s for every form. Cloudflare reads _redirects before it looks for a file.
 */
function redirectVariants() {
  return {
    name: "boldidp-redirect-variants",
    hooks: {
      "astro:config:setup": ({ updateConfig }: { updateConfig: (c: object) => void }) => {
        updateConfig({ integrations: [renameSitemap()] });
      },
      "astro:build:done": ({ dir }: { dir: URL }) => {
        const out = fileURLToPath(dir);
        const file = join(out, "_redirects");
        if (!existsSync(file)) {
          console.warn("[redirect-variants] dist/_redirects not found; no variants written");
          return;
        }
        const lines: string[] = [];
        const add = (from: string, to: string) => lines.push(`${basePrefix}${from} ${basePrefix}${to} 301`);
        for (const [from, to] of Object.entries(redirectMap)) {
          if (from === "/" || from.endsWith(".xml")) continue;
          for (const form of [`${from}/`, `${from}.html`, `${from}.md`]) {
            // Never redirect an address that is a real file in the build (such as /index.md)
            if (!existsSync(join(out, form.slice(1)))) add(form, to);
          }
        }
        // Current pages under their .html name. Their Markdown twin (/page.md) is a real file and stays.
        const walk = (d: string): string[] =>
          readdirSync(d, { withFileTypes: true }).flatMap((e) =>
            e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".md") ? [join(d, e.name)] : [],
          );
        for (const md of walk(out)) {
          const page = "/" + relative(out, md).replace(/\\/g, "/").replace(/\.md$/, "");
          if (page === "/index" || redirectMap[page]) continue;
          if (existsSync(join(out, page.slice(1) + ".html"))) {
            add(`${page}.html`, page);
            add(`${page}/`, page);
          }
        }
        appendFileSync(file, lines.join("\n") + "\n");
      },
    },
  };
}

/**
 * Recursively converts all string IDs in sidebar items to lowercase so
 * case mismatches (like "Deploy-and-integrate/...") always resolve correctly.
 */
function normalizeSidebar(items: any[]): any[] {
  return items.map((item) => {
    if (typeof item === "string") {
      return item.toLowerCase();
    }
    if (item && typeof item === "object") {
      const copy = { ...item };
      if (Array.isArray(copy.items)) {
        copy.items = normalizeSidebar(copy.items);
      }
      return copy;
    }
    return item;
  });
}

const nimbusConfig = defineNimbusConfig({
  site: process.env.SITE_URL || "https://docs.example.com",
  title: "Bold IDP",
  description:
    "Capture, extract, review and export document data with Bold IDP.",
  // The robots meta tag is written in src/layouts/BaseLayout.astro, only on indexable pages. A tag here would
  // also land on the 404 page next to its own "noindex".
  locale: "en",
  socialImageAlt: "Bold IDP documentation preview",
  sidebar: {
    items: normalizeSidebar(rawSidebarItems),
  },
});

export default defineConfig({
  // Keep screenshots as the original sharp PNGs (no lossy WebP conversion)
  image: { service: passthroughImageService() },
  // nimbus:adapter
  output: "static",
  base: basePath,
  trailingSlash: "never",
  build: {
   format: "file",
  },
  // Permanent (301) redirects, written to dist/_redirects for Cloudflare and as fallback HTML pages.
  // Every target must be a page that exists (no chains, no 404s).
  redirects: Object.fromEntries(
    Object.entries(redirectMap).map(([from, to]) => [from, `${basePrefix}${to}`]),
  ),
  // Tailwind v4 via its Vite plugin (the integration Astro recommends for
  // Tailwind v4 — replaces the PostCSS plugin, which doesn't build under
  // Astro 7's Vite 8 bundler).
  vite: {
    plugins: [tailwindcss()],
  },
  // Hover-prefetch link targets so full-page navigations feel instant without
  // a client-side router.
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  integrations: [
    nimbus(nimbusConfig, {
      // Authoring rules are opt-in by design — your repo, your taste. The
      // two below are the load-bearing pair: frontmatter has to validate
      // against the content schema for the page to render properly, and
      // broken internal links are 404s for your readers. Add the others
      // (heading hierarchy, code-block language, style, etc.) when you're
      // ready to enforce them — see `nimbus-docs lint --help`.
      rules: {
        "nimbus/frontmatter-shape": "error",
        "nimbus/internal-link": "error",
      },
      markdown: {
        // Wrap wide tables so they scroll instead of overflowing the page
        // (styled by `.nb-table-scroll` in src/styles/prose.css).
        hastPlugins: [tableScroll()],
        // `## Install {#install}` gives a heading a fixed id. A heading that
        // ends in other `{…}` text, such as `{account_id}` in a .md file, is
        // read as attributes too; remove this to keep it as text.
        features: { headingAttributes: true },
      },
    }),
    // Last, so it runs after the other build steps
    redirectVariants(),
  ],
});
