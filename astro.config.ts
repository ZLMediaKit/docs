import { satteri } from "@astrojs/markdown-satteri";
import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";
import mermaid from "astro-mermaid";
import { defineConfig } from "astro/config";
import { headingIds } from "./src/plugins/heading-ids.ts";
import { tableScroll } from "./src/plugins/table-scroll.ts";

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
      hastPlugins: [headingIds, tableScroll],
      features: { smartPunctuation: false },
    }),
  },

  vite: { plugins: [tailwindcss()] },

  integrations: [
    mermaid({ enableLog: false }),
    starlight({
      title: "ZLMediaKit",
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
      customCss: [
        "./src/styles/global.css",
        "./src/styles/fonts.css",
        "./src/styles/theme.css",
      ],
      components: {
        Footer: "./src/components/Footer.astro",
        Head: "./src/components/Head.astro",
        Header: "./src/components/Header.astro",
        Hero: "./src/components/Hero.astro",
        LanguageSelect: "./src/components/LanguageSelect.astro",
        PageTitle: "./src/components/PageTitle.astro",
        ThemeSelect: "./src/components/ThemeSelect.astro",
      },
      routeMiddleware: "./src/plugins/clean-urls.ts",
      expressiveCode: {
        themes: ["github-dark-default", "github-light-default"],
        defaultProps: { frame: "none" },
        frames: { extractFileNameFromCode: false },
        shiki: { langAlias: { patch: "diff" } },
        styleOverrides: {
          borderColor: "var(--sl-color-hairline)",
          borderRadius: "0.75rem",
          codeBackground: "var(--subtle)",
          codeFontFamily: "var(--__sl-font-mono)",
          codeFontSize: "var(--sl-text-code)",
          codeLineHeight: "1.7",
          codePaddingBlock: "0.9375rem",
          codePaddingInline: "1.125rem",
          frames: { shadowColor: "transparent" },
        },
      },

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
            {
              slug: "guide",
              label: "Overview",
              translations: { "zh-CN": "概述" },
            },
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
            folder("How it works", "工作原理", "reference/architecture"),
            folder("Testing", "测试", "reference/test"),
            folder("Related documents", "相关文档", "reference/documents"),
            folder("Development log", "开发日志", "reference/development_log"),
            folder("Resources", "相关资源", "reference/resources"),
          ],
        },
        folder("Contributing", "参与贡献", "contributing"),
        folder("More", "了解更多", "more"),
      ],
    }),
  ],
});
