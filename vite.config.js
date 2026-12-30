import { defineConfig } from "vite";

// 路由与全站搜索同步使用素材目录。分开缓存，让扩库不使整包应用代码失效。
export default defineConfig({
  plugins: [
    {
      name: "music-lab:asset-headers",
      apply: "build",
      enforce: "post",
      generateBundle(_, bundle) {
        // Workers 的 SPA 回退会给不存在的资源返回 HTML。只匹配本次产出的哈希文件。
        const files = Object.keys(bundle)
          .filter((path) => /^assets\/.+-[\w-]{8}\.(js|css)$/.test(path))
          .sort();
        this.emitFile({
          type: "asset",
          fileName: "_headers",
          source: files.map((path) =>
            `/${path}\n  Cache-Control: public, max-age=31536000, immutable\n`
          ).join(""),
        });
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "sound-inventory",
              priority: 10,
              test: /[\\/]sounds[\\/]inventory\.json$/,
            },
            // 合并首屏与实验共用的模块，避免每个小工具都产生一次请求。
            { name: "shared", tags: ["$initial"], minShareCount: 2 },
          ],
        },
      },
    },
  },
});
