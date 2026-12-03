import { resolve } from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { defineConfig } from "vitest/config";

const pagesBase = "/naksaeng/bunfirvil/";

export default defineConfig({
  base: pagesBase,
  // Vite copies public files verbatim. Emit compact copies of the standalone
  // animation descriptors; keep source files and signed export manifests intact.
  plugins: [{
    name: "compact-playground-animation-json",
    apply: "build",
    async generateBundle() {
      const root = resolve(__dirname, "public/assets/transformations");
      for (const dir of await readdir(root, { withFileTypes: true })) {
        if (!dir.isDirectory()) continue;
        const filename = resolve(root, dir.name, "animation.json");
        if (!(await readdir(resolve(root, dir.name))).includes("animation.json")) continue;
        this.emitFile({ type: "asset", fileName: `assets/transformations/${dir.name}/animation.json`,
          source: JSON.stringify(JSON.parse(await readFile(filename, "utf8"))) });
      }
    },
  }],
  build: {
    outDir: "dist/bunfirvil",
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
    rollupOptions: {
      input: {
        showcase: resolve(__dirname, "index.html"),
        manage: resolve(__dirname, "manage/index.html"),
        buildingAdmin: resolve(__dirname, "building-admin/index.html"),
        interiorAdmin: resolve(__dirname, "interior-admin/index.html"),
        guides: resolve(__dirname, "guides/index.html"),
        households: resolve(__dirname, "households/index.html"),
        calculator: resolve(__dirname, "calculator/index.html"),
        documents: resolve(__dirname, "documents/index.html"),
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
