import React, { useState, useEffect } from 'react';
import { Shield, ArrowRight, Building2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { SCMDButton } from '../../common/interfaces/components/SCMDButton';
import { SCMDInput } from '../../common/interfaces/components/SCMDInput';
import { setAuthToken } from '../../common/utils/auth';
import { loginAPI } from '../../../services/auth.service';
import ReCAPTCHA from 'react-google-recaptcha';

interface TenantLoginProps {
  tenantName: string;
  initialTenantCode?: string;
  onLogin: (user: any) => void;
}

export const TenantLogin: React.FC<TenantLoginProps> = ({ tenantName, initialTenantCode = '', onLogin }) => {
  const [tenantCode, setTenantCode] = useState(initialTenantCode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captcha, setCaptcha] = useState({ id: '', num1: 0, num2: 0 });
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchCaptcha();
  }, []);

  const fetchCaptcha = async () => {
    try {
      const res = await fetch('/api/auth/captcha');
      const data = await res.json();
      setCaptcha({ id: data.captchaId, num1: data.num1, num2: data.num2 });
      setCaptchaAnswer('');
    } catch (err) {
      console.error("Failed to fetch captcha");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!captchaAnswer) {
      setError('Vui lòng nhập mã bảo mật.');
      fetchCaptcha();
      return;
    }

    const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
    if (recaptchaSiteKey && !recaptchaToken) {
      setError('Vui lòng xác thực reCAPTCHA.');
      return;
    }

    setIsLoading(true);
    
    try {
      const data = await loginAPI({ 
        tenantCode,
        username, 
        password,
        captchaId: captcha.id,
        captchaAnswer: captchaAnswer,
        recaptchaToken: recaptchaToken || undefined
      });

      setAuthToken(data.token);
      localStorage.setItem('scmd_refresh_token', data.refreshToken);
      onLogin({ ...data.user, token: data.token, firebaseToken: data.firebaseToken });
    } catch (err: any) {
      setError(err.message);
      fetchCaptcha();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-scmd-navy/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-scmd-cyber/10 blur-[120px] rounded-full" />
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-scmd-slate border border-slate-800 shadow-2xl mb-6">
            <Building2 size={40} className="text-scmd-cyber" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-2">{tenantName}</h1>
          <p className="text-slate-400 font-medium">Hệ thống Quản lý An ninh SCMD</p>
        </div>

        <div className="bg-scmd-slate/50 backdrop-blur-xl border border-slate-800 p-8 rounded-[32px] shadow-2xl">
          <form onSubmit={handleLogin} className="space-y-6">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="text-red-400 shrink-0 mt-0.5" size={18} />
                <p className="text-sm font-medium text-red-200">{error}</p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                Mã công ty (Tenant Code)
              </label>
              <SCMDInput 
                type="text" 
                placeholder="Ví dụ: acme, vinhome" 
                value={tenantCode}
                onChange={(e) => setTenantCode(e.target.value.toLowerCase())}
                required
                className="bg-slate-900/50 border-slate-800 text-white placeholder:text-slate-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                Tài khoản đăng nhập
              </label>
              <SCMDInput 
                type="text" 
                placeholder="Ví dụ: spadmin, admin, guard" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="bg-slate-900/50 border-slate-800 text-white placeholder:text-slate-600"
              />
            </div>
            
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                Mật khẩu
              </label>
              <SCMDInput 
                type="password" 
                placeholder="••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="bg-slate-900/50 border-slate-800 text-white placeholder:text-slate-600"
              />
            </div>

            <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-800">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
                <ShieldCheck size={14} className="text-scmd-cyber" />
                Xác thực bảo mật
              </label>
              <div className="flex items-center gap-4">
                <div className="font-mono text-xl font-black text-white bg-slate-950 px-4 py-2 rounded-lg border border-slate-800">
                  {captcha.num1} + {captcha.num2} = ?
                </div>
                <SCMDInput 
                  type="number" 
                  placeholder="Nhập kết quả" 
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  required
                  className="bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 text-center text-lg font-bold w-full"
                />
              </div>
            </div>

            {import.meta.env.VITE_RECAPTCHA_SITE_KEY && (
              <div className="flex justify-center">
                <ReCAPTCHA
                  sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
                  onChange={(token) => setRecaptchaToken(token)}
                  theme="dark"
                />
              </div>
            )}

            <SCMDButton 
              type="submit" 
              className="w-full h-14 text-base shadow-lg shadow-scmd-cyber/20 mt-4"
              isLoading={isLoading}
            >
              Đăng nhập an toàn <ArrowRight size={20} className="ml-2" />
            </SCMDButton>
          </form>

          {/* DEMO BYPASS SECTION FOR PREVIEW */}
          <div className="mt-6 pt-6 border-t border-slate-800/50">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest text-center mb-4">
              Dành cho môi trường Preview
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button 
                type="button"
                onClick={async () => {
                  const ans = (captcha.num1 + captcha.num2).toString();
                  setTenantCode('admin');
                  setUsername('admin');
                  setPassword('Admin@2026!');
                  setCaptchaAnswer(ans);
                  setIsLoading(true);
                  try {
                    const data = await loginAPI({ tenantCode: 'admin', username: 'admin', password: 'Admin@2026!', captchaId: captcha.id, captchaAnswer: ans });
                    setAuthToken(data.token);
                    localStorage.setItem('scmd_refresh_token', data.refreshToken);
                    onLogin({ ...data.user, token: data.token, firebaseToken: data.firebaseToken });
                  } catch (err: any) { setError(err.message); fetchCaptcha(); } finally { setIsLoading(false); }
                }}
                className="py-2 px-3 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-xl text-xs font-bold hover:bg-indigo-500/20 transition-colors"
                disabled={isLoading}
              >
                Super Admin
              </button>
              <button 
                type="button"
                onClick={async () => {
                  const ans = (captcha.num1 + captcha.num2).toString();
                  setTenantCode('demo');
                  setUsername('demo_admin');
                  setPassword('Demo@2026!');
                  setCaptchaAnswer(ans);
                  setIsLoading(true);
                  try {
                    const data = await loginAPI({ tenantCode: 'demo', username: 'demo_admin', password: 'Demo@2026!', captchaId: captcha.id, captchaAnswer: ans });
                    setAuthToken(data.token);
                    localStorage.setItem('scmd_refresh_token', data.refreshToken);
                    onLogin({ ...data.user, token: data.token, firebaseToken: data.firebaseToken });
                  } catch (err: any) { setError(err.message); fetchCaptcha(); } finally { setIsLoading(false); }
                }}
                className="py-2 px-3 bg-scmd-cyber/10 text-scmd-cyber border border-scmd-cyber/20 rounded-xl text-xs font-bold hover:bg-scmd-cyber/20 transition-colors"
                disabled={isLoading}
              >
                Tenant Admin
              </button>
              <button 
                type="button"
                onClick={async () => {
                  const ans = (captcha.num1 + captcha.num2).toString();
                  setTenantCode('demo');
                  setUsername('test_guard_1');
                  setPassword('Guard@2026!');
                  setCaptchaAnswer(ans);
                  setIsLoading(true);
                  try {
                    const data = await loginAPI({ tenantCode: 'demo', username: 'test_guard_1', password: 'Guard@2026!', captchaId: captcha.id, captchaAnswer: ans });
                    setAuthToken(data.token);
                    localStorage.setItem('scmd_refresh_token', data.refreshToken);
                    onLogin({ ...data.user, token: data.token, firebaseToken: data.firebaseToken });
                  } catch (err: any) { setError(err.message); fetchCaptcha(); } finally { setIsLoading(false); }
                }}
                className="py-2 px-3 bg-scmd-safety/10 text-scmd-safety border border-scmd-safety/20 rounded-xl text-xs font-bold hover:bg-scmd-safety/20 transition-colors"
                disabled={isLoading}
              >
                Staff (Guard)
              </button>
            </div>
          </div>
          {/* END DEMO BYPASS */}

          <div className="mt-8 pt-6 border-t border-slate-800/50 text-center">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center justify-center gap-2">
              <Shield size={12} />
              Được bảo vệ bởi SCMD Security + Anti-DDoS
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
