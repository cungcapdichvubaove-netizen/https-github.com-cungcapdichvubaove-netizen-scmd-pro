import { 
  getSyncQueue, 
  updateSyncItem, 
  deleteSyncItem, 
  addSyncLog, 
  SyncItem 
} from './db';
import { getAuthHeaders } from '../apps/common/utils/auth';

const MAX_RETRY_ATTEMPTS = 5;

export class SyncManager {
  private static isSyncing = false;
  private static syncListeners: ((status: { pending: number; syncing: boolean; lastError?: string }) => void)[] = [];

  static subscribe(callback: (status: { pending: number; syncing: boolean; lastError?: string }) => void) {
    this.syncListeners.push(callback);
    return () => {
      this.syncListeners = this.syncListeners.filter(l => l !== callback);
    };
  }

  private static notify(pending: number, syncing: boolean, lastError?: string) {
    this.syncListeners.forEach(l => l({ pending, syncing, lastError }));
  }

  static async triggerSync() {
    if (this.isSyncing || !navigator.onLine) return;
    
    this.isSyncing = true;
    const queue = await getSyncQueue();
    this.notify(queue.length, true);

    if (queue.length === 0) {
      this.isSyncing = false;
      this.notify(0, false);
      return;
    }

    console.log(`[SyncManager] Starting sync for ${queue.length} items`);
    
    for (const item of queue) {
      if (item.status === 'SYNCING') continue; // Skip if already being processed

      try {
        await this.processItem(item);
      } catch (err) {
        console.error(`[SyncManager] Failed to process item ${item.id}`, err);
      }
    }

    const remainingQueue = await getSyncQueue();
    this.isSyncing = false;
    this.notify(remainingQueue.length, false);
  }

  private static async processItem(item: SyncItem) {
    item.status = 'SYNCING';
    await updateSyncItem(item);

    let endpoint = '';
    if (item.type === 'LOCATION') endpoint = '/api/security/patrol/scan-qr';
    else if (item.type === 'REPORT') endpoint = '/api/security/patrol/complete';
    else if (item.type === 'INCIDENT') endpoint = '/api/security/incidents';

    const payload = { ...item.data, _signature: item.signature, _timestamp: item.timestamp };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        await deleteSyncItem(item.id!);
        await addSyncLog({
          timestamp: Date.now(),
          type: item.type,
          status: 'SUCCESS',
          message: `Successfully synced ${item.type} for tenant ${item.tenantId}`
        });
      } else {
        const errorText = await response.text();
        throw new Error(`Server responded with ${response.status}: ${errorText}`);
      }
    } catch (err: any) {
      item.retryCount++;
      item.lastError = err.message;
      
      if (item.retryCount >= MAX_RETRY_ATTEMPTS) {
        item.status = 'FAILED';
        await addSyncLog({
          timestamp: Date.now(),
          type: item.type,
          status: 'FAILURE',
          message: `Max retries reached for ${item.type}`,
          details: { error: err.message, retryCount: item.retryCount }
        });
      } else {
        item.status = 'PENDING';
      }
      
      await updateSyncItem(item);
      throw err;
    }
  }

  static async getPendingCount(): Promise<number> {
    const queue = await getSyncQueue();
    return queue.length;
  }
}
