import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { logger } from '../logger/index.js';
// Read config
let projectId = 'demo-project';
let dbId = '(default)';
try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        if (config.projectId)
            projectId = config.projectId;
        if (config.firestoreDatabaseId)
            dbId = config.firestoreDatabaseId;
    }
}
catch (e) {
    logger.warn({ err: e }, "Could not read firebase-applet-config.json for admin init");
}
const adminConfig = {
    projectId
};
// Check if a service account key was provided as a stringified JSON in the environment
if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
        adminConfig.credential = admin.credential.cert(serviceAccount);
    }
    catch (e) {
        logger.error("Invalid FIREBASE_SERVICE_ACCOUNT_KEY format");
    }
}
else {
    // Fallback to application default credentials
    adminConfig.credential = admin.credential.applicationDefault();
}
let adminApp;
try {
    adminApp = !admin.apps.length ? admin.initializeApp(adminConfig) : admin.app();
}
catch (e) {
    logger.error({ err: e }, "Error initializing Firebase Admin");
    // @ts-ignore
    adminApp = admin.app();
}
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
export const adminDb = getFirestore(adminApp, dbId);
export const adminAuth = getAuth(adminApp);
export const checkAdminConnection = async () => {
    try {
        await adminDb.collection("_sys_health_check_").limit(1).get();
        return true;
    }
    catch (e) {
        logger.error({ err: e.message }, "Firebase Admin is lacking permissions. Cannot perform backend auth/database operations. Have you provided FIREBASE_SERVICE_ACCOUNT_KEY in your environment?");
        return false;
    }
};
