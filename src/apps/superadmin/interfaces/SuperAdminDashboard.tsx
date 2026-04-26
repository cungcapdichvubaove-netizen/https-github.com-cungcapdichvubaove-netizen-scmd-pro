import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  LayoutDashboard,
  LogOut,
  Sparkles,
  Loader2,
  ChevronRight,
  Shield, 
  Globe,
  Newspaper,
  Bug,
  XCircle,
  AlertTriangle,
  TrendingUp,
  Zap,
  Database,
  ShieldCheck,
  RefreshCw,
  Users,
  Phone,
  MapPin,
  ExternalLink,
  User,
  CheckCircle2
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { getAuthHeaders } from '../../common/utils/auth';
import { NewsManagement } from './components/NewsManagement';
import { TenantOverview } from './components/TenantOverview';
import { TenantList } from './components/TenantList';
import { SuperAdminStats } from '../../../server/domain/entities';
import translations from '../../common/constants/translations.json';

interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  schema_name: string;
  plan: string;
  subscriptionPlan?: 'FREE' | 'PRO';
  maxEmployees: number;
  status: string;
  expiry_date: string;
  contactEmail?: string;
  contactPhone?: string;
  ownerName?: string;
  features_enabled: {
    patrol: boolean;
    attendance: boolean;
    ai_analytics: boolean;
  };
  provisioning_status?: 'queued' | 'cloning_schema' | 'generating_ssl' | 'running_health_checks' | 'active';
  ssl_enabled?: boolean;
  health_check?: {
    tables_initialized: boolean;
    dns_resolved: boolean;
    ssl_valid: boolean;
    timestamp: string;
  };
}

