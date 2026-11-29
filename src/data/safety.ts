import { allStored, bridge } from '../lib/storage';
import { backupText } from './backup';

/**
 * Automatic safety snapshots (desktop app only), kept in userData/backups:
 *  - "harian": once a day, taken at start-up *before* any data migration runs,
 *    so an app update can never cost old data;
 *  - "sebelum-impor" / "sebelum-pulih": the current data, right before it is
 *    replaced by an import or a restore.
 */
export async function dailySnapshot(kv: Record<string, string>) {
  if (!bridge || bridge.kind !== 'app' || !Object.keys(kv).length) return; // the app makes the snapshots
  try {
    const { has } = await bridge.hasSnapshotToday('harian');
    if (!has) await bridge.writeSnapshot('harian', backupText(kv));
  } catch (err) {
    console.error('[safety] daily snapshot failed', err);
  }
}

/** Snapshot of the data as it is right now. Throws if it could not be written. */
export async function snapshotNow(kind: 'sebelum-impor' | 'sebelum-pulih' | 'manual') {
  if (!bridge) return null;
  const { name } = await bridge.writeSnapshot(kind, backupText(allStored()));
  return name;
}
