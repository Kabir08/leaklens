import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

function productionCsp(): Plugin {
  return {
    name: "leaklens-production-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "<head>",
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), productionCsp()],
  base: "./",
  server: { port: 5173 },
  build: { target: "es2022", sourcemap: false },
});
