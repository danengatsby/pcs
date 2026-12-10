#!/usr/bin/env node
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, dirname } from 'node:path'

const [operation, archiveName] = process.argv.slice(2)
if (!['backup', 'restore'].includes(operation) || !archiveName || basename(archiveName) !== archiveName) {
  process.exitCode = 2
  process.stderr.write('Usage: update-ops-status.mjs <backup|restore> <archive-basename>\n')
  process.exit()
}

const statusPath = process.env.PCS_OPS_STATUS_FILE || '/var/www/pcp-v2/.ops/backup-status.json'
const now = new Date().toISOString()
let status = {}
try {
  const previous = JSON.parse(await readFile(statusPath, 'utf8'))
  for (const field of ['lastVerifiedBackupAt', 'lastVerifiedRestoreAt']) {
    if (typeof previous?.[field] === 'string' && Number.isFinite(Date.parse(previous[field]))) {
      status[field] = new Date(previous[field]).toISOString()
    }
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
}

if (operation === 'backup') {
  status.lastVerifiedBackupAt = now
} else {
  status.lastVerifiedRestoreAt = now
}
await mkdir(dirname(statusPath), { recursive: true, mode: 0o700 })
const temporaryPath = `${statusPath}.${process.pid}.tmp`
await writeFile(temporaryPath, `${JSON.stringify(status, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
await chmod(temporaryPath, 0o600)
await rename(temporaryPath, statusPath)
await chmod(statusPath, 0o600)
