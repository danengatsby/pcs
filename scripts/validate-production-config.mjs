import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = process.argv[2] ?? path.join(root, "server", ".env");
const productionRoot = path.resolve(process.env.PCS_PRODUCTION_ROOT ?? path.dirname(path.dirname(envPath)));
const required = [
  "AUTH_TOKEN_SECRET",
  "AUTH_MFA_ENCRYPTION_KEY",
  "CORS_ORIGIN",
  "POSTGRES_HOST",
  "POSTGRES_DB",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "NEWS_MEDIA_CLAMAV_ENABLED",
  "NEWS_MEDIA_CLAMAV_MODE",
  "NEWS_MEDIA_CLAMD_HOST",
  "NEWS_MEDIA_CLAMD_PORT",
];

function fail(message) {
  throw new Error(`Production config invalid: ${message}`);
}

function assertRealValue(values, name) {
  const value = values[name]?.trim() ?? "";
  const normalizedValue = value.toLowerCase();
  if (
    !value
    || normalizedValue.startsWith("replace-with-")
    || normalizedValue.startsWith("replace_with_")
    || normalizedValue.includes("generate_")
  ) {
    fail(`${name} este obligatoriu și nu poate folosi placeholder.`);
  }
  return value;
}

function checkClamd(host, port) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port: Number(port) });
    const timeout = setTimeout(() => {
      socket.destroy();
      reject(new Error("clamd timeout"));
    }, 5000);
    let response = "";
    socket.once("connect", () => socket.write("zPING\0"));
    socket.on("data", (chunk) => { response += chunk.toString(); });
    socket.once("error", reject);
    socket.once("close", () => {
      clearTimeout(timeout);
      const normalizedResponse = response.replaceAll("\0", "").trim();
      if (normalizedResponse !== "PONG") reject(new Error(`clamd răspuns neașteptat: ${normalizedResponse}`));
      else resolve();
    });
  });
}

const values = { ...parse(await fs.readFile(envPath, "utf8")), ...process.env };
for (const name of required) assertRealValue(values, name);
if (values.NODE_ENV !== "production") fail("NODE_ENV trebuie să fie production.");
if (!/^(1|true|yes|on)$/i.test(values.FORCE_HTTPS_UPGRADE?.trim() ?? "")) {
  fail("FORCE_HTTPS_UPGRADE trebuie activat în production pentru HSTS și upgrade HTTPS.");
}
if (!/^[a-f0-9]{64}$/i.test(values.AUTH_MFA_ENCRYPTION_KEY.trim())) fail("AUTH_MFA_ENCRYPTION_KEY trebuie să aibă 64 caractere hexazecimale.");
if (/^(1|true|yes|on)$/i.test(values.ADMIN_DEMO_DATA_ALLOWED?.trim() ?? "")) fail("Datele demo sunt interzise în producție.");
// `true` trusts every hop, so the client-supplied X-Forwarded-For decides req.ip and rate limits can be bypassed.
if (/^(true|yes|on)$/i.test(values.TRUST_PROXY?.trim() ?? "")) {
  fail("TRUST_PROXY nu poate fi true; folosește adresa proxy-ului, de exemplu 127.0.0.1.");
}
if (/(^|[_-])(test|testing|demo|seed)([_-]|$)/i.test(values.POSTGRES_DB.trim())) {
  fail("POSTGRES_DB de producție nu poate avea nume de bază test/demo/seed.");
}
if (values.TEST_DATABASE_URL?.trim()) {
  const productionUrl = values.DATABASE_URL?.trim();
  if (productionUrl && productionUrl === values.TEST_DATABASE_URL.trim()) {
    fail("TEST_DATABASE_URL trebuie să fie complet separat de DATABASE_URL.");
  }
  try {
    const testDatabaseName = decodeURIComponent(new URL(values.TEST_DATABASE_URL.trim()).pathname.replace(/^\/+/, ""));
    if (testDatabaseName === values.POSTGRES_DB.trim()) {
      fail("TEST_DATABASE_URL și POSTGRES_DB indică aceeași bază.");
    }
  } catch (error) {
    if (error.message?.startsWith("Production config invalid:")) throw error;
    fail("TEST_DATABASE_URL este invalid.");
  }
}
if (values.NEWS_MEDIA_CLAMAV_ENABLED !== "1") fail("ClamAV trebuie activat.");
if (values.NEWS_MEDIA_CLAMAV_MODE !== "clamd") fail("NEWS_MEDIA_CLAMAV_MODE trebuie să fie clamd.");

function readSystemdProperty(unit, property) {
  try {
    return execFileSync("systemctl", ["show", unit, "--property=" + property, "--value", "--no-pager"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    fail("Nu pot citi starea systemd pentru " + unit + ".");
  }
}

const systemdUnits = [
  ["pcs-server.service", "dist/index.js"],
  ["pcs-email-outbox-worker.service", "dist/scripts/emailOutboxWorker.js"],
  ["pcs-admin-audit-outbox-worker.service", "dist/scripts/adminAuditOutboxWorker.js"],
];
for (const [unit, entrypoint] of systemdUnits) {
  if (readSystemdProperty(unit, "LoadState") !== "loaded") fail(unit + " nu este încărcat în systemd.");
  if (readSystemdProperty(unit, "ActiveState") !== "active") fail(unit + " nu este activ.");
  if (readSystemdProperty(unit, "WorkingDirectory") !== productionRoot) {
    fail(unit + " trebuie să ruleze cu WorkingDirectory=" + productionRoot + ".");
  }
  const execStart = readSystemdProperty(unit, "ExecStart");
  const releaseRoot = path.join(productionRoot, ".releases", "server") + path.sep;
  const executablePath = execStart.match(/argv\[\]=[^ ]+\s+([^ ;]+)/)?.[1];
  if (
    !executablePath
    || !executablePath.startsWith(releaseRoot)
    || !executablePath.endsWith(entrypoint)
    || !(await fs.stat(executablePath).then((info) => info.isFile()).catch(() => false))
  ) {
    fail(unit + " nu pornește artefactul server din .releases.");
  }
}

const clamavPort = values.CLAMAV_PORT?.trim() || "3310";
if (clamavPort !== values.NEWS_MEDIA_CLAMD_PORT) fail("CLAMAV_PORT nu corespunde NEWS_MEDIA_CLAMD_PORT.");
await checkClamd(values.NEWS_MEDIA_CLAMD_HOST, values.NEWS_MEDIA_CLAMD_PORT);
console.log("Production config valid: " + envPath + "; systemd este activ și ClamAV răspunde PONG.");
