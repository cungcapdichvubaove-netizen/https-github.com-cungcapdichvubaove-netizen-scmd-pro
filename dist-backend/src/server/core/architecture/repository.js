import { adminDb as db } from '../database/admin.js';
export class BaseRepository {
    /**
     * Enforce tenant isolation at the query level.
     */
    async findById(tenantId, id) {
        const docRef = db.collection(this.collectionName).doc(id);
        const snap = await docRef.get();
        if (!snap.exists)
            return null;
        const data = snap.data();
        // Strict multi-tenancy check
        if (data.tenantId !== tenantId) {
            throw new Error('SECURITY_BREACH: Cross-tenant access attempted');
        }
        return this.mapToEntity(snap.id, data);
    }
    /**
     * Race-condition proof update using Firestore transactions.
     */
    async atomicUpdate(tenantId, id, updateFn) {
        const docRef = db.collection(this.collectionName).doc(id);
        await db.runTransaction(async (tx) => {
            const snap = await tx.get(docRef);
            if (!snap.exists)
                throw new Error('NOT_FOUND');
            const data = snap.data();
            if (data.tenantId !== tenantId)
                throw new Error('FORBIDDEN');
            const entity = this.mapToEntity(snap.id, data);
            // Execute domain logic inside the transaction
            updateFn(entity);
            const updatedData = entity.toJSON();
            delete updatedData.id;
            tx.update(docRef, {
                ...updatedData,
                updatedAt: new Date().toISOString()
            });
        });
    }
    async save(entity) {
        const data = entity.toJSON();
        const id = data.id;
        delete data.id;
        await db.collection(this.collectionName).doc(id).set(data);
    }
}
