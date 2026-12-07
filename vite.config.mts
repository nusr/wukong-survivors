import { defineConfig, type PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };
import { codecovVitePlugin } from "@codecov/vite-plugin";

const vendorChunks: Record<string, string[]> = {
  "react-vendor": ["react", "react-dom", "scheduler"],
  "i18next-vendor": ["i18next", "react-i18next"],
  "phaser-vendor": ["phaser"],
  "sentry-vendor": ["@sentry", "@sentry-internal"],
  "util-vendor": ["zustand"],
};

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const preloadInfo = ["weapons/golden_staff.svg", "audio/player_fire.wav"]
  .map((v) => {
    const ext = v.split(".").pop() ?? "";

    const asMap: Record<string, string> = {
      svg: "image",
      mp3: "audio",
      wav: "audio",
    };

    return `<link rel="prefetch" href="./assets/${v}" as="${asMap[ext]}"  />`;
  })
  .join("\n");

function htmlSlot(options: Record<string, string>): PluginOption {
  return {
    name: "html-slot",
    transformIndexHtml(indexHtml: string) {
      if (Object.keys(options).length === 0) {
        return indexHtml;
      }
      for (const [slot, html] of Object.entries(options)) {
        indexHtml = indexHtml.replace(slot, html);
      }

      return indexHtml;
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: process.env.ROOT_BASE_URL ? process.env.ROOT_BASE_URL : undefined,
  plugins: [
    react(),
    htmlSlot({
      "<!--BUNDLE_INFO-->": `<script>window.__bundle_info = ${JSON.stringify({ time: new Date().toISOString(), commit_id: process.env.COMMIT_ID ?? `v${pkg.version}` })}</script>`,
      "<!--PRELOAD_INFO-->": preloadInfo,
    }),
    codecovVitePlugin({
      enableBundleAnalysis: process.env.CODECOV_TOKEN !== undefined,
      bundleName: "wukong-survivors",
      uploadToken: process.env.CODECOV_TOKEN,
    }),
  ],
  server: {
    port: 3000,
    open: false,
  },
  build: {
    modulePreload: true,
    outDir: "./dist",
    sourcemap: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: Object.entries(vendorChunks).map(([name, packages]) => ({
            name,
            test: new RegExp(
              `[\\\\/]node_modules[\\\\/](${packages.map(escapeRegExp).join("|")})[\\\\/]`,
            ),
          })),
        },
      },
    },
  },
});
