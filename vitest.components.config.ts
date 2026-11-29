import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  // DOM behavior tests do not need to execute the application PostCSS chain.
  css: { postcss: { plugins: [] } },
  envDir: false,
  esbuild: { jsx: "automatic" },
  test: {
    env: { NEXT_PUBLIC_API_BASE_URL: "https://api.example.invalid" },
    environment: "jsdom",
    include: ["test/components/**/*.test.tsx"],
    setupFiles: ["./test/components/setup.ts"],
    restoreMocks: true,
  },
});
