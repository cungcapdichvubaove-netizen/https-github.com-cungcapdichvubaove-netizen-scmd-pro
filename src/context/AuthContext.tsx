import React, { createContext, useContext, useState, useEffect } from "react";
import { useAuthStore } from "../apps/common/store/useAuthStore";
import { getMe } from "../services/auth.service";
import { AuthUser } from "../lib/contracts";
import { getSocket } from "../lib/socket";
import { auth } from "../lib/firebase";
import { signInWithCustomToken, signOut } from "firebase/auth";

interface AuthContextType {
  token: string | null;
  role: AuthUser['role'] | null;
  tenantId: string | null;
  subscriptionPlan: 'FREE' | 'PRO' | null;
  user: { name?: string; staffId?: string } | null;
  login: (data: { token: string; role: AuthUser['role']; tenantId: string; name?: string; staffId?: string; subscriptionPlan?: 'FREE' | 'PRO'; firebaseToken?: string }) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>(null!);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const store = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);

  // Real-time Auth Integration: Manage socket connection based on token state
  useEffect(() => {
    const socket = getSocket(store.token);
    
    if (store.token) {
      if (!socket.connected) {
        socket.connect();
      }
    } else {
      if (socket.connected) {
        socket.disconnect();
      }
    }
  }, [store.token]);

  // Firebase Auth Integration
  useEffect(() => {
    if (store.firebaseToken) {
      // Avoid re-signing if already authenticated with same UID
      if (auth.currentUser?.uid !== store.user?.staffId) {
        signInWithCustomToken(auth, store.firebaseToken).catch(err => {
          console.error("Firebase Auth failed:", err);
        });
      }
    } else {
      if (auth.currentUser) {
        signOut(auth);
      }
    }
  }, [store.firebaseToken, store.user?.staffId]);

  const refreshSession = async () => {
    if (store.token) {
      try {
        const data = await getMe();
        if (data.user) {
          store.setAuthUser(
            data.user.role, 
            data.user.tenantId, 
            store.token, 
            { 
              name: data.user.fullName, 
              staffId: data.user.id 
            },
            (data.tenant?.subscriptionPlan as 'FREE' | 'PRO') || (data.tenant?.plan === 'PRO' ? 'PRO' : 'FREE')
          );
        } else {
          store.clearAuth();
        }
      } catch (err: any) {
        console.error("Session verification failed:", err);
        
        // If the error specifically mentions unauthorized or missing token, clear local state
        const isAuthError = err.message?.includes('Unauthorized') || 
                          err.message?.includes('expired') || 
                          err.message?.includes('401');

        if (isAuthError) {
           store.clearAuth();
           setIsLoading(false);
        }
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    refreshSession();
    const interval = setInterval(refreshSession, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const login = (data: { token: string; role: AuthUser['role']; tenantId: string; name?: string; staffId?: string; subscriptionPlan?: 'FREE' | 'PRO'; firebaseToken?: string }) => {
    store.setAuthUser(data.role, data.tenantId, data.token, { 
      name: data.name, 
      staffId: data.staffId 
    }, data.subscriptionPlan, data.firebaseToken);
  };

  const logout = () => {
    store.clearAuth();
  };

  return (
    <AuthContext.Provider value={{ 
      token: store.token, 
      role: store.role, 
      tenantId: store.tenantId,
      subscriptionPlan: store.subscriptionPlan,
      user: store.user,
      login, 
      logout,
      isLoading
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
