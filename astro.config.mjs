import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig, fontProviders } from "astro/config";
import emdash, { s3 } from "emdash/astro";
import { postgres } from "emdash/db";
import { formsPlugin } from "@emdash-cms/plugin-forms";
import { emvb } from "@perkyzz/emvb";
import { Features } from "lightningcss";

export default defineConfig({
  output: "server",
  adapter: node({
    mode: "standalone",
  }),
  image: {
    layout: "constrained",
    responsiveStyles: true,
  },
  vite: {
    css: {
      // Keep light-dark() native so the footer theme switcher works in
      // production. For older browsers, Lightning CSS otherwise rewrites
      // it into variables that follow only prefers-color-scheme, which the
      // :root.light / :root.dark color-scheme rules in Base.astro can't
      // reach. Browsers without light-dark() get the light fallback in
      // tokens.css.
      lightningcss: { exclude: Features.LightDark },
    },
  },
  integrations: [
    react(),
    emdash({
      // DATABASE_URL is read when the config is evaluated (local dev via
      // .env). In the Docker image it is unset at build time, so the
      // serialized config carries no connection string and the `pg`
      // driver resolves PG* env vars at runtime (see docker-compose.yml).
      database: postgres({ connectionString: process.env.DATABASE_URL }),
      // Cloudflare R2 via the S3-compatible adapter. All values come
      // from S3_* env vars at runtime (see .env.example); no
      // credentials are baked into the image.
      storage: s3(),
      plugins: [
        formsPlugin(),
        emvb({
          // Load the site fonts in the EmVB editor canvas (it is a
          // sandboxed frame and does not see this site's stylesheets).
          canvasStyles: [
            "https://fonts.googleapis.com/css2?family=Host+Grotesk:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Fragment+Mono&display=swap",
          ],
        }),
      ],
    }),
  ],
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Host Grotesk",
      cssVariable: "--font-sans",
      weights: [400, 500, 600],
      styles: ["normal", "italic"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Fragment Mono",
      cssVariable: "--font-mono",
      weights: [400],
      styles: ["normal"],
      fallbacks: ["monospace"],
    },
  ],
  devToolbar: { enabled: false },
});
