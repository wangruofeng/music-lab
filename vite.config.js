import { defineConfig } from "vite";

// 路由与全站搜索同步使用素材目录。分开缓存，让扩库不使整包应用代码失效。
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "sound-inventory",
              test: /[\\/]sounds[\\/]inventory\.json$/,
            },
          ],
        },
      },
    },
  },
});
