import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The dev/preview server forwards /api/llm/* to the LLM router and adds the API key,
// so the key is never bundled into the browser code.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ""); // "" = also load non-VITE_ vars
  let proxy;
  try {
    const base = new URL(env.LLM_BASE_URL);
    if (env.LLM_API_KEY) {
      const prefix = base.pathname.replace(/\/$/, "");
      proxy = {
        "/api/llm": {
          target: base.origin,
          changeOrigin: true,
          rewrite: (p) => prefix + p.replace(/^\/api\/llm/, ""),
          headers: { Authorization: `Bearer ${env.LLM_API_KEY}` },
        },
      };
    }
  } catch { /* LLM_BASE_URL not set yet -> chat falls back to the built-in rules */ }

  return { plugins: [react()], server: { proxy }, preview: { proxy } };
});
