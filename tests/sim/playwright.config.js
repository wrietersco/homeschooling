import { defineConfig } from "@playwright/test";
import base from "../../playwright.config.js";

// Runs the phonics UI spot check with the main e2e settings.
export default defineConfig({
  ...base,
  testDir: ".",
  outputDir: "../../test-results/phonics-sim-artifacts",
  webServer: { ...base.webServer, cwd: "../.." },
  reporter: "list",
  // PW_CHANNEL=chrome uses an installed browser instead of the bundled one.
  projects: base.projects.map((p) => ({ ...p, use: { ...p.use, channel: process.env.PW_CHANNEL } })),
});
