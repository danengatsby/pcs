import { constants } from "node:fs";
import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildArgs = process.argv.slice(2);

function readOutputDirectory(args) {
  const outDirIndex = args.findIndex((argument) => argument === "--outDir");
  if (outDirIndex >= 0 && args[outDirIndex + 1]) {
    return path.resolve(root, args[outDirIndex + 1]);
  }
  const outDirArgument = args.find((argument) => argument.startsWith("--outDir="));
  return outDirArgument ? path.resolve(root, outDirArgument.slice("--outDir=".length)) : null;
}

async function copyMissingAssets(sourceDirectory, destinationDirectory) {
  let copied = 0;
  let entries;
  try {
    entries = await readdir(sourceDirectory, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return copied;
    }
    throw error;
  }

  for (const entry of entries) {
    const sourcePath = path.join(sourceDirectory, entry.name);
    const destinationPath = path.join(destinationDirectory, entry.name);
    if (entry.isDirectory()) {
      copied += await copyMissingAssets(sourcePath, destinationPath);
    } else if (entry.isFile()) {
      await mkdir(path.dirname(destinationPath), { recursive: true });
      try {
        await copyFile(sourcePath, destinationPath, constants.COPYFILE_EXCL);
        copied += 1;
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && error.code === "EEXIST")) {
          throw error;
        }
      }
    }
  }
  return copied;
}

async function preserveAssetsForOpenTabs(outputDirectory) {
  const releasesDirectory = path.dirname(outputDirectory);
  if (
    path.basename(releasesDirectory) !== "client"
    || path.basename(path.dirname(releasesDirectory)) !== ".releases"
  ) {
    return;
  }

  const releaseNames = await readdir(releasesDirectory);
  // The first copy wins. Prefer corrected assets from recent releases over archived copies.
  const releaseStamp = (name) => name.match(/^\d{8}T\d{6}Z/)?.[0] ?? "";
  releaseNames.sort((a, b) => releaseStamp(b).localeCompare(releaseStamp(a)));
  let copied = 0;
  for (const releaseName of releaseNames) {
    if (releaseName === path.basename(outputDirectory) || releaseName === "current") {
      continue;
    }
    const releasePath = path.join(releasesDirectory, releaseName);
    try {
      if (!(await stat(releasePath)).isDirectory()) {
        continue;
      }
    } catch {
      continue;
    }
    copied += await copyMissingAssets(path.join(releasePath, "assets"), path.join(outputDirectory, "assets"));
  }
  console.log(`Preserved ${copied} prior client assets for tabs already open.`);
}

const child = spawn(
  process.platform === "win32" ? "npm.cmd" : "npm",
  [
    "run",
    "build",
    "--workspace",
    "client",
    "--",
    "--mode",
    "production",
    ...buildArgs,
  ],
  {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "production",
    },
    stdio: "inherit",
  },
);

const exitCode = await new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("exit", (code) => resolve(code ?? 1));
});

if (exitCode !== 0) {
  process.exitCode = exitCode;
} else {
  const outputDirectory = readOutputDirectory(buildArgs);
  if (outputDirectory) {
    await preserveAssetsForOpenTabs(outputDirectory);
  }
}
