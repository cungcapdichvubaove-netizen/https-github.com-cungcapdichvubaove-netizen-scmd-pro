export function handleFirestoreError(error, operationType, path = null, auth) {
    const user = auth.currentUser;
    const errorInfo = {
        error: error.message || 'Unknown Firestore error',
        operationType,
        path,
        authInfo: {
            userId: user?.uid || 'anonymous',
            email: user?.email || 'none',
            emailVerified: user?.emailVerified || false,
            isAnonymous: user?.isAnonymous || true,
            providerInfo: user?.providerData.map((p) => ({
                providerId: p.providerId,
                displayName: p.displayName || '',
                email: p.email || '',
            })) || [],
        },
    };
    if (error.code === 'permission-denied') {
        throw new Error(JSON.stringify(errorInfo));
    }
    throw error;
}
