import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json' assert { type: 'json' };
import { handleFirestoreError } from './firebase-error.js';

// Initialize Firebase SDK
const app = initializeApp(firebaseConfig);

// Export instances
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Test Connection
async function testConnection() {
  try {
    console.log('Testing Firestore connection to database:', firebaseConfig.firestoreDatabaseId);
    await getDoc(doc(db, 'test', 'connection'));
    console.log('Firestore connection test successful');
  } catch (error: any) {
    if (error.message && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration: Firestore is offline.");
    } else {
      // For initial connection test, we might not have a path but we specify 'get'
      handleFirestoreError(error, 'get', 'test/connection', auth);
    }
  }
}

// Only run testConnection in browser environments to avoid blocking server start
if (typeof window !== 'undefined') {
  testConnection();
}

// In Node.js environment, if configured, authenticate as a backend service user
if (typeof process !== 'undefined' && process.env.BACKEND_FIREBASE_EMAIL && process.env.BACKEND_FIREBASE_PASSWORD) {
  signInWithEmailAndPassword(auth, process.env.BACKEND_FIREBASE_EMAIL, process.env.BACKEND_FIREBASE_PASSWORD)
    .then((cred) => console.log('Backend authenticated to Firebase as:', cred.user.email))
    .catch((err) => console.error('Backend Firebase authentication failed:', err.message));
}

export default app;
