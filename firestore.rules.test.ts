import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { setDoc, getDoc, collection, addDoc, updateDoc } from "firebase/firestore";
import fs from "fs";

/**
 * SCMD Pro - Firestore Rules Test Suite
 */

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "scmd-pro-test",
    firestore: {
      rules: fs.readFileSync("firestore.rules", "utf8"),
      host: "localhost",
      port: 8080,
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

describe("SCMD Pro Security Rules", () => {
  const aliceId = "alice_guard";
  const aliceAuth = { uid: aliceId, token: { email: "alice@tenant1.com", email_verified: true } };
  const tenant1Id = "tenant_1";

  test("Unauthorized user cannot read tenants", async () => {
    const unauthedDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthedDb, "tenants", tenant1Id)));
  });

  test("Staff can read their own tenant config", async () => {
    // Setup: Admin creates tenant
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "tenants", tenant1Id), {
        name: "Tenant 1",
        subdomain: "t1",
        plan: "pro",
        is_active: true
      });
      // Setup Staff
      await setDoc(doc(context.firestore(), "staff", aliceId), {
        tenantId: tenant1Id,
        staffId: aliceId,
        name: "Alice",
        role: "guard"
      });
    });

    const aliceDb = testEnv.authenticatedContext(aliceId, aliceAuth.token).firestore();
    await assertSucceeds(getDoc(doc(aliceDb, "tenants", tenant1Id)));
  });

  test("Staff cannot update tenant plan (Role Escalation / Shadow Update)", async () => {
    const aliceDb = testEnv.authenticatedContext(aliceId, aliceAuth.token).firestore();
    const tenantRef = doc(aliceDb, "tenants", tenant1Id);
    
    await assertFails(updateDoc(tenantRef, { plan: "enterprise" }));
  });

  test("Staff can create patrol log for their tenant", async () => {
    const aliceDb = testEnv.authenticatedContext(aliceId, aliceAuth.token).firestore();
    const logsCol = collection(aliceDb, "patrol_logs");
    
    await assertSucceeds(addDoc(logsCol, {
      tenantId: tenant1Id,
      staffId: aliceId,
      checkpointId: "cp_1",
      status: "completed",
      createdAt: new Date() // In real rules we use request.time
    }));
  });

  test("Staff cannot create patrol log for another tenant", async () => {
    const aliceDb = testEnv.authenticatedContext(aliceId, aliceAuth.token).firestore();
    const logsCol = collection(aliceDb, "patrol_logs");
    
    await assertFails(addDoc(logsCol, {
      tenantId: "tenant_evil",
      staffId: aliceId,
      checkpointId: "cp_1",
      status: "completed",
      createdAt: new Date()
    }));
  });

  test("Public cannot modify news", async () => {
    const unauthedDb = testEnv.unauthenticatedContext().firestore();
    const newsCol = collection(unauthedDb, "news");
    await assertFails(addDoc(newsCol, { title: "Hack", content: "..." }));
  });
});

function doc(db: any, col: string, id: string) {
  return { path: `${col}/${id}` } as any;
}
