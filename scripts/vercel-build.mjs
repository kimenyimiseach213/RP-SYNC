import { spawnSync } from "node:child_process";

function run(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL is required for the RP Sync production deployment.");
  }

  console.log("Applying production database migrations...");
  run("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
}

run("node_modules/next/dist/bin/next", ["build"]);
