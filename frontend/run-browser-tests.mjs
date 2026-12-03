import { spawnSync } from "node:child_process";
const child = spawnSync(
  process.env.SELLERLENS_PYTHON || "python",
  ["../scripts/browser_tests.py", process.execPath, ...process.argv.slice(2)],
  { stdio: "inherit" },
);
if (child.error) console.error(child.error.message);
process.exit(child.status ?? 1);
