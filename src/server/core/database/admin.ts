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
    if (config.projectId) projectId = config.projectId;
    if (config.firestoreDatabaseId) dbId = config.firestoreDatabaseId;
  }
} catch(e) {
  logger.warn({ err: e }, "Could not read firebase-applet-config.json for admin init");
}

const adminConfig: admin.AppOptions = {
  projectId
};

// Check if a service account key was provided as a stringified JSON in the environment
if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    adminConfig.credential = admin.credential.cert(serviceAccount);
  } catch (e) {
    logger.error("Invalid FIREBASE_SERVICE_ACCOUNT_KEY format");
  }
} else {
    // Fallback to application default credentials
    adminConfig.credential = admin.credential.applicationDefault();
}

let adminApp: admin.app.App;
try {
  adminApp = !admin.apps.length ? admin.initializeApp(adminConfig) : admin.app();
} catch (e) {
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
    } catch (e: any) {
        if (e.message?.includes('PERMISSION_DENIED') || e.message?.includes('Missing or insufficient permissions')) {
            logger.warn({ err: e.message }, "Firebase Admin currently running with limited permissions. Some administrative backend features might be unavailable until FIREBASE_SERVICE_ACCOUNT_KEY is configured.");
            return true; // Return true to allow bootstrap to continue, but with warning
        }
        logger.error({ err: e.message }, "Firebase Admin connection failed");
        return false;
    }
};
