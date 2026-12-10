import { appLogger } from "./logger.js";
import { purgeExpiredSiteVisits } from "../modules/siteVisits/siteVisits.service.js";

const POLL_INTERVAL_MS = 60 * 60 * 1000;
let workerTimer: ReturnType<typeof setInterval> | null = null;

async function runSiteVisitRetention(): Promise<void> {
  try {
    const deleted = await purgeExpiredSiteVisits();
    if (deleted > 0) {
      appLogger.info({ deleted }, "Vizitele expirate au fost eliminate.");
    }
  } catch (error) {
    appLogger.error({ err: error }, "Curățarea vizitelor expirate a eșuat.");
  }
}

export function startSiteVisitRetentionWorker(): void {
  if (workerTimer) {
    return;
  }
  void runSiteVisitRetention();
  workerTimer = setInterval(() => void runSiteVisitRetention(), POLL_INTERVAL_MS);
  workerTimer.unref?.();
}

export function stopSiteVisitRetentionWorker(): void {
  if (!workerTimer) {
    return;
  }
  clearInterval(workerTimer);
  workerTimer = null;
}
