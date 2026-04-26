import { adminDb as db } from '../database/admin.js';
import { TenantId } from './types.js';
import { BaseEntity } from './entity.js';

export abstract class BaseRepository<T extends BaseEntity<any>> {
  protected abstract readonly collectionName: string;

  /**
   * Enforce tenant isolation at the query level.
   */
  async findById(tenantId: TenantId, id: string): Promise<T | null> {
    const docRef = db.collection(this.collectionName).doc(id);
    const snap = await docRef.get();
    
    if (!snap.exists) return null;
    
    const data = snap.data() as any;
    
    // Strict multi-tenancy check
    if (data.tenantId !== tenantId) {
      throw new Error('SECURITY_BREACH: Cross-tenant access attempted');
    }
    
    return this.mapToEntity(snap.id, data);
  }

  /**
   * Race-condition proof update using Firestore transactions.
   */
  async atomicUpdate(
    tenantId: TenantId, 
    id: string, 
    updateFn: (entity: T) => void
  ): Promise<void> {
    const docRef = db.collection(this.collectionName).doc(id);

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) throw new Error('NOT_FOUND');
      
      const data = snap.data() as any;
      if (data.tenantId !== tenantId) throw new Error('FORBIDDEN');
      
      const entity = this.mapToEntity(snap.id, data);
      
      // Execute domain logic inside the transaction
      updateFn(entity);
      
      const updatedData = entity.toJSON();
      delete (updatedData as any).id;
      
      tx.update(docRef, {
        ...updatedData,
        updatedAt: new Date().toISOString()
      });
    });
  }

  async save(entity: T): Promise<void> {
    const data = entity.toJSON();
    const id = data.id;
    delete (data as any).id;
    
    await db.collection(this.collectionName).doc(id).set(data);
  }

  protected abstract mapToEntity(id: string, data: any): T;
}