export const SuperAdminDashboard: React.FC = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'tenants' | 'news'>('overview');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [suggestedSubdomain, setSuggestedSubdomain] = useState('');
  const [generatingSubdomain, setGeneratingSubdomain] = useState(false);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [newManagerName, setNewManagerName] = useState('');
  const [newManagerEmail, setNewManagerEmail] = useState('');
  const [newManagerPhone, setNewManagerPhone] = useState('');
  const [contactLead, setContactLead] = useState<any | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [updatingSubscriptionId, setUpdatingSubscriptionId] = useState<string | null>(null);

  // Bug Report State
  const [showBugReport, setShowBugReport] = useState(false);
  const [bugReport, setBugReport] = useState({ title: '', description: '', severity: 'medium' as 'low' | 'medium' | 'high' });
  const [isSubmittingBug, setIsSubmittingBug] = useState(false);

  useEffect(() => {
    const role = localStorage.getItem('scmd_user_role');
    if (role !== 'super-admin') {
      window.location.href = '/';
      return;
    }
    loadInitialData();
    const interval = setInterval(() => fetchStats(), 10000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('scmd_user_role');
    localStorage.removeItem('scmd_jwt');
    window.location.href = '/';
  };

  const loadInitialData = async () => {
    await Promise.all([fetchTenants(), fetchStats()]);
  };

  const fetchTenants = async () => {
    try {
      const res = await fetch('/api/admin/tenants', { 
        headers: getAuthHeaders({ 'x-mock-role': 'super-admin' }) 
      });
      if (res.status === 401) {
        localStorage.removeItem('scmd_user_role');
        localStorage.removeItem('scmd_jwt');
        window.location.href = '/';
        return;
      }
      if (!res.ok) {
        const text = await res.text();
        console.error(`API Error (/api/admin/tenants): ${res.status}`, text.substring(0, 100));
        throw new Error(`API Error: ${res.status}`);
      }
      const data = await res.json();
      setTenants(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Error fetching tenants:", err?.message || err);
    }
  };

  const handleUpdateSubscription = async (tenantId: string, newPlan: 'FREE' | 'PRO') => {
    setUpdatingSubscriptionId(tenantId);
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/subscription`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders({ 'x-mock-role': 'super-admin' }),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ plan: newPlan })
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Lỗi cập nhật: ${res.status}`);
      }

      setTenants(prev => prev.map(t => 
        t.id === tenantId 
          ? { ...t, subscriptionPlan: newPlan, plan: newPlan === 'PRO' ? 'ENTERPRISE' : 'TRIAL' } 
          : t
      ));
    } catch (err) {
      console.error("Error updating subscription:", err);
      alert(`Không thể cập nhật gói cước: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUpdatingSubscriptionId(null);
    }
  };

  const fetchStats = async (force: boolean = false) => {
    try {
      const res = await fetch(`/api/admin/stats${force ? '?refresh=true' : ''}`, { 
        headers: getAuthHeaders({ 'x-mock-role': 'super-admin' }) 
      });
      if (res.status === 401) {
        localStorage.removeItem('scmd_user_role');
        localStorage.removeItem('scmd_jwt');
        window.location.href = '/';
        return;
      }
      if (!res.ok) {
        const text = await res.text();
        console.error(`API Error (/api/admin/stats): ${res.status}`, text.substring(0, 100));
        throw new Error(`API Error: ${res.status}`);
      }
      const data = await res.json();
      if (data && typeof data === 'object') {
        setStats(data);
      } else {
        console.warn("Received invalid stats format", data);
      }
    } catch (err: any) {
      console.error("Error fetching stats:", err?.message || err);
    }
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchStats(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const handleReportBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugReport.title || !bugReport.description) return;
    setIsSubmittingBug(true);
    try {
      // In a real app, this would be an API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      alert("Hệ thống đã ghi nhận báo cáo lỗi. Đội ngũ kỹ thuật sẽ xử lý sớm nhất có thể!");
      setShowBugReport(false);
      setBugReport({ title: '', description: '', severity: 'medium' });
    } catch (err) {
      console.error(err);
      alert("Có lỗi xảy ra khi gửi báo cáo.");
    } finally {
      setIsSubmittingBug(false);
    }
  };

  const toggleStatus = async (tenantId: string, currentStatus: string) => {
    const action = currentStatus === 'active' ? 'suspend' : 'activate';
    const newStatus = action === 'activate' ? 'active' : 'suspended';
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/${action}`, {
        method: 'POST',
        headers: getAuthHeaders({ 'x-mock-role': 'super-admin' })
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API Error: ${res.status} - ${text}`);
      }
      setTenants(prev => prev.map(t => t.id === tenantId ? { ...t, status: newStatus } : t));
    } catch (err) {
      console.error(err);
      alert("Lỗi khi thay đổi trạng thái: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleUpdateMaxEmployees = async (tenantId: string, count: number) => {
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/max-employees`, {
        method: 'PATCH',
        headers: {
          ...getAuthHeaders({ 'x-mock-role': 'super-admin' }),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ max_employees: count })
      });

      if (res.ok) {
        setTenants(prev => prev.map(t => t.id === tenantId ? { ...t, maxEmployees: count } : t));
      } else {
        const text = await res.text();
        throw new Error(text);
      }
    } catch (err) {
      console.error("Error updating max employees:", err);
      alert("Lỗi khi cập nhật giới hạn user.");
    }
  };

  const generateSubdomain = async () => {
    if (!newCompanyName) return;
    setGeneratingSubdomain(true);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        setSuggestedSubdomain(newCompanyName.toLowerCase().replace(/\s+/g, ''));
        return;
      }
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Bạn là chuyên gia hệ thống SaaS. Hãy tạo một subdomain duy nhất, ngắn gọn, chuyên nghiệp (chỉ dùng chữ thường, không dấu, không khoảng trắng, không ký tự đặc biệt) cho công ty bảo vệ có tên: "${newCompanyName}". Trả về duy nhất chuỗi subdomain (ví dụ: baoveanbinh).`
      });
      const text = response.text ?? '';
      setSuggestedSubdomain(text.trim().toLowerCase());
    } catch (err) {
      console.error(err);
      setSuggestedSubdomain(newCompanyName.toLowerCase().replace(/\s+/g, ''));
    } finally {
      setGeneratingSubdomain(false);
    }
  };

  const handleOnboarding = async () => {
    if (!newCompanyName || !suggestedSubdomain || !newManagerName || !newManagerEmail || !newManagerPhone) {
      alert("Vui lòng điền đầy đủ thông tin quản lý.");
      return;
    }
    setOnboardingLoading(true);
    try {
      const res = await fetch('/api/admin/tenants/onboarding', {
        method: 'POST',
        headers: getAuthHeaders({ 'x-mock-role': 'super-admin' }),
        body: JSON.stringify({ 
          name: newCompanyName, 
          subdomain: suggestedSubdomain,
          plan: 'TRIAL',
          ownerName: newManagerName,
          contactEmail: newManagerEmail,
          contactPhone: newManagerPhone,
          status: 'active'
        })
      });
      if (res.ok) {
        await loadInitialData();
        setShowOnboarding(false);
        setNewCompanyName('');
        setSuggestedSubdomain('');
        setNewManagerName('');
        setNewManagerEmail('');
        setNewManagerPhone('');
      } else {
        const text = await res.text();
        console.error(`API Error (onboarding): ${res.status}`, text.substring(0, 100));
        alert(`Lỗi đăng ký: ${text}`);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setOnboardingLoading(false);
    }
  };

  const handleFeatureToggle = async (tenantId: string, feature: 'patrol' | 'attendance' | 'ai_analytics', currentValue: boolean) => {
    try {
      const tenant = tenants.find(t => t.id === tenantId);
      if (!tenant) return;
      
      const updatedFeatures = {
        ...tenant.features_enabled,
        [feature]: !currentValue
      };

      const res = await fetch(`/api/admin/tenants/${tenantId}/features`, {
        method: 'PATCH',
        headers: getAuthHeaders({ 'x-mock-role': 'super-admin' }),
        body: JSON.stringify({ features_enabled: updatedFeatures })
      });

      if (res.ok) {
        setTenants(prev => prev.map(t => t.id === tenantId ? { ...t, features_enabled: updatedFeatures } : t));
      }
    } catch (err) {
      console.error("Error toggling feature:", err);
    }
  };

  const handleResetPassword = async (tenantId: string) => {
    const newPassword = prompt("Nhập mật khẩu mới cho Admin (hoặc để trống để tạo ngẫu nhiên):");
    if (newPassword === null) return; // Cancelled

    const finalPassword = newPassword.trim() || Math.random().toString(36).slice(-8);

    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/reset-password`, {
        method: 'POST',
        headers: getAuthHeaders({ 'x-mock-role': 'super-admin' }),
        body: JSON.stringify({ new_password: finalPassword })
      });

      if (res.ok) {
        alert(`Đã reset mật khẩu thành công!\nMật khẩu mới: ${finalPassword}`);
      } else {
        alert("Lỗi khi reset mật khẩu.");
      }
    } catch (err) {
      console.error("Error resetting password:", err);
      alert("Lỗi khi reset mật khẩu.");
    }
  };

  return (
    <div className="flex h-screen bg-scmd-navy text-slate-100 font-sans selection:bg-scmd-cyber/30 overflow-hidden">
      {/* Sidebar */}
      <aside className={cn(
        "bg-scmd-slate/50 backdrop-blur-xl border-r border-white/5 flex flex-col shrink-0 z-20 transition-all duration-500 relative",
        isSidebarCollapsed ? "w-20" : "w-72"
      )}>
        <div className="p-8 flex items-center justify-between overflow-hidden">
          {!isSidebarCollapsed && (
            <div className="flex items-center gap-4 animate-in fade-in duration-500">
              <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-sky-500/20 rotate-3">
                <Shield className="text-white" size={28} />
              </div>
              <div>
                <h1 className="font-black text-xl tracking-tighter leading-none">SCMD <span className="text-sky-400">NOC</span></h1>
                <p className="text-[10px] text-slate-500 uppercase font-black tracking-[0.2em] mt-1">Strategic Command</p>
              </div>
            </div>
          )}
          {isSidebarCollapsed && (
            <div className="w-10 h-10 bg-gradient-to-br from-sky-500 to-indigo-600 rounded-xl flex items-center justify-center mx-auto shadow-lg shadow-sky-500/20">
              <Shield className="text-white" size={20} />
            </div>
          )}

          <button 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className={cn(
              "absolute -right-3 top-12 w-6 h-6 bg-sky-500 text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-all z-40",
              isSidebarCollapsed && "rotate-180"
            )}
          >
            <ChevronRight size={14} strokeWidth={3} />
          </button>
        </div>

        <nav className="flex-1 p-6 space-y-1.5 overflow-y-auto no-scrollbar">
          <button 
            onClick={() => setActiveTab('overview')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold text-sm transition-all duration-300",
              activeTab === 'overview' 
                ? "bg-white/10 text-white shadow-xl shadow-black/20" 
                : "text-slate-500 hover:text-slate-300 hover:bg-white/5",
              isSidebarCollapsed && "justify-center px-0"
            )}
          >
            <LayoutDashboard size={20} className={activeTab === 'overview' ? "text-sky-400" : ""} />
            {!isSidebarCollapsed && "Business Radar"}
          </button>
          <button 
            onClick={() => setActiveTab('tenants')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold text-sm transition-all duration-300",
              activeTab === 'tenants' 
                ? "bg-white/10 text-white shadow-xl shadow-black/20" 
                : "text-slate-500 hover:text-slate-300 hover:bg-white/5",
              isSidebarCollapsed && "justify-center px-0"
            )}
          >
            <Building2 size={20} className={activeTab === 'tenants' ? "text-emerald-400" : ""} />
            {!isSidebarCollapsed && translations.entities.tenants}
          </button>
          <button 
            onClick={() => setActiveTab('news')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold text-sm transition-all duration-300",
              activeTab === 'news' 
                ? "bg-white/10 text-white shadow-xl shadow-black/20" 
                : "text-slate-500 hover:text-slate-300 hover:bg-white/5",
              isSidebarCollapsed && "justify-center px-0"
            )}
          >
            <Newspaper size={20} className={activeTab === 'news' ? "text-blue-400" : ""} />
            {!isSidebarCollapsed && "Quản lý Tin tức"}
          </button>
          {!isSidebarCollapsed && (
            <div className="pt-6 pb-2 px-4 animate-in fade-in duration-500">
              <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">Intelligence</p>
            </div>
          )}
          <button className={cn(
            "w-full flex items-center gap-3 px-4 py-3.5 text-slate-500 hover:text-slate-300 hover:bg-white/5 rounded-2xl font-bold text-sm transition-all",
            isSidebarCollapsed && "justify-center px-0"
          )}>
            <TrendingUp size={20} />
            {!isSidebarCollapsed && "Market Growth"}
          </button>
          <button className={cn(
            "w-full flex items-center gap-3 px-4 py-3.5 text-slate-500 hover:text-slate-300 hover:bg-white/5 rounded-2xl font-bold text-sm transition-all",
            isSidebarCollapsed && "justify-center px-0"
          )}>
            <Zap size={20} />
            {!isSidebarCollapsed && "Usage Analytics"}
          </button>
        </nav>

        <div className="p-6 border-t border-white/5">
          {!isSidebarCollapsed && (
            <div className="bg-white/5 rounded-2xl p-4 mb-4 animate-in fade-in duration-500">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <p className="text-[10px] font-bold text-slate-400 uppercase">{translations.common.status} hệ thống</p>
              </div>
              <p className="text-xs font-medium text-slate-300">Tất cả các trạm đang hoạt động</p>
            </div>
          )}
          <button 
            onClick={handleLogout}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3.5 text-red-400/70 hover:text-red-400 hover:bg-red-500/5 rounded-2xl font-bold text-sm transition-all",
              isSidebarCollapsed && "justify-center px-0"
            )}
          >
            <LogOut size={20} />
            {!isSidebarCollapsed && "Kết thúc phiên làm việc"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative z-10">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-sky-500/5 blur-[120px] rounded-full -z-10" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-500/5 blur-[120px] rounded-full -z-10" />

        <div className="p-10 max-w-7xl mx-auto">
          {activeTab === 'overview' && (
            <div className="space-y-10 animate-in fade-in duration-700">
              <header className="flex justify-between items-end">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <div className="px-2 py-0.5 bg-scmd-cyber/10 border border-scmd-cyber/20 rounded text-[10px] font-black text-scmd-cyber uppercase tracking-widest flex items-center gap-1.5">
                      <Database size={10} />
                      {translations.dashboard.last_sync}
                    </div>
                    <div className="px-2 py-0.5 bg-scmd-safety/10 border border-scmd-safety/20 rounded text-[10px] font-black text-scmd-safety uppercase tracking-widest flex items-center gap-1.5">
                      <ShieldCheck size={10} />
                      {translations.dashboard.security_masking}
                    </div>
                    <p className="text-xs text-slate-500 font-medium">
                      Đồng bộ cuối: {stats?.lastUpdated ? new Date(stats.lastUpdated).toLocaleTimeString() : '---'}
                    </p>
                  </div>
                  <h2 className="text-5xl font-black tracking-tighter text-white">{translations.dashboard.title}</h2>
                  <p className="text-slate-400 mt-2 font-medium text-lg">{translations.dashboard.subtitle}</p>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={() => setShowBugReport(true)}
                    className="p-4 bg-scmd-alert/10 border border-scmd-alert/20 rounded-2xl text-scmd-alert hover:text-white hover:bg-scmd-alert/20 transition-all flex items-center gap-2 group"
                    title="Báo cáo lỗi / Sự cố"
                  >
                    <Bug size={20} />
                    <span className="text-xs font-black uppercase tracking-widest hidden group-hover:inline">Report Issue</span>
                  </button>
                  <button 
                    onClick={handleManualRefresh}
                    disabled={isRefreshing}
                    className="p-4 bg-white/5 border border-white/10 rounded-2xl text-slate-400 hover:text-white hover:bg-white/10 transition-all flex items-center gap-2 group"
                  >
                    <RefreshCw size={20} className={cn("transition-transform duration-700", isRefreshing && "animate-spin")} />
                    <span className="text-xs font-black uppercase tracking-widest hidden group-hover:inline">Refresh View</span>
                  </button>
                  <button className="p-4 bg-white/5 border border-white/10 rounded-2xl text-slate-400 hover:text-white hover:bg-white/10 transition-all">
                    <Globe size={20} />
                  </button>
                </div>
              </header>

              {stats && <TenantOverview stats={stats} setContactLead={setContactLead} />}
            </div>
          )}

          {activeTab === 'tenants' && (
            <TenantList 
              tenants={tenants}
              onToggleStatus={toggleStatus}
              onUpdateSubscription={handleUpdateSubscription}
              onUpdateMaxEmployees={handleUpdateMaxEmployees}
              onFeatureToggle={handleFeatureToggle}
              onResetPassword={handleResetPassword}
              setShowOnboarding={setShowOnboarding}
              updatingSubscriptionId={updatingSubscriptionId}
            />
          )}

          {activeTab === 'news' && (
            <NewsManagement />
          )}
        </div>
      </main>

      {contactLead && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/90 backdrop-blur-xl p-4">
          <div className="bg-slate-900 w-full max-w-lg rounded-[40px] shadow-2xl border border-white/10 overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="p-10">
              <div className="flex justify-between items-start mb-10">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-sky-500/10 border border-sky-500/20 rounded-3xl flex items-center justify-center">
                    <Building2 className="text-sky-400" size={32} />
                  </div>
                  <div>
                    <h3 className="text-3xl font-black text-white tracking-tight">{contactLead.name}</h3>
                    <p className="text-sky-500 text-xs font-black uppercase tracking-widest mt-1">Phát hiện khách hàng tiềm năng</p>
                  </div>
                </div>
                <button 
                  onClick={() => setContactLead(null)}
                  className="p-3 text-slate-500 hover:text-white hover:bg-white/5 rounded-2xl transition-all"
                >
                  <XCircle size={28} />
                </button>
              </div>

              <div className="space-y-8">
                <div className="grid grid-cols-1 gap-6">
                  <div className="p-6 bg-white/5 border border-white/5 rounded-[32px] space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center text-sky-400">
                        <Users size={24} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Giám đốc an ninh</p>
                        <p className="text-lg font-black text-white">{contactLead.contact?.name ?? 'N/A'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center text-emerald-400">
                        <Phone size={24} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Số điện thoại</p>
                        <p className="text-lg font-black text-white">{contactLead.contact?.phone ?? 'N/A'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center text-amber-400">
                        <MapPin size={24} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Vị trí địa lý</p>
                        <p className="text-lg font-black text-white">{contactLead.contact?.location ?? 'N/A'}</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-6 bg-white/5 border border-white/5 rounded-[32px] text-center">
                      <p className="text-2xl font-black text-white">{contactLead.staffCount}</p>
                      <p className="text-[10px] font-bold text-slate-500 uppercase">{translations.entities.staff}</p>
                    </div>
                    <div className="p-6 bg-white/5 border border-white/5 rounded-[32px] text-center">
                      <p className="text-2xl font-black text-white">{contactLead.checkpointCount}</p>
                      <p className="text-[10px] font-bold text-slate-500 uppercase">{translations.entities.checkpoints}</p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button className="flex-1 h-16 bg-sky-500 text-slate-950 rounded-2xl text-lg font-black shadow-2xl shadow-sky-500/20 hover:bg-sky-400 transition-all flex items-center justify-center gap-3">
                    <Phone size={20} />
                    Gọi Ngay
                  </button>
                  <button className="w-16 h-16 bg-white/5 border border-white/10 text-white rounded-2xl flex items-center justify-center hover:bg-white/10 transition-all">
                    <ExternalLink size={24} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Onboarding Modal */}
      {showOnboarding && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <div className="bg-slate-900 w-full max-w-md rounded-[40px] shadow-2xl border border-white/10 overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="p-10">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-3xl font-black text-white tracking-tight">Thêm {translations.entities.tenant}</h3>
                  <p className="text-slate-500 text-sm mt-1 font-medium">Đăng ký {translations.entities.tenant} mới vào hệ thống.</p>
                </div>
                <button 
                  onClick={() => setShowOnboarding(false)}
                  className="p-3 text-slate-500 hover:text-white hover:bg-white/5 rounded-2xl transition-all"
                >
                  <XCircle size={28} />
                </button>
              </div>

              <div className="space-y-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Tên doanh nghiệp</label>
                  <input 
                    type="text" 
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    placeholder="Ví dụ: Bảo vệ An Bình"
                    className="w-full px-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500/50 transition-all text-white placeholder:text-slate-700"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center ml-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Subdomain</label>
                    <button 
                      onClick={generateSubdomain}
                      disabled={!newCompanyName || generatingSubdomain}
                      className="text-[10px] font-black text-sky-400 flex items-center gap-1.5 hover:text-sky-300 disabled:opacity-50 transition-colors"
                    >
                      {generatingSubdomain ? <Loader2 className="animate-spin" size={12} /> : <Sparkles size={12} />}
                      AI GENERATE
                    </button>
                  </div>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={suggestedSubdomain}
                      onChange={(e) => setSuggestedSubdomain(e.target.value)}
                      placeholder="baoveanbinh"
                      className="w-full pl-6 pr-28 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500/50 transition-all text-white placeholder:text-slate-700"
                    />
                    <span className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-600 font-black text-xs">.scmd.vn</span>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-white/5">
                  <div className="flex items-center gap-2 mb-2">
                    <User size={14} className="text-sky-500" />
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Thông tin quản trị viên</span>
                  </div>
                  
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Họ tên người quản lý</label>
                    <input 
                      type="text" 
                      value={newManagerName}
                      onChange={(e) => setNewManagerName(e.target.value)}
                      placeholder="Ví dụ: Nguyễn Văn A"
                      className="w-full px-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500/50 transition-all text-white placeholder:text-slate-700"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Email</label>
                      <input 
                        type="email" 
                        value={newManagerEmail}
                        onChange={(e) => setNewManagerEmail(e.target.value)}
                        placeholder="manager@domain.com"
                        className="w-full px-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500/50 transition-all text-white placeholder:text-slate-700"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Số điện thoại</label>
                      <input 
                        type="tel" 
                        value={newManagerPhone}
                        onChange={(e) => setNewManagerPhone(e.target.value)}
                        placeholder="09xxx..."
                        className="w-full px-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500/50 transition-all text-white placeholder:text-slate-700"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-emerald-500/5 border border-emerald-500/10 rounded-3xl flex gap-4">
                  <CheckCircle2 className="text-emerald-500 shrink-0" size={24} />
                  <p className="text-xs text-slate-400 font-medium leading-relaxed">
                    Mặc định: Gói <strong className="text-emerald-400">Miễn phí</strong>, giới hạn <strong className="text-emerald-400">3 nhân sự</strong>. Hệ thống sẽ tự động cấp phát tài nguyên DevOps.
                  </p>
                </div>

                <button 
                  onClick={handleOnboarding}
                  disabled={!newCompanyName || !suggestedSubdomain || onboardingLoading || !newManagerName || !newManagerEmail || !newManagerPhone}
                  className="w-full h-16 bg-sky-500 text-slate-950 rounded-2xl text-lg font-black shadow-2xl shadow-sky-500/20 hover:bg-sky-400 disabled:opacity-50 transition-all flex items-center justify-center gap-3"
                >
                  {onboardingLoading ? <Loader2 className="animate-spin" /> : (
                    <>
                      <Zap size={20} />
                      Xác nhận đăng ký
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bug Report Modal */}
      {showBugReport && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-slate-900 w-full max-w-lg rounded-[40px] shadow-2xl border border-red-500/20 overflow-hidden"
          >
            <form onSubmit={handleReportBug} className="p-10">
              <div className="flex justify-between items-start mb-8">
                <div className="flex gap-4">
                  <div className="w-14 h-14 bg-red-500/10 rounded-2xl flex items-center justify-center shrink-0">
                    <Bug className="text-red-500" size={32} />
                  </div>
                  <div>
                    <h3 className="text-3xl font-black text-white tracking-tight">Báo cáo Sự cố</h3>
                    <p className="text-slate-500 text-sm mt-1 font-medium">Giúp chúng tôi cải thiện hệ thống SCMD Pro.</p>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowBugReport(false)}
                  className="p-3 text-slate-500 hover:text-white hover:bg-white/5 rounded-2xl transition-all"
                >
                  <XCircle size={28} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Tiêu đề lỗi</label>
                  <input 
                    required
                    type="text" 
                    value={bugReport.title}
                    onChange={(e) => setBugReport(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Ví dụ: Lỗi không thể xuất PDF báo cáo"
                    className="w-full px-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50 transition-all text-white"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Mô tả chi tiết</label>
                  <textarea 
                    required
                    rows={4}
                    value={bugReport.description}
                    onChange={(e) => setBugReport(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Hãy mô tả các bước để tái hiện lỗi này..."
                    className="w-full px-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50 transition-all text-white resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Mức độ ưu tiên</label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['low', 'medium', 'high'] as const).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setBugReport(prev => ({ ...prev, severity: sev }))}
                        className={cn(
                          "py-3 rounded-xl border font-bold text-xs uppercase tracking-widest transition-all",
                          bugReport.severity === sev 
                            ? "bg-red-500/20 border-red-500 text-red-400 shadow-lg shadow-red-500/10" 
                            : "bg-slate-950/50 border-white/5 text-slate-600 hover:border-white/20"
                        )}
                      >
                        {sev === 'low' ? 'Thấp' : sev === 'medium' ? 'Vừa' : 'Nghiêm trọng'}
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  disabled={isSubmittingBug || !bugReport.title || !bugReport.description}
                  type="submit"
                  className="w-full h-16 bg-red-600 text-white rounded-2xl text-lg font-black shadow-2xl shadow-red-600/20 hover:bg-red-500 disabled:opacity-50 transition-all flex items-center justify-center gap-3 mt-4"
                >
                  {isSubmittingBug ? <Loader2 className="animate-spin" /> : (
                    <>
                      <AlertTriangle size={20} />
                      Gửi Báo cáo
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
