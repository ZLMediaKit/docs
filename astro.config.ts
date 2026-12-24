import { satteri } from "@astrojs/markdown-satteri";
import starlight from "@astrojs/starlight";
import mermaid from "astro-mermaid";
import { defineConfig } from "astro/config";
import { headingIds } from "./src/plugins/heading-ids.ts";

/** A sidebar group listing every page of a folder. */
const folder = (label: string, zh: string, directory: string) => ({
  label,
  translations: { "zh-CN": zh },
  collapsed: true,
  items: [{ autogenerate: { directory } }],
});

export default defineConfig({
  site: "https://docs.zlmediakit.com",

  // Pages are written as `path/name.html`, the same files VuePress produced
  build: { format: "preserve" },
  trailingSlash: "never",

  markdown: {
    processor: satteri({
      hastPlugins: [headingIds],
      features: { smartPunctuation: false },
    }),
  },

  integrations: [
    mermaid({ enableLog: false }),
    starlight({
      title: "ZLMediaKit",
      logo: { src: "./src/assets/logo.svg" },
      favicon: "/favicon.ico",
      head: [
        {
          tag: "link",
          attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
        },
      ],
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/ZLMediaKit/ZLMediaKit",
        },
      ],
      editLink: { baseUrl: "https://github.com/ZLMediaKit/docs/edit/main/" },
      customCss: ["./src/styles/theme.css"],
      components: { Footer: "./src/components/Footer.astro" },
      routeMiddleware: "./src/plugins/clean-urls.ts",
      expressiveCode: { shiki: { langAlias: { patch: "diff" } } },

      defaultLocale: "root",
      locales: {
        root: { label: "English", lang: "en" },
        zh: { label: "简体中文", lang: "zh-CN" },
      },

      sidebar: [
        "tutorial",
        {
          label: "Guide",
          translations: { "zh-CN": "指南" },
          items: [
            "guide",
            folder("Install", "安装", "guide/install"),
            folder("Media Server", "Media Server", "guide/media_server"),
            {
              label: "Protocol",
              translations: { "zh-CN": "协议相关" },
              collapsed: true,
              items: [
                folder("GB28181", "GB28181", "guide/protocol/gb28181"),
                folder("WebRTC", "WebRTC", "guide/protocol/webrtc"),
                "guide/protocol/srt",
              ],
            },
            folder("SDK API", "SDK API", "guide/sdk"),
            folder("Code interpretation", "代码解读", "guide/code"),
            folder("FAQ", "常见问题", "guide/faq"),
          ],
        },
        {
          label: "Reference",
          translations: { "zh-CN": "参考" },
          items: [
            folder("Testing", "测试", "reference/test"),
            folder("Related documents", "相关文档", "reference/documents"),
            folder("Development log", "开发日志", "reference/development_log"),
            folder("Resources", "相关资源", "reference/resources"),
          ],
        },
        folder("More", "了解更多", "more"),
      ],
    }),
  ],
});
