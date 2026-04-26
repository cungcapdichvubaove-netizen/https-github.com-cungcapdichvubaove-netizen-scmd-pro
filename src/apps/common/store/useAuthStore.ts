import { create } from 'zustand';
import { AuthUser } from '../../../lib/contracts';
import { resetSocket } from '../../../lib/socket';

interface AuthState {
  tenantId: string | null;
  role: AuthUser['role'] | null;
  token: string | null;
  firebaseToken: string | null;
  subscriptionPlan: 'FREE' | 'PRO' | null;
  user: { name?: string; staffId?: string } | null;
  setAuthUser: (role: AuthUser['role'] | null, tenantId?: string, token?: string, user?: { name?: string; staffId?: string }, subscriptionPlan?: 'FREE' | 'PRO', firebaseToken?: string) => void;
  clearAuth: () => void;
}

const safeLocalStorage = {
  getItem: (key: string) => {
    try { return typeof window !== 'undefined' ? localStorage.getItem(key) : null; }
    catch { return null; }
  },
  setItem: (key: string, value: string) => {
    try { if (typeof window !== 'undefined') localStorage.setItem(key, value); }
    catch {}
  },
  removeItem: (key: string) => {
    try { if (typeof window !== 'undefined') localStorage.removeItem(key); }
    catch {}
  }
};

export const useAuthStore = create<AuthState>((set) => ({
  tenantId: safeLocalStorage.getItem('scmd_tenant_id'),
  role: (safeLocalStorage.getItem('scmd_user_role') as any) || null,
  token: safeLocalStorage.getItem('scmd_jwt'),
  firebaseToken: safeLocalStorage.getItem('scmd_firebase_token'),
  subscriptionPlan: (safeLocalStorage.getItem('scmd_subscription_plan') as any) || null,
  user: JSON.parse(safeLocalStorage.getItem('scmd_user_profile') || 'null'),
  setAuthUser: (role, tenantId, token, user, subscriptionPlan, firebaseToken) => {
    if (role) safeLocalStorage.setItem('scmd_user_role', role);
    else safeLocalStorage.removeItem('scmd_user_role');

    if (tenantId) safeLocalStorage.setItem('scmd_tenant_id', tenantId);
    else safeLocalStorage.removeItem('scmd_tenant_id');

    if (token) safeLocalStorage.setItem('scmd_jwt', token);
    
    if (firebaseToken) safeLocalStorage.setItem('scmd_firebase_token', firebaseToken);
    else if (!firebaseToken && token === undefined) { /* keep existing */ }
    else safeLocalStorage.removeItem('scmd_firebase_token');

    if (user) safeLocalStorage.setItem('scmd_user_profile', JSON.stringify(user));
    else safeLocalStorage.removeItem('scmd_user_profile');

    if (subscriptionPlan) safeLocalStorage.setItem('scmd_subscription_plan', subscriptionPlan);
    else if (role === 'super-admin') safeLocalStorage.setItem('scmd_subscription_plan', 'PRO'); // Super admin always PRO features

    set({ 
      role, 
      tenantId: tenantId || null, 
      token: token || safeLocalStorage.getItem('scmd_jwt'),
      firebaseToken: firebaseToken || safeLocalStorage.getItem('scmd_firebase_token'),
      user: user || null,
      subscriptionPlan: subscriptionPlan || (role === 'super-admin' ? 'PRO' : (safeLocalStorage.getItem('scmd_subscription_plan') as any) || 'FREE')
    });
  },
  clearAuth: () => {
    safeLocalStorage.removeItem('scmd_user_role');
    safeLocalStorage.removeItem('scmd_tenant_id');
    safeLocalStorage.removeItem('scmd_jwt');
    safeLocalStorage.removeItem('scmd_firebase_token');
    safeLocalStorage.removeItem('scmd_refresh_token');
    safeLocalStorage.removeItem('scmd_user_profile');
    safeLocalStorage.removeItem('scmd_subscription_plan');
    resetSocket();
    set({ role: null, tenantId: null, token: null, firebaseToken: null, user: null, subscriptionPlan: null });
  }
}));

