const getAuthToken = () => localStorage.getItem('scmd_jwt');
const getRefreshToken = () => localStorage.getItem('scmd_refresh_token');
const getTenantId = () => localStorage.getItem('scmd_tenant_id');

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

const subscribeTokenRefresh = (cb: (token: string) => void) => {
  refreshSubscribers.push(cb);
};

const onTokenRefreshed = (token: string) => {
  refreshSubscribers.map((cb) => cb(token));
  refreshSubscribers = [];
};

export const apiFetch = async <T = any>(url: string, options: RequestInit & { responseType?: 'json' | 'blob' } = {}): Promise<T> => {
  const token = getAuthToken();
  const tenantId = getTenantId();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Inject tenant context toàn hệ thống (System-wide tenant context injection)
  if (tenantId) {
    headers['x-tenant-id'] = tenantId;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    const refreshToken = getRefreshToken();
    
    if (refreshToken && !isRefreshing) {
      isRefreshing = true;
      
      try {
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken })
        });

        if (refreshRes.ok) {
          const data = await refreshRes.json();
          localStorage.setItem('scmd_jwt', data.token);
          if (data.refreshToken) {
            localStorage.setItem('scmd_refresh_token', data.refreshToken);
          }
          onTokenRefreshed(data.token);
          isRefreshing = false;

          // Retry the original request
          return apiFetch(url, options);
        }
      } catch (err) {
        console.error("Auto refresh failed", err);
      } finally {
        isRefreshing = false;
      }
    } else if (isRefreshing) {
      // If refresh is already in progress, wait for it
      return new Promise((resolve) => {
        subscribeTokenRefresh((newToken) => {
          const updatedOptions = {
            ...options,
            headers: {
              ...((options.headers as Record<string, string>) || {}),
              'Authorization': `Bearer ${newToken}`
            }
          };
          resolve(apiFetch(url, updatedOptions));
        });
      });
    }

    // Basic handle: token expired or invalid and refresh failed
    localStorage.removeItem('scmd_jwt');
    localStorage.removeItem('scmd_refresh_token');
    localStorage.removeItem('scmd_tenant_id');
    localStorage.removeItem('scmd_user_role');
    localStorage.removeItem('scmd_user_profile');
    
    // Optional: reload to trigger redirect to login if integrated with routing
    // window.location.href = '/login';
  }

  if (!res.ok) {
    const contentType = res.headers.get('content-type');
    let errorMessage = 'API Request Failed';
    if (contentType && contentType.includes('application/json')) {
      const err = await res.json().catch(() => ({}));
      errorMessage = err.error || err.message || errorMessage;
    } else {
      // If HTML or text, just use status text
      errorMessage = `Error ${res.status}: ${res.statusText}`;
    }
    throw new Error(errorMessage);
  }

  if (options.responseType === 'blob') {
    return res.blob() as any;
  }

  const contentType = res.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return res.json();
  }
  
  return res.text() as any;
};
