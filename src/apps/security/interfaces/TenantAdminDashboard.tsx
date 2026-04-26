import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  MapPin, 
  BarChart3, 
  Plus, 
  X,
  Trash2,
  Shield, 
  ShieldAlert,
  Search, 
  LayoutDashboard, 
  LogOut, 
  Loader2, 
  ChevronRight,
  Target,
  UserPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  AlertCircle,
  Sparkles,
  Zap,
  Camera,
  Check,
  QrCode,
  User,
  Eye,
  HelpCircle,
  Printer,
  Edit3,
  Award,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  BrainCircuit,
  Lock,
  ClipboardList
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import { cn } from '../../../lib/utils';
import translations from '../../common/constants/translations.json';
import { getAuthHeaders } from '../../common/utils/auth';
import { apiFetch } from '../../../lib/api';
import { SCMDButton } from '../../common/interfaces/components/SCMDButton';
import { SCMDCard } from '../../common/interfaces/components/SCMDCard';
import { SCMDInput } from '../../common/interfaces/components/SCMDInput';
import { CommandFeed } from './components/CommandFeed';
import { TacticalMap } from './components/TacticalMap';
import { VendorContractManagement } from './components/VendorContractManagement';
import { HelpCenter } from '../components/HelpCenter';
import { PriorityWidget } from './components/PriorityWidget';
import { WatcherInsights } from './components/WatcherInsights';
import { StaffPerformancePortfolio } from './components/StaffPerformancePortfolio';
import { SurpriseAudit } from './components/SurpriseAudit';
import { IncidentLifecycleManager } from './components/IncidentLifecycleManager';
import socket from '../../../lib/socket';
import { TaskManager } from '../../tasks/TaskManager';
import { useFeatureFlag } from '../../../shared/hooks/useFeatureFlag.js';

interface CheckItem {
  id: string;
  task: string;
  required: boolean;
  type: 'toggle' | 'photo' | 'text';
}

interface Checkpoint {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  status: string;
  qr_hash?: string;
  check_items?: CheckItem[];
}

interface Staff {
  id: string;
  staffId: string;
  name: string;
  role: string;
  username?: string;
  password?: string;
  qualifications?: string[];
  certificates?: string[];
  rewards?: string;
  disciplines?: string;
}

interface PatrolRoute {
  id: string;
  name: string;
  checkpoints: string[]; // IDs of checkpoints
  schedule: string;
  frequency: string;
}

interface PatrolLog {
  id: string;
  checkpointName: string;
  staffId: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  isSuspicious: boolean;
  suspicionReason?: string;
  checkItemsData: any[];
  createdAt: string;
}

interface Stats {
  completionRate: number;
  totalCheckpoints: number;
  completedCheckpoints: number;
  dailyStats: { name: string; completion: number }[];
}

interface Notification {
  id: string;
  type: string;
  message: string;
  createdAt: string;
}

const NavItem: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; label: string; badge?: string }> = ({ active, onClick, icon, label, badge }) => (
  <button 
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-3.5 rounded-scmd-md font-black text-[11px] uppercase tracking-widest transition-all duration-300 relative ",
      active 
        ? "bg-scmd-primary text-white shadow-lg shadow-scmd-primary/20 translate-x-1" 
        : "text-slate-500 hover:bg-slate-900 hover:text-slate-200"
    )}
  >
    <span className={cn("transition-transform duration-300", active && "scale-110")}>{icon}</span>
    <span className="flex-1 text-left">{label}</span>
    {badge && (
      <span className={cn(
        "text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md",
        active ? "bg-slate-950 text-sky-400" : "bg-sky-500 text-slate-950"
      )}>
        {badge}
      </span>
    )}
  </button>
);

const StatCard: React.FC<{ label: string; value: string; icon: React.ReactNode; trend?: string; trendInverse?: boolean; subtext?: string }> = ({ label, value, icon, trend, trendInverse, subtext }) => (
  <SCMDCard glass={false} className="bg-scmd-slate p-6 rounded-scmd-lg border border-white/5 shadow-lg hover:border-scmd-primary/30 transition-all duration-300 group">
    <div className="flex items-center justify-between mb-4">
      <div className="w-12 h-12 rounded-scmd-md bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
        {icon}
      </div>
      {trend && (
        <span className={cn(
          "px-2 py-1 rounded-scmd-sm text-[10px] font-black tracking-wider uppercase",
          trend.startsWith('+') 
            ? (trendInverse ? "bg-scmd-error/10 text-scmd-error" : "bg-scmd-success/10 text-scmd-success")
            : (trendInverse ? "bg-scmd-success/10 text-scmd-success" : "bg-scmd-error/10 text-scmd-error")
        )}>
          {trend}
        </span>
      )}
    </div>
    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.15em] mb-1">{label}</p>
    <p className="text-3xl font-black text-white tracking-tight  uppercase">{value}</p>
    {subtext && <p className="text-[10px] text-slate-500 font-bold mt-1  uppercase opacity-50">{subtext}</p>}
  </SCMDCard>
);

const FeatureLock: React.FC<{ title: string; onUpgrade: () => void }> = ({ title, onUpgrade }) => (
  <div className="flex flex-col items-center justify-center h-[60vh] text-center p-12 bg-scmd-navy/80 backdrop-blur-md rounded-scmd-xl border border-white/5 animate-in fade-in zoom-in duration-500">
    <div className="w-24 h-24 bg-scmd-primary/20 rounded-scmd-lg flex items-center justify-center mb-8 shadow-2xl relative group">
      <Lock className="text-scmd-primary w-10 h-10 group-hover:scale-110 transition-transform" />
      <motion.div 
        animate={{ scale: [1, 1.2, 1] }} 
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute inset-0 bg-scmd-primary/10 rounded-scmd-lg blur-xl"
      />
    </div>
    <h2 className="text-3xl font-black text-white mb-4 tracking-tighter uppercase ">{title}</h2>
    <p className="text-slate-400 max-w-md mb-10 font-medium leading-relaxed  text-sm">
      Tính năng này chỉ dành cho khách hàng đăng ký gói <span className="text-scmd-primary font-black uppercase">PRO</span>. Nâng cấp ngay để tối ưu hóa hiệu suất an ninh cho doanh nghiệp của bạn.
    </p>
    <SCMDButton 
      onClick={onUpgrade}
      variant="primary"
      className="px-10 h-14 bg-scmd-primary text-white font-black shadow-xl shadow-scmd-primary/30 hover:scale-105"
    >
      <Zap size={20} className="fill-current" /> NÂNG CẤP LÊN PRO
    </SCMDButton>
  </div>
);


export const TenantAdminDashboard: React.FC = () => {
  const { isPro } = useFeatureFlag();
  const [activeTab, setActiveTab] = useState<'overview' | 'sites' | 'vendors' | 'violations' | 'reports' | 'staff' | 'tasks' | 'incidents' | 'audit' | 'subscription' | 'help'>('overview');
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [routes, setRoutes] = useState<PatrolRoute[]>([]);
  const [selectedLog, setSelectedLog] = useState<PatrolLog | null>(null);
  const [editingCheckpoint, setEditingCheckpoint] = useState<Checkpoint | null>(null);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [selectedStaffDetail, setSelectedStaffDetail] = useState<Staff | null>(null);
  const [staffModalTab, setStaffModalTab] = useState<'info' | 'performance'>('info');

  // NOC Data
  const [nocFeed, setNocFeed] = useState<any[]>([]);
  const [mapData, setMapData] = useState<any[]>([]);
  const [priorities, setPriorities] = useState<any[]>([]);
  const [selectedMapPoint, setSelectedMapPoint] = useState<any>(null);

  // Watcher Data
  const [trustScore, setTrustScore] = useState<{ averageScore: number; status: string; trend?: any[] }>({ averageScore: 100, status: 'EXCELLENT', trend: [] });
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [anomalyStats, setAnomalyStats] = useState<any>(null);
  const [showBugModal, setShowBugModal] = useState(false);
  const [bugReport, setBugReport] = useState({ title: '', description: '', severity: 'LOW' });
  const [isReportingBug, setIsReportingBug] = useState(false);

  const sortedNocFeed = useMemo(() => {
    const statusPriority: Record<string, number> = { 'CRITICAL': 0, 'WARNING': 1, 'SUCCESS': 2 };
    return [...nocFeed].sort((a, b) => {
      const priorityA = statusPriority[a.status] ?? 3;
      const priorityB = statusPriority[b.status] ?? 3;
      if (priorityA !== priorityB) return priorityA - priorityB;
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  }, [nocFeed]);

  const sortedAnomalies = useMemo(() => {
    const severityPriority: Record<string, number> = { 'CRITICAL': 0, 'WARNING': 1 };
    return [...anomalies].sort((a, b) => {
      const priorityA = severityPriority[a.severity] ?? 2;
      const priorityB = severityPriority[b.severity] ?? 2;
      if (priorityA !== priorityB) return priorityA - priorityB;
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  }, [anomalies]);

  const [stats, setStats] = useState<Stats>({
    completionRate: 0,
    totalCheckpoints: 0,
    completedCheckpoints: 0,
    dailyStats: []
  });
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantInfo, setTenantInfo] = useState<any>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);
  const [activeSOS, setActiveSOS] = useState<any | null>(null);
  const [monthlyInsights, setMonthlyInsights] = useState<any | null>(null);
  const [isLoadingMonthlyAI, setIsLoadingMonthlyAI] = useState(false);

  // Form states
  const [newCheckpoint, setNewCheckpoint] = useState({ 
    name: '', 
    lat: 10.762622, 
    lon: 106.660172,
    check_items: [] as CheckItem[]
  });
  const [newStaff, setNewStaff] = useState({ 
    name: '', 
    staffId: '', 
    role: 'Guard',
    username: '',
    password: '',
    qualifications: '',
    certificates: '',
    rewards: '',
    disciplines: '',
    credentials: {
      idNumber: '',
      licenseNumber: '',
      expiryDate: ''
    }
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState<{ id: string, type: 'checkpoint' | 'staff' | 'route', name: string } | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [showQRModal, setShowQRModal] = useState<Checkpoint | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState<Staff | null>(null);
  const [printFields, setPrintFields] = useState<string[]>(['name', 'staffId', 'role', 'qualifications', 'certificates', 'rewards', 'disciplines']);

  useEffect(() => {
    fetchData();
    
    // Socket.io Real-time Listeners
    const tenantId = localStorage.getItem('scmd_tenant_id') || 'tenant_1';
    socket.emit('join_tenant', tenantId);

      socket.on('sos_alert', (data: any) => {
        console.log("SOS Alert Received:", data);
        setActiveSOS(data);
        // Add to NOC feed
        setNocFeed(prev => [{
          id: Math.random().toString(),
          title: "CẢNH BÁO SOS KHẨN CẤP",
          description: `${data.message} (Nhân viên: ${data.staffId})`,
          status: 'CRITICAL',
          timestamp: new Date().toISOString()
        }, ...prev]);
        
        // Play alert sound
        try {
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/951/951-preview.mp3');
          audio.play();
        } catch (e) {}
      });

      socket.on('notification', (data: any) => {
        console.log("Smart Notification Received:", data);
        if (data.isSecurityAlert) {
          setNocFeed(prev => {
            // If it's a grouped alert, we might want to replace existing ones if they are very recent,
            // but for simplicity, we just add the aggregated one.
            return [{
              id: data.id || Math.random().toString(),
              title: data.title,
              message: data.message,
              status: data.count > 1 ? 'CRITICAL' : 'WARNING',
              timestamp: data.timestamp || new Date().toISOString(),
              isGrouped: data.isGrouped,
              count: data.count,
              type: data.type
            }, ...prev];
          });
          
          if (data.isGrouped) {
             // Play alert sound for grouped alerts
             try {
               const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/951/951-preview.mp3');
               audio.play();
             } catch (e) {}
          }
        }
      });

    socket.on('patrol_update', (data: any) => {
      console.log("Patrol Update Received:", data);
      // Update feed
      setNocFeed(prev => [{
        id: Math.random().toString(),
        title: "Cập nhật tuần tra",
        description: `Nhân viên ${data.staffId} hoàn thành ${data.checkpointName}`,
        status: data.anomaly?.isAnomaly ? 'WARNING' : 'SUCCESS',
        timestamp: new Date().toISOString()
      }, ...prev]);

      // If anomaly, add to anomalies
      if (data.anomaly?.isAnomaly) {
        setAnomalies(prev => [{
          id: Math.random().toString(),
          title: "Bất thường tuần tra (AI)",
          description: data.anomaly.reason,
          severity: 'WARNING',
          timestamp: new Date().toISOString()
        }, ...prev]);
      }
    });

    return () => {
      socket.off('sos_alert');
      socket.off('patrol_update');
    };
  }, []);

  const fetchNocData = async () => {
    try {
      const [feed, map, prio, trust, anom] = await Promise.all([
        apiFetch<any[]>('/api/tenant/command-center/feed').catch(() => []),
        apiFetch<any[]>('/api/tenant/command-center/map-data').catch(() => []),
        apiFetch<any[]>('/api/tenant/command-center/priorities').catch(() => []),
        apiFetch<any>('/api/tenant/monitor/trust-score').catch(() => ({ averageScore: 100, status: 'EXCELLENT' })),
        apiFetch<any>('/api/tenant/monitor/anomalies').catch(err => {
          if (err.message.includes('FEATURE_DISABLED')) return { anomalies: [], stats: null };
          return { anomalies: [], stats: null };
        })
      ]);

      setNocFeed(feed);
      setMapData(map);
      setPriorities(prio);
      setTrustScore(trust);
      setAnomalies(anom.anomalies || []);
      setAnomalyStats(anom.stats || null);
    } catch (err) {
      console.error("Error fetching NOC data:", err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setIsLoadingMonthlyAI(true);
    try {
      await fetchNocData();
      
      const [
        cpData, 
        staffData, 
        statsData, 
        notifData, 
        _pricingData, 
        meData, 
        _logsData, 
        routesData, 
        _attendanceData,
        monthlyAiData
      ] = await Promise.all([
        apiFetch<Checkpoint[]>('/api/tenant/checkpoints').catch(() => []),
        apiFetch<Staff[]>('/api/tenant/staff').catch(() => []),
        apiFetch<Stats>('/api/tenant/stats').catch(() => ({ completionRate: 0, totalCheckpoints: 0, completedCheckpoints: 0, dailyStats: [] })),
        apiFetch<Notification[]>('/api/tenant/notifications').catch(() => []),
        apiFetch<any>('/api/subscriptions/pricing').catch(() => null),
        apiFetch<any>('/api/me').catch(() => ({})),
        apiFetch<PatrolLog[]>('/api/tenant/patrol-logs').catch(() => []),
        apiFetch<PatrolRoute[]>('/api/tenant/routes').catch(() => []),
        apiFetch<any[]>('/api/tenant/attendance').catch(() => []),
        apiFetch<any>(`/api/reports/smart-monthly?month=${new Date().toISOString().substring(0, 7)}`).catch(() => null)
      ]);

      setCheckpoints(cpData);
      setStaff(staffData);
      setStats(statsData);
      setNotifications(notifData);
      setTenantInfo(meData?.tenant);
      setRoutes(routesData);
      setMonthlyInsights(monthlyAiData);

      if (meData?.tenant?.is_new) {
        setShowWelcomeModal(true);
      }
    } catch (err: any) {
      console.error("Error fetching dashboard data:", err);
      if (err.message.includes('401')) {
        localStorage.removeItem('scmd_user_role');
        localStorage.removeItem('scmd_jwt');
        window.location.href = '/';
      }
    } finally {
      setLoading(false);
      setIsLoadingMonthlyAI(false);
    }
  };
      
  const markAsRead = async (id: string) => {
    try {
      await apiFetch(`/api/tenant/notifications/${id}/read`, { 
        method: 'POST'
      });
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteCheckpoint = async (id: string) => {
    try {
      await apiFetch(`/api/tenant/checkpoints/${id}`, {
        method: 'DELETE'
      });
      setMessage({ text: "Đã xóa điểm tuần tra!", type: 'success' });
      fetchData();
    } catch (err: any) {
      console.error(err);
      setMessage({ text: err.message || "Lỗi khi xóa điểm!", type: 'error' });
    } finally {
      setShowConfirmModal(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleDeleteStaff = async (id: string) => {
    try {
      await apiFetch(`/api/tenant/staff/${id}`, {
        method: 'DELETE'
      });
      setMessage({ text: "Đã xóa nhân viên khỏi hệ thống!", type: 'success' });
      fetchData();
    } catch (err: any) {
      console.error(err);
      setMessage({ text: err.message || "Lỗi khi xóa nhân viên!", type: 'error' });
    } finally {
      setShowConfirmModal(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleDeleteRoute = async (id: string) => {
    try {
      await apiFetch(`/api/tenant/routes/${id}`, {
        method: 'DELETE'
      });
      setMessage({ text: "Đã xóa lộ trình!", type: 'success' });
      fetchData();
    } catch (err: any) {
      console.error(err);
      setMessage({ text: err.message || "Lỗi khi xóa lộ trình!", type: 'error' });
    } finally {
      setShowConfirmModal(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleUpgrade = async (planName: string) => {
    setIsSubmitting(true);
    try {
      // Mock upgrade API call
      await new Promise(r => setTimeout(r, 1500));
      setMessage({ text: `Yêu cầu nâng cấp gói ${planName} đã được gửi. Chúng tôi sẽ liên hệ bạn sớm!`, type: 'success' });
      setShowUpgradeModal(false);
    } catch (err) {
      setMessage({ text: "Lỗi khi gửi yêu cầu nâng cấp!", type: 'error' });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleSubmitBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugReport.title || !bugReport.description) {
      setMessage({ text: "Vui lòng nhập đầy đủ tiêu đề và nội dung lỗi", type: 'error' });
      return;
    }

    setIsReportingBug(true);
    try {
      await apiFetch('/api/tenant/feedback', {
        method: 'POST',
        body: JSON.stringify({
          ...bugReport,
          type: 'BUG'
        })
      });
      setMessage({ text: "Báo cáo lỗi thành công. Chúng tôi sẽ xử lý sớm nhất!", type: 'success' });
      setShowBugModal(false);
      setBugReport({ title: '', description: '', severity: 'LOW' });
    } catch (error) {
      console.error("Error reporting bug:", error);
      setMessage({ text: "Có lỗi xảy ra khi gửi báo cáo", type: 'error' });
    } finally {
      setIsReportingBug(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleAddCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const url = editingCheckpoint ? `/api/tenant/checkpoints/${editingCheckpoint.id}` : '/api/tenant/checkpoints';
      const method = editingCheckpoint ? 'PUT' : 'POST';
      
      await apiFetch(url, {
        method,
        body: JSON.stringify({
          name: newCheckpoint.name,
          latitude: newCheckpoint.lat,
          longitude: newCheckpoint.lon,
          check_items: newCheckpoint.check_items
        })
      });
      
      await fetchData();
      setNewCheckpoint({ 
        name: '', 
        lat: 10.762622, 
        lon: 106.660172,
        check_items: []
      });
      setEditingCheckpoint(null);
      setMessage({ text: editingCheckpoint ? "Đã cập nhật điểm tuần tra!" : "Đã lưu điểm tuần tra. Hãy in mã QR!", type: 'success' });
    } catch (err: any) {
      console.error(err);
      setMessage({ text: err.message || "Lỗi lưu dữ liệu. Hãy kiểm tra lại!", type: 'error' });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const startEditingCheckpoint = (cp: Checkpoint) => {
    setEditingCheckpoint(cp);
    setNewCheckpoint({
      name: cp.name,
      lat: cp.latitude,
      lon: cp.longitude,
      check_items: cp.check_items || []
    });
    // Scroll to top of form or just let user know
    const formElement = document.getElementById('checkpoint-form');
    if (formElement) formElement.scrollIntoView({ behavior: 'smooth' });
  };

  const cancelEditing = () => {
    setEditingCheckpoint(null);
    setNewCheckpoint({ 
      name: '', 
      lat: 10.762622, 
      lon: 106.660172,
      check_items: []
    });
  };

  const handleExportWatcherReport = async () => {
    setMessage({ text: "Đang khởi tạo báo cáo Watcher AI...", type: 'success' });
    try {
      const content = `
        <div style="margin-bottom: 30px">
          <h3 style="color: #0D1324; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px">TỔNG QUAN HỆ THỐNG</h3>
          <p><strong>Chỉ số tin cậy trung bình:</strong> ${trustScore.averageScore}%</p>
          <p><strong>Trạng thái hệ thống:</strong> ${trustScore.status === 'EXCELLENT' ? 'TỐT' : 'CẢNH BÁO'}</p>
          <p><strong>Tổng số bất thường ghi nhận:</strong> ${anomalyStats?.totalCount || 0}</p>
        </div>

        <div style="margin-bottom: 30px">
          <h3 style="color: #0D1324; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px">PHÂN TÍCH BẤT THƯỜNG</h3>
          <table style="width: 100%; border-collapse: collapse; margin-top: 10px">
            <thead>
              <tr style="background: #f8fafc">
                <th style="border: 1px solid #e2e8f0; padding: 12px; text-align: left">Loại bất thường</th>
                <th style="border: 1px solid #e2e8f0; padding: 12px; text-align: center">Số lượng</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border: 1px solid #e2e8f0; padding: 12px">Cảnh báo đứng yên</td>
                <td style="border: 1px solid #e2e8f0; padding: 12px; text-align: center">${anomalyStats?.stationaryCount || 0}</td>
              </tr>
              <tr>
                <td style="border: 1px solid #e2e8f0; padding: 12px">Bỏ sót điểm tuần tra</td>
                <td style="border: 1px solid #e2e8f0; padding: 12px; text-align: center">${anomalyStats?.missedCount || 0}</td>
              </tr>
              <tr>
                <td style="border: 1px solid #e2e8f0; padding: 12px">Cảnh báo nghiêm trọng</td>
                <td style="border: 1px solid #e2e8f0; padding: 12px; text-align: center">${anomalyStats?.criticalCount || 0}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <h3 style="color: #0D1324; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px">DANH SÁCH CHI TIẾT CÁC VỤ VIỆC</h3>
          <table style="width: 100%; border-collapse: collapse; margin-top: 10px">
            <thead>
              <tr style="background: #f8fafc">
                <th style="border: 1px solid #e2e8f0; padding: 12px; text-align: left">Thời gian</th>
                <th style="border: 1px solid #e2e8f0; padding: 12px; text-align: left">Loại</th>
                <th style="border: 1px solid #e2e8f0; padding: 12px; text-align: left">Mô tả</th>
              </tr>
            </thead>
            <tbody>
              ${anomalies.map(a => `
                <tr>
                  <td style="border: 1px solid #e2e8f0; padding: 12px">${new Date(a.timestamp).toLocaleString('vi-VN')}</td>
                  <td style="border: 1px solid #e2e8f0; padding: 12px">${a.title}</td>
                  <td style="border: 1px solid #e2e8f0; padding: 12px">${a.description}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      const blob = await apiFetch<Blob>("/api/reports/generate-pdf", {
        method: 'POST',
        body: JSON.stringify({
          title: "BÁO CÁO GIÁM ĐỊNH TIN CẬY & CHỐNG GIAN LẬN",
          content
        }),
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Bao_cao_Watcher_AI_${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      
      setMessage({ text: "Đã xuất báo cáo Watcher AI thành công!", type: 'success' });
    } catch (err) {
      console.error(err);
      setMessage({ text: "Lỗi khi tạo báo cáo PDF từ máy chủ!", type: 'error' });
    } finally {
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handlePrintStaffProfile = (staff: Staff) => {
    const doc = new jsPDF();
    
    // Navy Style Header
    doc.setFillColor(2, 6, 23); // scmd-navy
    doc.rect(0, 0, 210, 40, 'F');
    
    doc.setFontSize(22);
    doc.setTextColor(0, 255, 242); // scmd-cyber
    doc.text("HỒ SƠ NHÂN SỰ CHUYÊN NGHIỆP", 105, 25, { align: "center" });
    
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    doc.text(`${tenantInfo?.name || 'SCMD Pro'} • HỆ THỐNG QUẢN TRỊ AN NINH TẬP TRUNG`, 105, 32, { align: "center" });
    
    let currentY = 55;
    doc.setTextColor(2, 6, 23);
    
    const addSection = (title: string, content: string | string[]) => {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(title.toUpperCase(), 20, currentY);
      currentY += 8;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      
      if (Array.isArray(content)) {
        content.forEach(item => {
          doc.text(`• ${item}`, 25, currentY);
          currentY += 6;
        });
      } else {
        const splitText = doc.splitTextToSize(content || 'N/A', 170);
        doc.text(splitText, 20, currentY);
        currentY += (splitText.length * 6);
      }
      currentY += 10;
    };

    if (printFields.includes('name')) addSection("Họ và tên", staff.name);
    if (printFields.includes('staffId')) addSection("Mã nhân viên", staff.staffId);
    if (printFields.includes('role')) addSection("Vai trò", staff.role);
    if (printFields.includes('qualifications')) addSection("Bằng cấp", staff.qualifications || []);
    if (printFields.includes('certificates')) addSection("Chứng chỉ", staff.certificates || []);
    if (printFields.includes('rewards')) addSection("Khen thưởng", staff.rewards || 'Không có');
    if (printFields.includes('disciplines')) addSection("Kỷ luật", staff.disciplines || 'Không có');

    // Signatures
    currentY = Math.max(currentY, 240);
    doc.setFontSize(10);
    doc.text("NHÂN VIÊN KÝ TÊN", 40, currentY, { align: "center" });
    doc.text("XÁC NHẬN CỦA QUẢN TRỊ VIÊN", 150, currentY, { align: "center" });
    doc.setFont("helvetica", "");
    doc.text("(Ký và ghi rõ họ tên)", 40, currentY + 5, { align: "center" });
    doc.text("(Ký tên và đóng dấu)", 150, currentY + 5, { align: "center" });

    doc.save(`Ho_so_${staff.staffId}_${staff.name}.pdf`);
    setShowPrintModal(null);
    setMessage({ text: "Đã tạo hồ sơ nhân sự thành công!", type: 'success' });
  };

  const addCheckItem = () => {
    const newItem: CheckItem = {
      id: Math.random().toString(36).substr(2, 9),
      task: '',
      required: true,
      type: 'toggle'
    };
    setNewCheckpoint(prev => ({
      ...prev,
      check_items: [...prev.check_items, newItem]
    }));
  };

  const removeCheckItem = (id: string) => {
    setNewCheckpoint(prev => ({
      ...prev,
      check_items: prev.check_items.filter(item => item.id !== id)
    }));
  };

  const updateCheckItem = (id: string, updates: Partial<CheckItem>) => {
    setNewCheckpoint(prev => ({
      ...prev,
      check_items: prev.check_items.map(item => 
        item.id === id ? { ...item, ...updates } : item
      )
    }));
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        ...newStaff,
        qualifications: typeof newStaff.qualifications === 'string' ? newStaff.qualifications.split(',').map(s => s.trim()).filter(s => s) : newStaff.qualifications,
        certificates: typeof newStaff.certificates === 'string' ? newStaff.certificates.split(',').map(s => s.trim()).filter(s => s) : newStaff.certificates
      };
      
      const url = editingStaff ? `/api/tenant/staff/${editingStaff.id}` : '/api/tenant/staff';
      const method = editingStaff ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        await fetchData();
        setNewStaff({ 
          name: '', 
          staffId: '', 
          role: 'Guard',
          username: '',
          password: '',
          qualifications: '',
          certificates: '',
          rewards: '',
          disciplines: '',
          credentials: {
            idNumber: '',
            licenseNumber: '',
            expiryDate: ''
          }
        });
        setEditingStaff(null);
        setShowAddStaffModal(false);
        setMessage({ 
          text: editingStaff ? "Đã cập nhật hồ sơ nhân sự thành công!" : "Đã kích hoạt hồ sơ nhân sự v2.0 thành công!", 
          type: 'success' 
        });
      } else {
        setMessage({ text: "Mã nhân viên hoặc tên đăng nhập đã tồn tại!", type: 'error' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ text: "Lỗi kết nối hệ thống!", type: 'error' });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleAnomalyFeedback = async (alertId: string, verdict: 'TRUE_POSITIVE' | 'FALSE_POSITIVE' | 'INCONCLUSIVE', notes?: string) => {
    try {
      const res = await fetch(`/api/ai/anomaly/${alertId}/feedback`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ verdict, notes })
      });
      if (res.ok) {
        setMessage({ text: 'Cảm ơn bạn đã phản hồi! Thuật toán đã được cập nhật.', type: 'success' });
        setAnomalies((prev: any[]) => prev.filter((a: any) => a.id !== alertId));
      }
    } catch(err) {
      console.error(err);
      setMessage({ text: 'Có lỗi xảy ra khi gửi phản hồi', type: 'error' });
    }
  };

  const startEditingStaff = (s: Staff) => {
    setEditingStaff(s);
    setNewStaff({
      name: s.name,
      staffId: s.staffId,
      role: s.role,
      username: s.username || '',
      password: s.password || '',
      qualifications: Array.isArray(s.qualifications) ? s.qualifications.join(', ') : (s.qualifications || ''),
      certificates: Array.isArray(s.certificates) ? s.certificates.join(', ') : (s.certificates || ''),
      rewards: s.rewards || '',
      disciplines: s.disciplines || '',
      credentials: {
        idNumber: (s as any).credentials?.idNumber || '',
        licenseNumber: (s as any).credentials?.licenseNumber || '',
        expiryDate: (s as any).credentials?.expiryDate || ''
      }
    });
    // Scroll to form
    const formElement = document.getElementById('staff-form-header');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const cancelEditingStaff = () => {
    setEditingStaff(null);
    setNewStaff({ 
      name: '', 
      staffId: '', 
      role: 'Guard',
      username: '',
      password: '',
      qualifications: '',
      certificates: '',
      rewards: '',
      disciplines: '',
      credentials: {
        idNumber: '',
        licenseNumber: '',
        expiryDate: ''
      }
    });
  };

  return (
    <>
      {/* SOS Modal Overlay */}
      <AnimatePresence>
        {activeSOS && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-red-950/90 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.8, opacity: 0, y: 50 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.8, opacity: 0, y: 50 }}
              className="relative w-full max-w-lg bg-white rounded-[40px] overflow-hidden shadow-[0_0_100px_rgba(239,68,68,0.5)] border-8 border-red-500"
            >
              <div className="bg-red-500 p-8 text-white text-center animate-pulse">
                <AlertTriangle size={80} className="mx-auto mb-4" />
                <h2 className="text-4xl font-black uppercase tracking-tighter">TÍN HIỆU SOS</h2>
                <p className="text-red-100 font-bold mt-2">PHẢN ỨNG KHẨN CẤP NGAY LẬP TỨC</p>
              </div>
              
              <div className="p-8 space-y-6">
                <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="w-12 h-12 bg-slate-200 rounded-xl flex items-center justify-center text-slate-600">
                    <User size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nhân viên yêu cầu</p>
                    <p className="text-xl font-black text-slate-900">{activeSOS.staffId}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="w-12 h-12 bg-slate-200 rounded-xl flex items-center justify-center text-slate-600">
                    <MapPin size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Vị trí hiện tại</p>
                    <p className="text-xl font-black text-slate-900">
                      {activeSOS.location.lat.toFixed(6)}, {activeSOS.location.lon.toFixed(6)}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-red-50 rounded-2xl border border-red-100">
                  <p className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-1">Thông điệp</p>
                  <p className="text-lg font-bold text-red-700 ">"{activeSOS.message}"</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setActiveSOS(null)}
                    className="py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black rounded-2xl transition-all"
                  >
                    ĐÓNG
                  </button>
                  <button
                    onClick={() => {
                      window.open(`https://www.google.com/maps?q=${activeSOS.location.lat},${activeSOS.location.lon}`, '_blank');
                    }}
                    className="py-4 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl shadow-lg shadow-red-600/30 transition-all flex items-center justify-center gap-2"
                  >
                    <MapPin size={20} /> XEM BẢN ĐỒ
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex h-screen bg-scmd-navy text-slate-100 overflow-hidden">
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }
            #qr-print-area, #qr-print-area * {
              visibility: visible;
            }
            #qr-print-area {
              position: fixed;
              left: 0;
              top: 0;
              width: 100%;
              height: 100%;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              background: white !important;
              z-index: 9999;
            }
            #qr-print-area h3, #qr-print-area p {
              color: black !important;
            }
            .no-print {
              display: none !important;
            }
          }
        `}
      </style>
      {/* QR Modal */}
      <AnimatePresence>
        {showQRModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowQRModal(null)}
              className="absolute inset-0 bg-scmd-navy/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-scmd-slate rounded-[40px] p-10 shadow-2xl text-center border border-slate-800"
            >
              <div id="qr-print-area" className="flex flex-col items-center">
                <div className="mb-8 text-center">
                  <h3 className="text-2xl font-black text-white mb-2">Mã QR {translations.entities.patrol}</h3>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">{showQRModal.name}</p>
                </div>
                
                <div className="bg-white p-8 rounded-[32px] border-2 border-dashed border-slate-200 mb-8 flex items-center justify-center shadow-inner">
                  <QRCodeSVG 
                    value={showQRModal.qr_hash || showQRModal.id} 
                    size={200}
                    level="H"
                    includeMargin={true}
                  />
                </div>

                <div className="text-center mb-8 hidden print:block">
                  <p className="text-slate-900 font-black text-xl uppercase tracking-tighter">SCMD PRO • THINK ZERO</p>
                  <p className="text-slate-500 text-[10px] font-bold mt-1">Hệ thống quản lý tuần tra thông minh</p>
                </div>
              </div>

              <div className="space-y-3 no-print">
                <SCMDButton 
                  onClick={() => window.print()}
                  className="w-full h-14"
                >
                  <Printer size={18} /> In mã QR ngay
                </SCMDButton>
                <button 
                  onClick={() => setShowQRModal(null)}
                  className="w-full py-4 text-slate-400 font-bold rounded-2xl hover:bg-white/5 transition-all"
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upgrade Modal */}
      <AnimatePresence>
        {showUpgradeModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowUpgradeModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-[48px] p-10 shadow-[0_0_50px_rgba(66,133,244,0.1)]"
            >
              <div className="text-center mb-10">
                <div className="w-20 h-20 bg-scmd-cyber/10 rounded-[32px] flex items-center justify-center mx-auto mb-6 border border-scmd-cyber/30 relative group overflow-hidden">
                  <div className="absolute inset-0 bg-scmd-cyber opacity-10 blur-xl group-hover:opacity-30 transition-opacity" />
                  <Zap className="text-scmd-cyber w-10 h-10 relative z-10 animate-pulse" />
                </div>
                <h3 className="text-3xl font-black text-white mb-2 tracking-tighter  uppercase">Nâng cấp mạnh mẽ</h3>
                <p className="text-slate-400 font-medium">Mở khóa SCMD Enterprise PRO với đầy đủ sức mạnh AI.</p>
              </div>

              <div className="space-y-6 mb-10">
                <div 
                  className="p-8 bg-slate-950/50 rounded-[32px] border-2 border-scmd-cyber group hover:bg-scmd-cyber/5 transition-all cursor-pointer relative overflow-hidden" 
                  onClick={() => handleUpgrade('PRO')}
                >
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 bg-scmd-cyber text-slate-950 rounded-2xl flex items-center justify-center shadow-[0_0_15px_rgba(66,133,244,0.4)]">
                        <ShieldCheck size={28} />
                      </div>
                      <div>
                        <p className="font-black text-white text-lg tracking-tight uppercase ">Enterprise PRO</p>
                        <p className="text-xs text-scmd-cyber font-black uppercase tracking-widest mt-1">Gói cước tối ưu nhất</p>
                      </div>
                    </div>
                    <div className="text-right">
                       <p className="text-2xl font-black text-white">4.9M</p>
                       <p className="text-[10px] text-slate-500 font-bold uppercase">/năm</p>
                    </div>
                  </div>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-scmd-cyber/5 blur-3xl -z-10" />
                </div>
                
                <div className="flex items-center gap-2 px-4">
                   <div className="w-1 h-1 rounded-full bg-scmd-cyber" />
                   <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Bao gồm 14 ngày dùng thử miễn phí</p>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                 <SCMDButton 
                   onClick={() => handleUpgrade('PRO')}
                   className="w-full h-16 bg-scmd-cyber text-slate-950 font-black rounded-[24px] shadow-2xl shadow-scmd-cyber/30 hover:scale-[1.02] active:scale-95"
                 >
                   XÁC NHẬN NÂNG CẤP
                 </SCMDButton>
                 <button 
                  onClick={() => setShowUpgradeModal(false)}
                  className="w-full py-2 text-slate-600 font-black text-[10px] tracking-widest uppercase hover:text-slate-400 transition-all"
                 >
                  Để sau
                 </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {showConfirmModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowConfirmModal(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-scmd-xl p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-scmd-error/10 rounded-scmd-md flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="text-scmd-error" size={32} />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2 uppercase  tracking-tighter">Xác nhận xóa?</h3>
              <p className="text-slate-500 text-sm mb-6 font-medium">
                Bạn có chắc chắn muốn xóa <strong className="text-slate-900 underline decoration-scmd-error/30">{showConfirmModal.name}</strong>? Hành động này không thể hoàn tác.
              </p>
              
              <div className="mb-8">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Nhập "DELETE" để xác nhận</p>
                <input 
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full h-12 bg-slate-50 border-2 border-slate-100 rounded-scmd-md px-4 text-center font-black tracking-[0.2em] text-scmd-error focus:border-scmd-error outline-none transition-all"
                />
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    setShowConfirmModal(null);
                    setConfirmText('');
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-scmd-md transition-all text-xs uppercase tracking-widest"
                >
                  Hủy
                </button>
                <button 
                  disabled={confirmText !== 'DELETE'}
                  onClick={() => {
                    if (showConfirmModal.type === 'checkpoint') handleDeleteCheckpoint(showConfirmModal.id);
                    else if (showConfirmModal.type === 'staff') handleDeleteStaff(showConfirmModal.id);
                    else if (showConfirmModal.type === 'route') handleDeleteRoute(showConfirmModal.id);
                    setConfirmText('');
                  }}
                  className={cn(
                    "flex-1 py-3 font-bold rounded-scmd-md transition-all shadow-lg text-xs uppercase tracking-widest",
                    confirmText === 'DELETE' 
                      ? "bg-scmd-error hover:bg-red-600 text-white shadow-scmd-error/20" 
                      : "bg-slate-200 text-slate-400 shadow-none cursor-not-allowed"
                  )}
                >
                  Xác nhận
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Welcome Modal */}
      <AnimatePresence>
        {showWelcomeModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowWelcomeModal(false)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[32px] p-10 shadow-2xl overflow-hidden"
            >
              {/* Decorative Background */}
              <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-50 rounded-full -mr-20 -mt-20" />
              
              <div className="relative z-10 text-center">
                <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl shadow-emerald-500/20">
                  <Sparkles className="text-white w-10 h-10" />
                </div>
                
                <h2 className="text-3xl font-bold text-slate-900 mb-4 tracking-tight">
                  Chào mừng {tenantInfo?.name} <br />
                  đến với SCMD PRO!
                </h2>
                
                <p className="text-slate-500 mb-10 leading-relaxed font-medium">
                  Hệ thống an ninh chuyên nghiệp SCMD PRO v2.4 đã sẵn sàng. Hãy bắt đầu bằng việc tạo Điểm tuần tra đầu tiên hoặc khám phá các tính năng quản lý nhân sự cao cấp.
                </p>
                
                <div className="flex flex-col gap-3">
                  <button 
                    onClick={() => {
                      setActiveTab('sites');
                      setShowWelcomeModal(false);
                    }}
                    className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl transition-all shadow-xl shadow-slate-900/20 flex items-center justify-center gap-2"
                  >
                    Tạo điểm tuần tra ngay
                    <ChevronRight size={18} />
                  </button>
                  <button 
                    onClick={() => setShowWelcomeModal(false)}
                    className="w-full py-4 bg-white hover:bg-slate-50 text-slate-500 font-bold rounded-2xl transition-all"
                  >
                    Tôi muốn tham quan trước
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Map Point Quick View Modal */}
      <AnimatePresence>
        {selectedMapPoint && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMapPoint(null)}
              className="absolute inset-0 bg-scmd-navy/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-scmd-slate rounded-[40px] p-8 shadow-2xl border border-slate-700"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center",
                    selectedMapPoint.status === 'SOS' ? "bg-scmd-alert text-white" : "bg-scmd-cyber/20 text-scmd-cyber"
                  )}>
                    {selectedMapPoint.status === 'SOS' ? <AlertCircle size={24} /> : <MapPin size={24} />}
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white">{selectedMapPoint.name}</h3>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Tọa độ thực tế: {selectedMapPoint.lat}, {selectedMapPoint.lon}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedMapPoint(null)} className="text-slate-500 hover:text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6">
                {selectedMapPoint.type === 'ALERT' && selectedMapPoint.description && (
                  <div className="p-4 bg-scmd-alert/10 rounded-2xl border border-scmd-alert/20">
                    <p className="text-[10px] font-black text-scmd-alert uppercase tracking-widest mb-2">Chi tiết sự cố</p>
                    <p className="text-sm text-slate-200 leading-relaxed">{selectedMapPoint.description}</p>
                  </div>
                )}
                <div className="p-4 bg-scmd-navy/50 rounded-2xl border border-slate-800">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Lượt tuần tra gần nhất</p>
                  {selectedMapPoint.lastPatrol ? (
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center">
                        <User size={18} className="text-slate-400" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-200">{selectedMapPoint.lastPatrol.staff}</p>
                        <p className="text-xs text-slate-500">{new Date(selectedMapPoint.lastPatrol.time).toLocaleString('vi-VN')}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 ">Chưa có dữ liệu tuần tra</p>
                  )}
                </div>

                <div className="p-4 bg-scmd-navy/50 rounded-2xl border border-slate-800">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Ảnh chụp hiện trường</p>
                  <div className="aspect-video bg-slate-900 rounded-xl flex items-center justify-center border border-slate-800 overflow-hidden">
                    <img 
                      src={`https://picsum.photos/seed/${selectedMapPoint.id}/400/225`} 
                      className="w-full h-full object-cover opacity-50 group-hover:opacity-100 transition-opacity" 
                      referrerPolicy="no-referrer"
                    />
                    <Camera size={24} className="absolute text-slate-700 opacity-20" />
                  </div>
                </div>

                <SCMDButton 
                  onClick={() => setSelectedMapPoint(null)}
                  className="w-full h-14"
                >
                  Đóng Quick View
                </SCMDButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Log Detail Modal */}
      <AnimatePresence>
        {selectedLog && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedLog(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[32px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">Chi tiết tuần tra</h3>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mt-1">Mã log: #{selectedLog.id}</p>
                </div>
                <button 
                  onClick={() => setSelectedLog(null)}
                  className="p-2 hover:bg-slate-200 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-6">
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest">Thời gian thực hiện</p>
                    <p className="text-sm font-bold text-slate-900">
                      {new Date(selectedLog.startTime).toLocaleTimeString('vi-VN')} - {new Date(selectedLog.endTime).toLocaleTimeString('vi-VN')}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <Clock size={12} className="text-slate-400" />
                      <p className="text-xs text-slate-500 font-medium">{Math.round(selectedLog.durationSeconds)} giây</p>
                    </div>
                  </div>
                  <div className={cn(
                    "p-5 rounded-2xl border",
                    selectedLog.isSuspicious ? "bg-red-50 border-red-100" : "bg-emerald-50 border-emerald-100"
                  )}>
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest">Trạng thái trung thực</p>
                    <div className="flex items-center gap-2">
                      {selectedLog.isSuspicious ? <AlertCircle size={16} className="text-red-500" /> : <CheckCircle2 size={16} className="text-emerald-500" />}
                      <p className={cn("text-sm font-bold", selectedLog.isSuspicious ? "text-red-700" : "text-emerald-700")}>
                        {selectedLog.isSuspicious ? "Nghi ngờ gian lận" : "Hợp lệ"}
                      </p>
                    </div>
                    {selectedLog.suspicionReason && (
                      <p className="text-[10px] text-red-500 mt-2 font-bold bg-white/50 px-2 py-1 rounded-md border border-red-100 ">
                        Lý do: {selectedLog.suspicionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Dữ liệu Checklist chi tiết</h4>
                  <div className="space-y-3">
                    {selectedLog.checkItemsData.map((item: any, idx: number) => (
                      <div key={idx} className="p-5 bg-white border border-slate-100 rounded-2xl flex items-center justify-between shadow-sm hover:border-emerald-200 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center",
                            item.value ? "bg-emerald-50 text-emerald-600" : "bg-slate-50 text-slate-400"
                          )}>
                            {item.type === 'photo' ? <Camera size={20} /> : <Check size={20} />}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">{item.task}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-tighter">{item.type}</span>
                              {item.is_gallery_upload && (
                                <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-1 rounded">GALLERY</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          {item.type === 'toggle' && (
                            <div className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                              item.value ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                            )}>
                              {item.value ? 'Đã hoàn thành' : 'Chưa hoàn thành'}
                            </div>
                          )}
                          {item.type === 'photo' && item.value && (
                            <div className="relative group">
                              <img 
                                src={item.value} 
                                className="w-16 h-16 rounded-xl object-cover border-2 border-slate-100 group-hover:border-emerald-500 transition-all cursor-zoom-in" 
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          )}
                          {item.type === 'text' && (
                            <p className="text-sm text-slate-600 ">"{item.value || 'Không có ghi chú'}"</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
                <button 
                  onClick={() => setSelectedLog(null)}
                  className="px-8 py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20"
                >
                  Đóng báo cáo
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "bg-scmd-navy text-white flex flex-col shrink-0 border-r border-slate-800/50 transition-all duration-500 relative z-30",
        isSidebarCollapsed ? "w-20" : "w-72"
      )}>
        <div className="p-8 flex items-center justify-between overflow-hidden">
          {!isSidebarCollapsed && (
            <div className="flex items-center gap-4 animate-in fade-in duration-500">
              <div className="w-12 h-12 bg-scmd-primary rounded-scmd-sm flex items-center justify-center shadow-2xl shadow-scmd-primary/40 rotate-3">
                <Shield className="text-white" size={24} />
              </div>
              <div>
                <h1 className="font-black text-xl tracking-tight leading-none uppercase ">SCMD <span className="text-scmd-primary">PRO</span></h1>
                <p className="text-[9px] text-slate-500 uppercase font-black tracking-[0.2em] mt-1">Enterprise v2.4</p>
              </div>
            </div>
          )}
          {isSidebarCollapsed && (
            <div className="w-10 h-10 bg-scmd-primary rounded-scmd-sm flex items-center justify-center mx-auto shadow-lg shadow-scmd-primary/20">
              <Shield className="text-white" size={20} />
            </div>
          )}
          
          <button 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className={cn(
              "absolute -right-3 top-12 w-6 h-6 bg-scmd-primary text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-all z-40 border-2 border-scmd-navy",
              isSidebarCollapsed && "rotate-180"
            )}
          >
            <ChevronRight size={14} strokeWidth={3} />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto no-scrollbar">
          <NavItem 
            active={activeTab === 'overview'} 
            onClick={() => setActiveTab('overview')}
            icon={<LayoutDashboard size={20} />}
            label={isSidebarCollapsed ? "" : "Tổng quan"}
          />
          <NavItem 
            active={activeTab === 'audit'} 
            onClick={() => setActiveTab('audit')}
            icon={<ShieldAlert size={20} />}
            label={isSidebarCollapsed ? "" : "Kiểm tra đột xuất"}
            badge="NEW"
          />
          <NavItem 
            active={activeTab === 'sites'} 
            onClick={() => setActiveTab('sites')}
            icon={<MapPin size={20} />}
            label={isSidebarCollapsed ? "" : "Site & Mục tiêu"}
          />
          <NavItem 
            active={activeTab === 'vendors'} 
            onClick={() => setActiveTab('vendors')}
            icon={<ShieldCheck size={20} />}
            label={isSidebarCollapsed ? "" : "Nhà thầu & SLA"}
            badge={!isPro ? "PRO" : undefined}
          />
          <NavItem 
            active={activeTab === 'violations'} 
            onClick={() => setActiveTab('violations')}
            icon={<AlertTriangle size={20} />}
            label={isSidebarCollapsed ? "" : "Phân tích Vi phạm"}
            badge={!isPro ? "PRO" : (nocFeed.filter(f => f.status === 'CRITICAL').length > 0 ? nocFeed.filter(f => f.status === 'CRITICAL').length.toString() : undefined)}
          />
          <NavItem 
            active={activeTab === 'incidents'} 
            onClick={() => setActiveTab('incidents')}
            icon={<ShieldAlert size={20} />}
            label={isSidebarCollapsed ? "" : "Xử lý Sự cố"}
            badge="LIVE"
          />
          <NavItem 
            active={activeTab === 'reports'} 
            onClick={() => setActiveTab('reports')}
            icon={<BarChart3 size={20} />}
            label={isSidebarCollapsed ? "" : "Báo cáo & Export"}
            badge={!isPro ? "PRO" : undefined}
          />

          {!isSidebarCollapsed && (
            <div className="pt-6 pb-2 px-4 animate-in fade-in duration-500">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Hệ thống</p>
            </div>
          )}

          <NavItem 
            active={activeTab === 'staff'} 
            onClick={() => setActiveTab('staff')}
            icon={<Users size={20} />}
            label={isSidebarCollapsed ? "" : "Nhân sự"}
          />
          <NavItem 
            active={activeTab === 'tasks'} 
            onClick={() => setActiveTab('tasks')}
            icon={<ClipboardList size={20} />}
            label={isSidebarCollapsed ? "" : "Giao việc"}
          />
          <NavItem 
            active={activeTab === 'subscription'} 
            onClick={() => setActiveTab('subscription')}
            icon={<CreditCard size={20} />}
            label={isSidebarCollapsed ? "" : "Gói cước & Billing"}
          />
          <NavItem 
            active={activeTab === 'help'} 
            onClick={() => setActiveTab('help')}
            icon={<HelpCircle size={20} />}
            label={isSidebarCollapsed ? "" : "Help Center"}
          />
        </nav>

        <div className="p-6 mt-auto">
          {!isSidebarCollapsed && (
            <div className="bg-scmd-slate/50 rounded-scmd p-4 border border-slate-800/50 mb-4 animate-in fade-in duration-500">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-full bg-scmd-cyber/20 flex items-center justify-center">
                  <Zap size={14} className="text-scmd-cyber" />
                </div>
                <p className="text-xs font-bold text-slate-300">Gói {tenantInfo?.plan}</p>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-scmd-cyber h-full transition-all duration-1000" 
                  style={{ width: `${(staff.length / (tenantInfo?.max_employees || 3)) * 100}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-2 font-medium">
                {staff.length}/{tenantInfo?.max_employees} nhân viên đã dùng
              </p>
            </div>
          )}
          
          <button className={cn(
            "w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-red-400 hover:bg-red-500/5 rounded-xl font-bold text-sm transition-all group",
            isSidebarCollapsed && "justify-center px-0"
          )}>
            <LogOut size={18} className="group-hover:-translate-x-1 transition-transform" />
            {!isSidebarCollapsed && "Đăng xuất"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 relative bg-slate-950/30">
        {/* Background Mesh Gradients for V2.0 PRO feel */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
          <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-scmd-cyber/10 rounded-full blur-[120px] animate-pulse" />
          <div className="absolute top-[20%] -right-[5%] w-[40%] h-[40%] bg-emerald-500/5 rounded-full blur-[100px]" />
          <div className="absolute bottom-0 left-[20%] w-[30%] h-[30%] bg-scmd-cyber/5 rounded-full blur-[80px]" />
        </div>



        {notifications.length > 0 && (
          <div className="max-w-6xl mx-auto mb-6 space-y-2">
            {notifications.map(n => (
              <div key={n.id} className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center justify-between animate-in slide-in-from-top-4">
                <div className="flex items-center gap-3 text-amber-800">
                  <AlertCircle size={20} />
                  <p className="text-sm font-medium">{n.message}</p>
                </div>
                <button 
                  onClick={() => markAsRead(n.id)}
                  className="text-xs font-bold text-amber-600 hover:text-amber-700"
                >
                  Đã hiểu
                </button>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="animate-spin text-emerald-500" size={48} />
          </div>
        ) : (
          <div className="max-w-6xl mx-auto">
            {activeTab === 'overview' && (
              <motion.div 
                key="overview"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="flex justify-between items-end">
                  <div>
                    <h2 className="text-4xl font-black text-white tracking-tight">Tổng quan Hệ thống</h2>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px] mt-2">Dữ liệu chiến lược cho người quản lý</p>
                  </div>
                  <div className="flex gap-3">
                    <SCMDButton 
                      onClick={() => setActiveTab('incidents')}
                      className="bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20 h-10 px-4"
                    >
                      <ShieldAlert size={14} className="mr-2" /> Xử lý sự cố
                    </SCMDButton>
                    <SCMDButton 
                      onClick={() => setActiveTab('audit')}
                      className="bg-scmd-cyber text-slate-950 font-black h-10 px-4"
                    >
                      <ShieldAlert size={14} className="mr-2" /> Kiểm tra đột xuất
                    </SCMDButton>
                    <SCMDButton 
                      onClick={() => setShowBugModal(true)}
                      className="bg-scmd-alert/10 text-scmd-alert border-scmd-alert/20 hover:bg-scmd-alert/20 h-10 px-4"
                    >
                      <AlertTriangle size={14} className="mr-2" /> Báo lỗi
                    </SCMDButton>
                    <SCMDButton className="bg-slate-900 border-slate-800 text-slate-400 h-10 px-4">
                      <Clock size={14} className="mr-2" /> Hoạt động mới nhất
                    </SCMDButton>
                  </div>
                </div>

                {/* Daily Brief Layer - Strategic Insight */}
                <SCMDCard className="bg-gradient-to-br from-scmd-navy to-slate-900 border-scmd-cyber/20 p-6 relative overflow-hidden group">
                  {!isPro && (
                    <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm z-20 flex flex-col items-center justify-center">
                      <div className="bg-scmd-navy p-4 rounded-3xl shadow-2xl border border-white/10 mb-4 animate-bounce">
                        <Lock className="text-scmd-cyber" size={24} />
                      </div>
                      <SCMDButton 
                        onClick={() => setShowUpgradeModal(true)}
                        className="h-10 px-6 bg-scmd-cyber text-slate-950 font-black text-[10px] uppercase tracking-widest shadow-xl shadow-scmd-cyber/20"
                      >
                        Nâng cấp PRO để xem AI Insight
                      </SCMDButton>
                    </div>
                  )}
                  <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-all pointer-events-none">
                    <Sparkles size={80} className="text-scmd-cyber" />
                  </div>
                  
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-scmd-cyber/20 rounded-xl flex items-center justify-center">
                      <BrainCircuit size={20} className="text-scmd-cyber" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-white">Daily Brief • <span className="text-scmd-cyber">SCMD Insight</span></h3>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Phân tích nhanh đầu ca trực hôm nay</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-emerald-400 mb-1">
                         <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/50" />
                         <span className="text-[10px] font-black uppercase tracking-widest">Trạng thái Site</span>
                      </div>
                      <p className="text-sm font-bold text-slate-200 leading-relaxed">
                        Site <span className="text-emerald-400">Hồ Chí Minh</span> đang hoạt động tốt nhất với SLA 98%.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-scmd-alert mb-1">
                         <div className="w-1.5 h-1.5 rounded-full bg-scmd-alert animate-pulse" />
                         <span className="text-[10px] font-black uppercase tracking-widest">Cảnh báo SLA</span>
                      </div>
                      <p className="text-sm font-bold text-slate-200 leading-relaxed">
                        Vendor <span className="text-scmd-alert">Security Pro</span> có xu hướng bỏ điểm vào ca đêm.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sky-400 mb-1">
                         <div className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                         <span className="text-[10px] font-black uppercase tracking-widest">Hành động gợi ý</span>
                      </div>
                      <p className="text-sm font-bold text-slate-200 leading-relaxed">
                        Cần kiểm tra đột xuất tại <span className="text-sky-400">Cổng số 3</span> do tần suất vi phạm tăng.
                      </p>
                    </div>
                  </div>
                </SCMDCard>

                <div className="grid grid-cols-12 gap-8 h-[500px]">
                  {/* Tactical Map - Centerpiece */}
                  <div className="col-span-8 h-full">
                    <TacticalMap 
                      points={mapData} 
                      onPointClick={(point) => setSelectedMapPoint(point)} 
                    />
                  </div>

                  {/* Activity Feed */}
                  <div className="col-span-4 h-full">
                    <CommandFeed items={sortedNocFeed} />
                  </div>
                </div>

                {/* Bottom Row */}
                <div className="grid grid-cols-12 gap-8">
                  <div className="col-span-8">
                    <div className="grid grid-cols-3 gap-6">
                      <StatCard 
                        label="Tỉ lệ hoàn thành" 
                        value={`${stats.completionRate}%`} 
                        icon={<CheckCircle2 className="text-scmd-safety" />} 
                        trend="+5.2%"
                      />
                      <StatCard 
                        label="Lượt tuần tra" 
                        value={stats.completedCheckpoints.toString()} 
                        icon={<Shield className="text-scmd-cyber" />} 
                        subtext={`Trên tổng số ${stats.totalCheckpoints} điểm`}
                      />
                      <StatCard 
                        label="Sự cố SOS" 
                        value={nocFeed.filter(i => i.type === 'SOS').length.toString()} 
                        icon={<AlertCircle className="text-scmd-alert" />} 
                        trend={nocFeed.filter(i => i.type === 'SOS').length > 0 ? "+1" : "0"}
                        trendInverse
                      />
                      
                      {/* AI Monthly Logic Brief */}
                      <SCMDCard 
                        onClick={() => { isPro ? setActiveTab('reports') : setShowUpgradeModal(true); }}
                        className="col-span-3 bg-slate-900 border-slate-800 p-6 rounded-[32px] overflow-hidden relative group cursor-pointer"
                      >
                        {!isPro && (
                          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] z-20 flex items-center justify-center group-hover:backdrop-blur-0 transition-all">
                            <div className="bg-scmd-navy p-3 rounded-2xl shadow-2xl border border-white/10 group-hover:scale-110 transition-transform">
                              <Lock className="text-scmd-cyber" size={20} />
                            </div>
                          </div>
                        )}
                        <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
                          <BrainCircuit size={80} className="text-blue-500" />
                        </div>
                        <div className="flex items-center gap-3 mb-4">
                          <div className={cn("bg-blue-500 p-1.5 rounded-lg", isLoadingMonthlyAI && "animate-pulse")}>
                            <BrainCircuit size={16} className="text-white" />
                          </div>
                          <span className="text-[10px] font-black uppercase tracking-widest text-blue-400">
                            {isLoadingMonthlyAI ? 'The Strategist is calculating...' : 'Chief Strategist AI Insight'}
                          </span>
                        </div>
                        
                        {monthlyInsights ? (
                          <div className="space-y-4">
                            <p className="text-sm font-bold text-slate-200 line-clamp-2">"{monthlyInsights.summary}"</p>
                            <div className="flex gap-6">
                               <div>
                                 <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Rủi ro gian lận</p>
                                 <p className={cn("text-xl font-black", monthlyInsights.fraudRiskScore > 20 ? "text-red-500" : "text-emerald-500")}>
                                   {monthlyInsights.fraudRiskScore}%
                                 </p>
                               </div>
                               <div>
                                 <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Hiệu quả SLV</p>
                                 <p className="text-xl font-black text-white">{monthlyInsights.efficiencyScore}%</p>
                               </div>
                               <div className="ml-auto flex items-end">
                                  <span className="text-[10px] font-black text-blue-500 flex items-center gap-1 group-hover:underline">
                                    Chi tiết <ArrowRight size={10} />
                                  </span>
                               </div>
                            </div>
                          </div>
                        ) : (
                          <div className="py-4 text-center">
                            <p className="text-xs text-slate-500 font-bold">Chưa có dữ liệu chiến lược tháng này</p>
                          </div>
                        )}
                      </SCMDCard>

                      <SCMDCard 
                        onClick={() => setActiveTab('staff')}
                        className="bg-slate-950 p-6 rounded-[32px] border border-slate-800 shadow-2xl hover:border-sky-500/50 transition-all cursor-pointer group relative overflow-hidden"
                      >
                        <div className="relative z-10">
                          <div className="w-12 h-12 rounded-2xl bg-sky-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                            <Users className="text-sky-400" size={24} />
                          </div>
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Quản lý nhân sự</p>
                          <p className="text-2xl font-black text-white">{staff.length} Nhân viên</p>
                          <div className="mt-4 flex items-center gap-2 text-sky-400 text-[10px] font-black uppercase tracking-widest">
                            Quản lý ngay <ChevronRight size={12} />
                          </div>
                        </div>
                        <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-sky-500/5 rounded-full blur-2xl group-hover:bg-sky-500/10 transition-all" />
                      </SCMDCard>
                    </div>
                  </div>
                  <div className="col-span-4">
                    <PriorityWidget 
                      tasks={priorities} 
                      onExport={() => setMessage({ text: "Đang xuất báo cáo ca trực...", type: 'success' })} 
                    />
                  </div>
                </div>

                {/* Staff Preview Section */}
                <div className="bg-slate-900/50 rounded-[40px] border border-slate-800 p-8 shadow-2xl">
                  <div className="flex justify-between items-center mb-8">
                    <div>
                      <h3 className="text-xl font-black text-white tracking-tight">Nhân sự trực tuyến</h3>
                      <p className="text-sky-400/60 text-[10px] font-black uppercase tracking-widest mt-1">Trạng thái quân số thời gian thực</p>
                    </div>
                    <SCMDButton 
                      onClick={() => setActiveTab('staff')}
                      className="bg-slate-800 text-sky-400 border-slate-700 hover:bg-sky-500/10 h-10 px-4"
                    >
                      Xem tất cả <ChevronRight size={14} className="ml-1" />
                    </SCMDButton>
                  </div>
                  <div className="grid grid-cols-4 gap-6">
                    {staff.slice(0, 4).map((s) => (
                      <div key={s.id} className="bg-slate-950 p-6 rounded-3xl border border-slate-800 hover:border-sky-500/30 transition-all group">
                        <div className="flex items-center gap-4 mb-4">
                          <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center text-slate-500 group-hover:text-sky-400 transition-colors">
                            <User size={24} />
                          </div>
                          <div>
                            <p className="font-black text-white text-sm">{s.name}</p>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{s.staffId}</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] font-black uppercase tracking-widest bg-sky-500/10 text-sky-400 px-2 py-1 rounded-md">
                            {s.role}
                          </span>
                          <div className="flex gap-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/50" />
                            <span className="text-[9px] font-bold text-emerald-500 uppercase">Online</span>
                          </div>
                        </div>
                      </div>
                    ))}
                    {staff.length === 0 && (
                      <div className="col-span-4 py-12 text-center border-2 border-dashed border-slate-800 rounded-3xl">
                        <p className="text-slate-500 font-bold">Chưa có dữ liệu nhân sự</p>
                        <button 
                          onClick={() => setActiveTab('staff')}
                          className="mt-4 text-sky-400 text-xs font-black uppercase tracking-widest hover:underline"
                        >
                          Thiết lập ngay
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'incidents' && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="flex justify-between items-center mb-8">
                   <div>
                     <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Quản lý vòng đời Sự cố</h2>
                     <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Hệ thống điều phối & đo lường SLA MTTR</p>
                   </div>
                </div>
                <IncidentLifecycleManager />
              </motion.div>
            )}

            {activeTab === 'audit' && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <SurpriseAudit />
              </motion.div>
            )}

            {activeTab === 'tasks' && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <TaskManager />
              </motion.div>
            )}

            {activeTab === 'reports' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <header>
                  <h2 className="text-4xl font-black tracking-tight text-white">Báo cáo & Xuất dữ liệu</h2>
                  <p className="text-slate-400 mt-2 font-medium">Kho lưu trữ báo cáo pháp lý, đối soát và lịch sử hoạt động.</p>
                </header>

                {!isPro ? (
                  <FeatureLock title="Trung tâm Báo cáo Thông minh" onUpgrade={() => setShowUpgradeModal(true)} />
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                       <SCMDCard className="bg-slate-900 border-emerald-500/20 p-8 flex flex-col items-center text-center group cursor-pointer hover:border-emerald-500/50 transition-all">
                          <div className="w-16 h-16 bg-emerald-500/10 rounded-3xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                             <Printer className="text-emerald-400" size={32} />
                          </div>
                          <h4 className="text-lg font-black text-white mb-2">Báo cáo PDF Smart</h4>
                          <p className="text-xs text-slate-500 font-medium mb-6">Báo cáo tổng hợp có chữ ký số và phân tích AI.</p>
                          <SCMDButton className="w-full bg-emerald-500 text-slate-950 font-black">Xuất PDF ngay</SCMDButton>
                       </SCMDCard>

                       <SCMDCard className="bg-slate-900 border-sky-500/20 p-8 flex flex-col items-center text-center group cursor-pointer hover:border-sky-500/50 transition-all">
                          <div className="w-16 h-16 bg-sky-500/10 rounded-3xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                             <BarChart3 className="text-sky-400" size={32} />
                          </div>
                          <h4 className="text-lg font-black text-white mb-2">Đối soát Excel</h4>
                          <p className="text-xs text-slate-500 font-medium mb-6">Dữ liệu thô dùng cho bộ phận kế toán và tính lương.</p>
                          <SCMDButton className="w-full bg-sky-500 text-slate-950 font-black">Tải Excel (.xlsx)</SCMDButton>
                       </SCMDCard>

                       <SCMDCard className="bg-slate-900 border-slate-700 p-8 flex flex-col items-center text-center group cursor-pointer hover:border-slate-500 transition-all">
                          <div className="w-16 h-16 bg-slate-800 rounded-3xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                             <Shield className="text-slate-400" size={32} />
                          </div>
                          <h4 className="text-lg font-black text-white mb-2">Audit Logs</h4>
                          <p className="text-xs text-slate-500 font-medium mb-6">Truy xuất lịch sử tác động hệ thống (Bảo mật).</p>
                          <SCMDButton className="w-full bg-slate-800 text-slate-400 font-black">Truy cập Logs</SCMDButton>
                       </SCMDCard>
                    </div>

                    <div className="bg-slate-900/50 rounded-[40px] border border-slate-800 p-8">
                       <h3 className="text-xl font-black text-white mb-6">Lịch sử xuất báo cáo</h3>
                       <div className="text-center py-12">
                          <p className="text-slate-500 font-medium ">Chưa có lịch sử xuất file gần đây.</p>
                       </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'violations' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <header>
                  <h2 className="text-4xl font-black tracking-tight text-white">Sự cố & Vi phạm</h2>
                  <p className="text-slate-400 mt-2 font-medium">Trung tâm xử lý tập trung mọi bất thường: SOS, Gian lận, và Vi phạm SLA.</p>
                </header>

                {!isPro ? (
                  <FeatureLock title="An ninh tập trung & AI" onUpgrade={() => setShowUpgradeModal(true)} />
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                       <SCMDCard className="bg-slate-900 border-red-500/20 p-6">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">SOS Khẩn cấp</p>
                          <p className="text-3xl font-black text-red-500">{activeSOS ? "1" : "0"}</p>
                       </SCMDCard>
                       <SCMDCard className="bg-slate-900 border-amber-500/20 p-6">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Cảnh báo Watcher</p>
                          <p className="text-3xl font-black text-amber-500">{anomalies.length}</p>
                       </SCMDCard>
                       <SCMDCard className="bg-slate-900 border-sky-500/20 p-6">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Bỏ điểm/Đi trễ</p>
                          <p className="text-3xl font-black text-sky-500">{nocFeed.filter(f => f.status === 'WARNING').length}</p>
                       </SCMDCard>
                    </div>

                    <WatcherInsights 
                      trustScore={trustScore} 
                      anomalies={sortedAnomalies} 
                      anomalyStats={anomalyStats}
                      onExportReport={handleExportWatcherReport}
                      onFeedback={handleAnomalyFeedback}
                    />
                  </>
                )}
              </div>
            )}

            {activeTab === 'vendors' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <header>
                  <h2 className="text-4xl font-black tracking-tight text-white">Nhà thầu & SLA</h2>
                  <p className="text-slate-400 mt-2 font-medium">Quản lý hợp đồng bảo vệ và theo dõi cam kết chất lượng dịch vụ.</p>
                </header>

                {!isPro ? (
                  <FeatureLock title="Quản lý Nhà thầu & SLA" onUpgrade={() => setShowUpgradeModal(true)} />
                ) : (
                  <VendorContractManagement />
                )}
              </div>
            )}

            {activeTab === 'sites' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <header id="checkpoint-form">
                  <h2 className="text-4xl font-black tracking-tight text-white">Mục tiêu & Site</h2>
                  <p className="text-slate-400 mt-2 font-medium">Quản lý các điểm tuần tra và theo sát hiệu quả SLA theo từng vị trí.</p>
                </header>

                <div className="bg-slate-900 shadow-2xl rounded-[32px] p-8 border border-slate-800 mb-8">
                   <div className="flex justify-between items-center mb-6">
                      <h3 className="text-xl font-black text-white">Cấu trúc Lộ trình & Tuyến</h3>
                      <button 
                        onClick={() => setActiveTab('sites')}
                        className="px-4 py-2 bg-scmd-cyber/10 text-scmd-cyber rounded-xl text-[10px] font-black uppercase tracking-widest border border-scmd-cyber/20 hover:bg-scmd-cyber/20 transition-all"
                      >
                        Thiết lập Tuyến mới
                      </button>
                   </div>
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      {routes.map(route => (
                        <div key={route.id} className="bg-slate-950 p-6 rounded-3xl border border-slate-800 group hover:border-sky-500/50 transition-all">
                           <div className="flex items-center gap-3 mb-4">
                              <div className="w-10 h-10 bg-sky-500/10 rounded-xl flex items-center justify-center text-sky-400 group-hover:scale-110 transition-transform">
                                 <Zap size={20} />
                              </div>
                              <div>
                                 <p className="text-sm font-bold text-white">{route.name}</p>
                                 <p className="text-[10px] text-slate-500 font-bold uppercase">{route.schedule}</p>
                              </div>
                           </div>
                           <div className="flex justify-between items-center">
                              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">SLA Goal: 95%</span>
                              <button className="text-sky-400 text-[10px] font-black uppercase tracking-widest hover:underline">Chi tiết</button>
                           </div>
                        </div>
                      ))}
                   </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-black text-slate-900">
                          {editingCheckpoint ? "Sửa mục tiêu" : "Thêm điểm mới"}
                        </h3>
                        {editingCheckpoint && (
                          <button 
                            onClick={cancelEditing}
                            className="text-xs font-bold text-red-500 hover:text-red-600"
                          >
                            Hủy sửa
                          </button>
                        )}
                      </div>
                      <form onSubmit={handleAddCheckpoint} className="space-y-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Tên mục tiêu</label>
                          <input 
                            type="text" 
                            required
                            value={newCheckpoint.name}
                            onChange={(e) => setNewCheckpoint({...newCheckpoint, name: e.target.value})}
                            className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-bold text-slate-900 placeholder:text-slate-400"
                            placeholder="Ví dụ: Cổng số 3"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Vĩ độ (Lat)</label>
                            <div className="relative">
                              <input 
                                type="number" 
                                step="any"
                                required
                                value={newCheckpoint.lat}
                                onChange={(e) => setNewCheckpoint({...newCheckpoint, lat: parseFloat(e.target.value)})}
                                className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-mono text-sm font-bold text-slate-900 pr-12"
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Kinh độ (Lon)</label>
                            <div className="relative">
                              <input 
                                type="number" 
                                step="any"
                                required
                                value={newCheckpoint.lon}
                                onChange={(e) => setNewCheckpoint({...newCheckpoint, lon: parseFloat(e.target.value)})}
                                className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all font-mono text-sm font-bold text-slate-900 pr-12"
                              />
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.geolocation) {
                              navigator.geolocation.getCurrentPosition((position) => {
                                setNewCheckpoint({
                                  ...newCheckpoint,
                                  lat: position.coords.latitude,
                                  lon: position.coords.longitude
                                });
                                setMessage({ text: "Đã lấy tọa độ hiện tại!", type: 'success' });
                                setTimeout(() => setMessage(null), 3000);
                              }, () => {
                                setMessage({ text: "Lỗi lấy vị trí!", type: 'error' });
                                setTimeout(() => setMessage(null), 3000);
                              });
                            }
                          }}
                          className="w-full py-2 bg-slate-100 border border-slate-200 rounded-xl text-[10px] font-black text-slate-500 hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                        >
                          <MapPin size={12} /> Lấy tọa độ hiện tại (GPS)
                        </button>

                        {/* Checklist Builder */}
                        <div className="space-y-4 pt-6 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Checklist</label>
                            <button 
                              type="button"
                              onClick={addCheckItem}
                              className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-lg text-[10px] font-black hover:bg-emerald-100 transition-colors flex items-center gap-1"
                            >
                              <Plus size={12} /> Thêm đầu việc
                            </button>
                          </div>
                          
                          <div className="space-y-3">
                            {newCheckpoint.check_items.map((item, index) => (
                              <div key={item.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 relative group hover:border-emerald-200 transition-colors">
                                <button 
                                  type="button"
                                  onClick={() => removeCheckItem(item.id)}
                                  className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                                >
                                  <X size={14} />
                                </button>
                                
                                <div className="flex flex-wrap gap-2 mb-2">
                                  {['Kiểm tra PCCC', 'Khóa cửa kho', 'Kiểm tra điện', 'Vệ sinh'].map(suggestion => (
                                    <button
                                      key={suggestion}
                                      type="button"
                                      onClick={() => updateCheckItem(item.id, { task: suggestion })}
                                      className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-[9px] font-bold text-slate-500 hover:border-emerald-500 hover:text-emerald-500 transition-all"
                                    >
                                      {suggestion}
                                    </button>
                                  ))}
                                </div>
                                <input 
                                  type="text"
                                  placeholder={`Đầu việc ${index + 1}...`}
                                  value={item.task}
                                  onChange={(e) => updateCheckItem(item.id, { task: e.target.value })}
                                  className="w-full bg-transparent border-none p-0 text-sm font-bold text-slate-900 focus:ring-0 placeholder:text-slate-400"
                                />
                                
                                <div className="flex items-center gap-4">
                                  <select 
                                    value={item.type}
                                    onChange={(e) => updateCheckItem(item.id, { type: e.target.value as any })}
                                    className="text-[10px] font-black bg-white border border-slate-200 rounded-xl px-3 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500/10"
                                  >
                                    <option value="toggle">Xác nhận (Toggle)</option>
                                    <option value="photo">Chụp ảnh (Photo)</option>
                                    <option value="text">Ghi chú (Text)</option>
                                  </select>
                                  
                                  <label className="flex items-center gap-2 cursor-pointer group/check">
                                    <div className={cn(
                                      "w-4 h-4 rounded border flex items-center justify-center transition-all",
                                      item.required ? "bg-emerald-500 border-emerald-500 text-white" : "bg-white border-slate-300"
                                    )}>
                                      {item.required && <Check size={10} strokeWidth={4} />}
                                    </div>
                                    <input 
                                      type="checkbox"
                                      checked={item.required}
                                      onChange={(e) => updateCheckItem(item.id, { required: e.target.checked })}
                                      className="hidden"
                                    />
                                    <span className="text-[10px] font-black text-slate-400 uppercase group-hover/check:text-slate-600 transition-colors">Bắt buộc</span>
                                  </label>
                                </div>
                              </div>
                            ))}
                            
                            {newCheckpoint.check_items.length === 0 && (
                              <div className="text-center py-8 border-2 border-dashed border-slate-100 rounded-2xl">
                                <p className="text-[10px] text-slate-300 font-black uppercase tracking-widest">
                                  Chưa có đầu việc nào
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <button 
                          type="submit" 
                          disabled={isSubmitting}
                          className={cn(
                            "w-full py-4 text-slate-950 font-black rounded-2xl transition-all shadow-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed",
                            editingCheckpoint ? "bg-scmd-cyber shadow-scmd-cyber/20" : "bg-emerald-500 shadow-emerald-500/20"
                          )}
                        >
                          {isSubmitting ? <Loader2 className="animate-spin" /> : (editingCheckpoint ? <Check size={20} /> : <Plus size={20} />)}
                          {editingCheckpoint ? "Cập nhật mục tiêu" : "Lưu mục tiêu"}
                        </button>
                      </form>
                    </div>

                    <div className="bg-slate-900 text-white p-6 rounded-[32px] shadow-xl relative overflow-hidden">
                      <div className="relative z-10 flex items-start gap-4">
                        <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center shrink-0">
                          <Sparkles className="text-emerald-400" size={20} />
                        </div>
                        <p className="text-xs text-slate-300 font-medium leading-relaxed">
                          <strong>Mẹo:</strong> Bạn có thể lấy tọa độ từ Google Maps. Hệ thống sẽ tự động sinh mã QR bảo mật cho điểm này.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2">
                    <div className="bg-white rounded-[32px] border border-slate-200 shadow-sm overflow-hidden">
                      <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                        <h3 className="font-black text-slate-900">Danh sách mục tiêu</h3>
                        <span className="px-3 py-1 bg-slate-200 text-slate-600 rounded-full text-[10px] font-black uppercase tracking-wider">
                          {checkpoints.length} Điểm
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {checkpoints.map((cp) => (
                          <div key={cp.id} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-all group border-l-4 border-transparent hover:border-scmd-cyber">
                            <div className="flex items-center gap-5">
                              <div className="w-14 h-14 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center group-hover:bg-emerald-50 group-hover:text-emerald-500 transition-all border border-slate-100">
                                <MapPin size={24} />
                              </div>
                              <div>
                                <div className="flex items-center gap-3">
                                  <p className="font-black text-slate-900 text-lg">{cp.name}</p>
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-md text-[8px] font-black uppercase tracking-widest border border-emerald-100">
                                    SLA: 98.5%
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 font-mono mt-0.5">{cp.latitude.toFixed(6)}, {cp.longitude.toFixed(6)}</p>
                                
                                <div className="flex items-center gap-4 mt-3">
                                   <div className="flex items-center gap-1.5">
                                      <div className="w-1.5 h-1.5 rounded-full bg-scmd-alert" />
                                      <span className="text-[10px] font-bold text-slate-400">2 Vi phạm</span>
                                   </div>
                                   <div className="flex items-center gap-1.5">
                                      <div className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                                      <span className="text-[10px] font-bold text-slate-400">Gần nhất: 15p trước</span>
                                   </div>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              <button 
                                onClick={() => startEditingCheckpoint(cp)}
                                className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-scmd-navy hover:text-white transition-all"
                              >
                                Xem Timeline
                              </button>
                              <button 
                                onClick={() => setShowQRModal(cp)}
                                className="p-2.5 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-xl transition-all border border-dashed border-slate-200"
                                title="In mã QR"
                              >
                                <QrCode size={18} />
                              </button>
                              <button 
                                onClick={() => setShowConfirmModal({ id: cp.id, type: 'checkpoint', name: cp.name })}
                                className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                        ))}
                        {checkpoints.length === 0 && (
                          <div className="p-20 text-center">
                            <div className="w-20 h-20 bg-slate-50 rounded-[32px] flex items-center justify-center mx-auto mb-6">
                              <Target className="text-slate-200" size={40} />
                            </div>
                            <p className="text-slate-400 font-bold">Chưa có mục tiêu tuần tra nào.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'staff' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <header className="flex items-center gap-4">
                  <h2 className="text-4xl font-black tracking-tight text-white">Quản lý quân số</h2>
                  <span className="px-3 py-1 bg-scmd-cyber text-slate-950 text-[10px] font-black rounded-full uppercase tracking-widest mt-2">V2.0 PRO</span>
                </header>
                <p className="text-slate-400 mt-2 font-medium">Thêm và quản lý nhân viên bảo vệ tại mục tiêu.</p>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column: Add Staff Form */}
                  <div className="lg:col-span-4">
                    <SCMDCard className="p-8 bg-white/95 backdrop-blur-xl border-slate-200 shadow-2xl rounded-[40px]">
                      <h3 id="staff-form-header" className="text-2xl font-black text-slate-900 mb-8 flex items-center justify-between">
                        {editingStaff ? "Sửa nhân viên" : "Thêm nhân viên"}
                        {editingStaff && (
                          <button 
                            onClick={cancelEditingStaff}
                            className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors"
                          >
                            Hủy sửa
                          </button>
                        )}
                      </h3>
                      
                      <form onSubmit={handleAddStaff} className="space-y-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Họ và tên</label>
                          <input 
                            type="text" 
                            required
                            value={newStaff.name}
                            onChange={(e) => setNewStaff({...newStaff, name: e.target.value})}
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold placeholder:text-slate-300"
                            placeholder="Ví dụ: Nguyễn Văn A"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Mã nhân viên (Staff ID)</label>
                          <input 
                            type="text" 
                            required
                            value={newStaff.staffId}
                            onChange={(e) => setNewStaff({...newStaff, staffId: e.target.value})}
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-mono font-bold placeholder:text-slate-300"
                            placeholder="Ví dụ: NV001"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Tên đăng nhập</label>
                          <input 
                            type="text" 
                            required
                            value={newStaff.username}
                            onChange={(e) => setNewStaff({...newStaff, username: e.target.value})}
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold placeholder:text-slate-300"
                            placeholder="username"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Mật khẩu</label>
                          <input 
                            type="password" 
                            required
                            value={newStaff.password}
                            onChange={(e) => setNewStaff({...newStaff, password: e.target.value})}
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold placeholder:text-slate-300"
                            placeholder="••••••••"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Vai trò</label>
                          <select 
                            value={newStaff.role}
                            onChange={(e) => setNewStaff({...newStaff, role: e.target.value})}
                            className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold appearance-none"
                          >
                            <option value="Guard">Nhân viên bảo vệ</option>
                            <option value="Supervisor">Giám sát</option>
                            <option value="Admin">Quản trị viên</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Bằng cấp</label>
                            <textarea 
                              value={newStaff.qualifications}
                              onChange={(e) => setNewStaff({...newStaff, qualifications: e.target.value})}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-medium h-20 text-xs"
                              placeholder="Đại học..."
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Chứng chỉ</label>
                            <textarea 
                              value={newStaff.certificates}
                              onChange={(e) => setNewStaff({...newStaff, certificates: e.target.value})}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-medium h-20 text-xs"
                              placeholder="PCCC..."
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Khen thưởng</label>
                            <textarea 
                              value={newStaff.rewards}
                              onChange={(e) => setNewStaff({...newStaff, rewards: e.target.value})}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-medium h-20 text-xs"
                              placeholder="Thành tích..."
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Kỷ luật</label>
                            <textarea 
                              value={newStaff.disciplines}
                              onChange={(e) => setNewStaff({...newStaff, disciplines: e.target.value})}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-medium h-20 text-xs"
                              placeholder="Vi phạm..."
                            />
                          </div>
                        </div>

                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-4">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                            <ShieldCheck size={14} className="text-scmd-cyber" />
                            Chứng chỉ an ninh & Pháp lý
                          </p>
                          <div className="grid grid-cols-1 gap-4">
                            <div className="space-y-2">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Số CMND/CCCD</label>
                              <input 
                                type="text" 
                                value={newStaff.credentials.idNumber}
                                onChange={(e) => setNewStaff({...newStaff, credentials: {...newStaff.credentials, idNumber: e.target.value}})}
                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold text-xs"
                                placeholder="Số định danh..."
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Số chứng chỉ hành nghề</label>
                                <input 
                                  type="text" 
                                  value={newStaff.credentials.licenseNumber}
                                  onChange={(e) => setNewStaff({...newStaff, credentials: {...newStaff.credentials, licenseNumber: e.target.value}})}
                                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold text-xs"
                                  placeholder="Số thẻ..."
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Ngày hết hạn</label>
                                <input 
                                  type="date" 
                                  value={newStaff.credentials.expiryDate}
                                  onChange={(e) => setNewStaff({...newStaff, credentials: {...newStaff.credentials, expiryDate: e.target.value}})}
                                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:ring-4 focus:ring-scmd-cyber/20 focus:border-scmd-cyber outline-none transition-all font-bold text-xs"
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <SCMDButton 
                          type="submit"
                          disabled={isSubmitting}
                          className={cn(
                            "w-full py-5 text-white font-black rounded-2xl transition-all shadow-xl flex items-center justify-center gap-3 mt-4",
                            editingStaff ? "bg-scmd-cyber shadow-scmd-cyber/20" : "bg-scmd-safety shadow-emerald-500/20"
                          )}
                        >
                          {isSubmitting ? <Loader2 className="animate-spin" /> : (editingStaff ? <Check size={20} /> : <UserPlus size={20} />)}
                          {editingStaff ? "Cập nhật hồ sơ" : "Thêm nhân viên"}
                        </SCMDButton>
                      </form>
                    </SCMDCard>
                  </div>

                  {/* Right Column: Staff List */}
                  <div className="lg:col-span-8">
                    <SCMDCard className="bg-white/95 backdrop-blur-xl border-slate-200 shadow-2xl rounded-[40px] overflow-hidden">
                      <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <h3 className="font-black text-slate-900 uppercase tracking-widest text-sm">Danh sách nhân sự</h3>
                        <div className="relative w-64">
                          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                          <input 
                            type="text" 
                            placeholder="Tìm nhân sự..." 
                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-4 focus:ring-scmd-cyber/10 focus:border-scmd-cyber transition-all"
                          />
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                              <th className="px-8 py-6">Nhân viên</th>
                              <th className="px-8 py-6">Mã NV</th>
                              <th className="px-8 py-6">Vai trò</th>
                              <th className="px-8 py-6 text-right">Thao tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {staff.map((s) => (
                              <tr key={s.id} className="hover:bg-slate-50/50 transition-colors group">
                                <td className="px-8 py-6">
                                  <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-scmd-cyber/20 group-hover:text-scmd-cyber transition-all border border-slate-200">
                                      <User size={20} />
                                    </div>
                                    <div>
                                      <p className="font-black text-sm text-slate-900">{s.name}</p>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">@{s.username || 'n/a'}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-8 py-6">
                                  <span className="font-mono text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                                    {s.staffId}
                                  </span>
                                </td>
                                <td className="px-8 py-6">
                                  <span className="text-[10px] font-black uppercase tracking-widest bg-slate-100 text-slate-500 px-3 py-1 rounded-full border border-slate-200">
                                    {s.role === 'Guard' ? 'Bảo vệ' : s.role === 'Supervisor' ? 'Giám sát' : 'Quản trị'}
                                  </span>
                                </td>
                                <td className="px-8 py-6 text-right">
                                  <div className="flex justify-end gap-3">
                                    <button 
                                      onClick={() => setSelectedStaffDetail(s)}
                                      className="p-3 text-slate-400 hover:text-scmd-cyber transition-all"
                                      title="Xem chi tiết"
                                    >
                                      <Eye size={18} />
                                    </button>
                                    <button 
                                      onClick={() => startEditingStaff(s)}
                                      className="p-3 text-slate-400 hover:text-scmd-cyber transition-all"
                                      title="Sửa hồ sơ"
                                    >
                                      <Edit3 size={18} />
                                    </button>
                                    <button 
                                      onClick={() => setShowPrintModal(s)}
                                      className="p-3 text-slate-400 hover:text-scmd-cyber transition-all"
                                      title="In hồ sơ"
                                    >
                                      <Printer size={18} />
                                    </button>
                                    <button 
                                      onClick={() => setShowConfirmModal({ id: s.id, type: 'staff', name: s.name })}
                                      className="p-3 text-slate-400 hover:text-red-500 transition-all"
                                    >
                                      <Trash2 size={18} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </SCMDCard>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'subscription' && (
              <div className="space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <h2 className="text-5xl font-black tracking-tighter text-white uppercase  tracking-tighter">Billing & Plan</h2>
                      <span className={cn(
                        "px-4 py-1 rounded-full text-[10px] font-black tracking-[0.2em] uppercase border animate-pulse",
                        isPro ? "bg-scmd-cyber/10 border-scmd-cyber text-scmd-cyber shadow-[0_0_15px_rgba(66,133,244,0.2)]" : "bg-slate-800 border-slate-700 text-slate-400"
                      )}>
                        {isPro ? 'PRO ACTIVE' : 'FREE CORE'}
                      </span>
                    </div>
                    <p className="text-slate-400 font-medium max-w-lg">Nâng cấp sức mạnh hệ thống với AI Watcher và Báo cáo tự động hóa cao cấp.</p>
                  </div>
                  
                  <div className="flex items-center gap-4 bg-slate-900/50 p-4 rounded-[24px] border border-slate-800 backdrop-blur-md">
                     <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center">
                        <CreditCard className="text-scmd-cyber" size={24} />
                     </div>
                     <div>
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Phương thức thanh toán</p>
                        <p className="text-white font-bold text-sm uppercase">Chưa thiết lập</p>
                     </div>
                  </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* FREE PLAN */}
                  <div className={cn(
                    "relative overflow-hidden group transition-all duration-500",
                    !isPro ? "scale-100" : "scale-95 hover:scale-100"
                  )}>
                    <SCMDCard className={cn(
                      "p-8 border-2 transition-all duration-500 rounded-[40px] h-full flex flex-col",
                      !isPro ? "border-slate-400 bg-slate-900 shadow-2xl" : "border-slate-800 bg-slate-900/40"
                    )}>
                      {!isPro && (
                        <div className="absolute top-8 right-8 bg-slate-400 text-slate-950 p-2 rounded-full">
                          <Check size={20} strokeWidth={4} />
                        </div>
                      )}
                      
                      <div className="mb-8">
                        <p className="text-slate-400 text-xs font-black uppercase tracking-widest mb-1">Gói cơ bản</p>
                        <h3 className="text-3xl font-black text-white mb-4 tracking-tight uppercase">SCMD FREE</h3>
                        <div className="flex items-baseline gap-2">
                          <span className="text-4xl font-black text-white uppercase">0đ</span>
                          <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">/vĩnh viễn</span>
                        </div>
                      </div>

                      <div className="space-y-4 mb-10 flex-1">
                        {[
                          "Khởi tạo dùng cơ bản",
                          "Tối đa 1 quản lý",
                          "Tối đa 2 nhân viên",
                          "Giám sát tuần tra Real-time",
                          "SOS & Alarm cơ bản",
                        ].map((feat, i) => (
                          <div key={i} className="flex items-center gap-3">
                            <div className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center shrink-0">
                               <Check size={10} className="text-slate-400" />
                            </div>
                            <span className="text-slate-400 font-semibold text-xs tracking-tight">{feat}</span>
                          </div>
                        ))}
                      </div>

                      <SCMDButton 
                        disabled={!isPro}
                        variant="ghost" 
                        className="w-full h-14 rounded-[20px] border-2 border-slate-700 text-slate-500 font-black tracking-widest text-[10px] uppercase mt-auto"
                      >
                        {!isPro ? 'ĐANG SỬ DỤNG' : 'PHIÊN BẢN HIỆN TẠI'}
                      </SCMDButton>
                    </SCMDCard>
                  </div>

                  {/* PRO PLAN */}
                  <div className={cn(
                    "relative overflow-hidden group transition-all duration-700",
                    isPro ? "scale-105" : "hover:scale-100"
                  )}>
                    <div className="absolute inset-0 bg-scmd-cyber/10 blur-[100px] opacity-0 group-hover:opacity-100 transition-opacity" />
                    
                    <SCMDCard className={cn(
                      "p-8 border-2 transition-all duration-700 rounded-[40px] relative z-10 h-full flex flex-col",
                      isPro ? "border-scmd-cyber bg-slate-900 shadow-[0_0_50px_rgba(37,99,235,0.15)]" : "border-slate-800 bg-slate-950 hover:border-scmd-cyber/50"
                    )}>
                      {isPro && (
                        <div className="absolute top-8 right-8 bg-scmd-cyber text-slate-950 p-2 rounded-full shadow-[0_0_15px_rgba(37,99,235,0.5)]">
                          <Check size={20} strokeWidth={4} />
                        </div>
                      )}

                      <div className="mb-8">
                        <div className="flex items-center gap-2 mb-1">
                           <Zap size={14} className="text-scmd-cyber fill-current" />
                           <span className="text-scmd-cyber text-[9px] font-black tracking-[0.2em] uppercase">Khuyên dùng</span>
                        </div>
                        <h3 className="text-3xl font-black text-white mb-4 tracking-tight uppercase">Enterprise PRO</h3>
                        <div className="flex items-baseline gap-1">
                          <span className="text-4xl font-black text-white tracking-tighter">99.000</span>
                          <span className="text-slate-400 text-lg font-black uppercase">đ</span>
                          <span className="text-slate-500 text-[10px] font-bold uppercase tracking-widest ml-1">/nhân viên</span>
                        </div>
                      </div>

                      <div className="space-y-4 mb-10 flex-1">
                        {[
                          "FULL sức mạnh SCMD CORE",
                          "AI WATCHER: Chống gian lận hình ảnh",
                          "Smart Báo cáo PDF & Excel Pro",
                          "Quản lý Vendor & SLA chuyên sâu",
                          "AI Strategic Insight Command",
                          "Hỗ trợ Support 24/7 Priority",
                          "Tư vấn giải pháp bảo mật 1:1"
                        ].map((feat, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div className="w-5 h-5 mt-0.5 rounded-full bg-scmd-cyber/10 flex items-center justify-center shrink-0 border border-scmd-cyber/20">
                               <CheckCircle2 size={12} className="text-scmd-cyber" />
                            </div>
                            <span className="text-slate-200 font-bold text-xs tracking-tight">{feat}</span>
                          </div>
                        ))}
                      </div>

                      <SCMDButton 
                        onClick={() => !isPro && setShowUpgradeModal(true)}
                        variant={isPro ? "ghost" : "primary"}
                        className={cn(
                          "w-full h-14 rounded-[20px] font-black tracking-widest text-[10px] uppercase transition-all duration-300 mt-auto",
                          isPro 
                            ? "border-2 border-scmd-cyber/30 text-scmd-cyber hover:bg-scmd-cyber/10" 
                            : "bg-scmd-cyber text-white shadow-2xl shadow-scmd-cyber/30 hover:scale-105 active:scale-95"
                        )}
                      >
                        {isPro ? 'GÓI CƯỚC HIỆN TẠI' : 'NÂNG CẤP LÊN PRO NGAY'}
                      </SCMDButton>
                    </SCMDCard>

                    {/* Bottom Reflection Effect */}
                    <div className="absolute -bottom-10 left-10 right-10 h-20 bg-scmd-cyber/10 blur-[60px] opacity-20 -z-10" />
                  </div>

                  {/* PRO MAX PLAN */}
                  <div className={cn(
                    "relative overflow-hidden group transition-all duration-700",
                    "scale-95 hover:scale-100"
                  )}>
                    <SCMDCard className={cn(
                      "p-8 border-2 transition-all duration-500 rounded-[40px] h-full flex flex-col border-slate-800 bg-slate-900/60 hover:border-purple-500/50"
                    )}>
                      
                      <div className="mb-8">
                        <p className="text-purple-400 text-xs font-black uppercase tracking-widest mb-1">Dành cho tập đoàn</p>
                        <h3 className="text-3xl font-black text-white mb-4 tracking-tight uppercase">PRO MAX</h3>
                        <div className="flex items-baseline gap-2">
                          <span className="text-4xl font-black text-white uppercase">Liên hệ</span>
                        </div>
                      </div>

                      <div className="space-y-4 mb-10 flex-1">
                        {[
                          "Toàn bộ tính năng gói Enterprise PRO",
                          "Dedicated Server & Data Isolation",
                          "SLA 99.99% Guaranteed uptime",
                          "White-label App for Enterprise",
                          "API Access & Custom Integration",
                          "Customize Báo cáo linh hoạt",
                          "Đội ngũ kỹ thuật hỗ trợ On-site",
                        ].map((feat, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div className="w-5 h-5 mt-0.5 rounded-full bg-purple-500/10 flex items-center justify-center shrink-0 border border-purple-500/20">
                               <CheckCircle2 size={12} className="text-purple-400" />
                            </div>
                            <span className="text-slate-300 font-semibold text-xs tracking-tight">{feat}</span>
                          </div>
                        ))}
                      </div>

                      <SCMDButton 
                        disabled={true}
                        variant="ghost" 
                        className="w-full h-14 rounded-[20px] border-2 border-purple-500/30 text-purple-400 font-black tracking-widest text-[10px] uppercase mt-auto hover:bg-purple-500/10"
                      >
                        LIÊN HỆ ĐỘI NGŨ KINH DOANH
                      </SCMDButton>
                    </SCMDCard>
                  </div>
                </div>

                {/* Trust Footer */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10">
                   {[
                     { icon: <ShieldCheck />, title: "Bảo mật Native", desc: "Cách ly dữ liệu (Isolation) tuyệt đối giữa các doanh nghiệp." },
                     { icon: <Clock />, title: "Uptime 99.99%", desc: "Hạ tầng Cloud Run tự động mở rộng theo nhu cầu tải của bạn." },
                     { icon: <HelpCircle />, title: "Sát cánh 24/7", desc: "Đội ngũ kỹ sư SCMD luôn trực chiến giúp bạn xử lý mọi vấn đề." }
                   ].map((item, i) => (
                      <div key={i} className="bg-slate-900/40 p-8 rounded-[32px] border border-white/5 hover:border-scmd-cyber/20 transition-all group">
                         <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-scmd-cyber mb-6 group-hover:scale-110 transition-transform">
                            {item.icon}
                         </div>
                         <h4 className="text-white font-black text-xs uppercase tracking-widest mb-2">{item.title}</h4>
                         <p className="text-slate-500 text-[11px] font-medium leading-relaxed">{item.desc}</p>
                      </div>
                   ))}
                </div>
              </div>
            )}

            {activeTab === 'help' && (
              <div className="h-[calc(100vh-160px)] animate-in fade-in duration-500">
                <HelpCenter />
              </div>
            )}
          </div>
        )}
      </main>



      {/* Add Staff Modal */}
      <AnimatePresence>
        {showAddStaffModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddStaffModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-slate-800 bg-slate-900/50">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-2xl font-black text-white tracking-tight">Thêm nhân sự mới</h3>
                    <p className="text-sky-400 text-[10px] font-black uppercase tracking-widest mt-1">Thiết lập hồ sơ nhân viên v2.0</p>
                  </div>
                  <button 
                    onClick={() => setShowAddStaffModal(false)}
                    className="p-2 text-slate-500 hover:text-white transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>
                
                <form onSubmit={handleAddStaff} className="space-y-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Họ và tên</label>
                      <input 
                        type="text" 
                        required
                        value={newStaff.name}
                        onChange={(e) => setNewStaff({...newStaff, name: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-bold"
                        placeholder="Nguyễn Văn A"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Mã nhân viên</label>
                      <input 
                        type="text" 
                        required
                        value={newStaff.staffId}
                        onChange={(e) => setNewStaff({...newStaff, staffId: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-mono font-bold"
                        placeholder="NV001"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Tên đăng nhập</label>
                      <input 
                        type="text" 
                        required
                        value={newStaff.username}
                        onChange={(e) => setNewStaff({...newStaff, username: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-bold"
                        placeholder="username"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Mật khẩu truy cập</label>
                      <input 
                        type="password" 
                        required
                        value={newStaff.password}
                        onChange={(e) => setNewStaff({...newStaff, password: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-bold"
                        placeholder="••••••••"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Vai trò</label>
                      <select 
                        value={newStaff.role}
                        onChange={(e) => setNewStaff({...newStaff, role: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-bold"
                      >
                        <option value="Guard">Nhân viên bảo vệ</option>
                        <option value="Supervisor">Giám sát</option>
                        <option value="Admin">Quản trị viên</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Bằng cấp</label>
                      <textarea 
                        value={newStaff.qualifications}
                        onChange={(e) => setNewStaff({...newStaff, qualifications: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-medium h-20"
                        placeholder="Ví dụ: Đại học An ninh, Cao đẳng Luật..."
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Chứng chỉ</label>
                      <textarea 
                        value={newStaff.certificates}
                        onChange={(e) => setNewStaff({...newStaff, certificates: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-medium h-20"
                        placeholder="Ví dụ: Chứng chỉ PCCC, Võ thuật..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Khen thưởng</label>
                      <textarea 
                        value={newStaff.rewards}
                        onChange={(e) => setNewStaff({...newStaff, rewards: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-medium h-20"
                        placeholder="Các thành tích đã đạt được..."
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Kỷ luật</label>
                      <textarea 
                        value={newStaff.disciplines}
                        onChange={(e) => setNewStaff({...newStaff, disciplines: e.target.value})}
                        className="w-full px-5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all font-medium h-20"
                        placeholder="Các vi phạm (nếu có)..."
                      />
                    </div>
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      type="button"
                      onClick={() => setShowAddStaffModal(false)}
                      className="flex-1 py-4 bg-slate-800 text-slate-400 font-black rounded-2xl hover:bg-slate-700 transition-all"
                    >
                      Hủy bỏ
                    </button>
                    <button 
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-4 bg-sky-500 text-slate-950 font-black rounded-2xl hover:bg-sky-400 transition-all shadow-xl shadow-sky-500/20 flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? <Loader2 className="animate-spin" /> : <UserPlus size={18} />}
                      Kích hoạt hồ sơ
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Print Staff Profile Modal */}
      <AnimatePresence>
        {showPrintModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPrintModal(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-slate-800 bg-slate-900/50">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-2xl font-black text-white tracking-tight">Tùy chỉnh in hồ sơ</h3>
                    <p className="text-sky-400 text-[10px] font-black uppercase tracking-widest mt-1">Nhân viên: {showPrintModal.name}</p>
                  </div>
                  <button 
                    onClick={() => setShowPrintModal(null)}
                    className="p-2 text-slate-500 hover:text-white transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>
                
                <div className="space-y-4">
                  <p className="text-xs font-bold text-slate-400">Chọn các trường thông tin muốn hiển thị trên bản in PDF:</p>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { id: 'name', label: 'Họ và tên' },
                      { id: 'staffId', label: 'Mã nhân viên' },
                      { id: 'role', label: 'Vai trò' },
                      { id: 'qualifications', label: 'Bằng cấp' },
                      { id: 'certificates', label: 'Chứng chỉ' },
                      { id: 'rewards', label: 'Khen thưởng' },
                      { id: 'disciplines', label: 'Kỷ luật' }
                    ].map((field) => (
                      <label key={field.id} className="flex items-center gap-3 p-4 bg-slate-950 border border-slate-800 rounded-2xl cursor-pointer hover:border-sky-500/50 transition-all group">
                        <input 
                          type="checkbox" 
                          checked={printFields.includes(field.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPrintFields([...printFields, field.id]);
                            } else {
                              setPrintFields(printFields.filter(f => f !== field.id));
                            }
                          }}
                          className="w-5 h-5 rounded-lg border-slate-700 bg-slate-900 text-sky-500 focus:ring-sky-500/20"
                        />
                        <span className="text-sm font-bold text-slate-300 group-hover:text-white transition-colors">{field.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="p-8 bg-slate-950 flex gap-4">
                <button 
                  onClick={() => setShowPrintModal(null)}
                  className="flex-1 py-4 bg-slate-900 text-slate-400 font-black rounded-2xl hover:bg-slate-800 transition-all"
                >
                  Hủy bỏ
                </button>
                <button 
                  onClick={() => handlePrintStaffProfile(showPrintModal)}
                  className="flex-1 py-4 bg-sky-500 text-slate-950 font-black rounded-2xl hover:bg-sky-400 transition-all shadow-xl shadow-sky-500/20 flex items-center justify-center gap-2"
                >
                  <Printer size={18} />
                  Xuất PDF Pro
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className={cn(
              "fixed bottom-8 right-8 px-6 py-4 rounded-2xl shadow-2xl z-[200] flex items-center gap-3 font-bold text-sm",
              message.type === 'success' ? "bg-emerald-500 text-slate-950" : "bg-red-500 text-white"
            )}
          >
            {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {message.text}
          </motion.div>
        )}
      </AnimatePresence>
      {/* Staff Detail Modal */}
      <AnimatePresence>
        {selectedStaffDetail && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedStaffDetail(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl bg-slate-950 rounded-[48px] shadow-huge border border-slate-800 overflow-hidden"
            >
              <div className="p-8 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 backdrop-blur-md">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-scmd-cyber/10 rounded-2xl flex items-center justify-center text-scmd-cyber">
                    <User size={32} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-slate-900">{selectedStaffDetail.name}</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1">Mã NV: {selectedStaffDetail.staffId}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedStaffDetail(null)}
                  className="p-3 hover:bg-slate-200 rounded-full transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
              
              <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar bg-slate-950">
                <div className="flex gap-2 p-1 bg-slate-900 rounded-2xl mb-6">
                  <button 
                    onClick={() => setStaffModalTab('info')}
                    className={cn(
                      "flex-1 py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                      staffModalTab === 'info' ? "bg-scmd-cyber text-slate-950 shadow-md" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Thông tin cơ bản
                  </button>
                  <button 
                    onClick={() => setStaffModalTab('performance')}
                    className={cn(
                      "flex-1 py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                      staffModalTab === 'performance' ? "bg-scmd-cyber text-slate-950 shadow-md" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Hồ sơ bằng chứng số
                  </button>
                </div>

                {staffModalTab === 'info' ? (
                  <div className="space-y-8 animate-in fade-in duration-300">
                    <div className="grid grid-cols-2 gap-6">
                      <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Vai trò</p>
                        <p className="text-sm font-bold text-white uppercase">{selectedStaffDetail.role === 'Guard' ? 'Bảo vệ' : selectedStaffDetail.role}</p>
                      </div>
                      <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Tên đăng nhập</p>
                        <p className="text-sm font-bold text-white">@{selectedStaffDetail.username}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-scmd-cyber">
                          <Award size={18} />
                          <h4 className="text-sm font-black uppercase tracking-widest">Bằng cấp</h4>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {Array.isArray(selectedStaffDetail.qualifications) && selectedStaffDetail.qualifications.length > 0 ? (
                            selectedStaffDetail.qualifications.map((q, i) => (
                              <span key={i} className="px-3 py-1.5 bg-slate-900 text-slate-300 rounded-xl text-xs font-bold border border-slate-800">{q}</span>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500 ">Chưa có dữ liệu bằng cấp</p>
                          )}
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-indigo-400">
                          <ShieldCheck size={18} />
                          <h4 className="text-sm font-black uppercase tracking-widest">Chứng chỉ</h4>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {Array.isArray(selectedStaffDetail.certificates) && selectedStaffDetail.certificates.length > 0 ? (
                            selectedStaffDetail.certificates.map((c, i) => (
                              <span key={i} className="px-3 py-1.5 bg-slate-900 text-slate-300 rounded-xl text-xs font-bold border border-slate-800">{c}</span>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500 ">Chưa có chứng chỉ ghi nhận</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="p-6 bg-emerald-500/5 rounded-[32px] border border-emerald-500/10">
                        <div className="flex items-center gap-2 text-emerald-400 mb-3">
                          <Award size={18} />
                          <h4 className="text-sm font-black uppercase tracking-widest">Khen thưởng lịch sử</h4>
                        </div>
                        <p className="text-sm text-slate-300 font-medium leading-relaxed">
                          {selectedStaffDetail.rewards || "Chưa có ghi nhận khen thưởng đặc biệt."}
                        </p>
                      </div>

                      <div className="p-6 bg-red-500/5 rounded-[32px] border border-red-500/10">
                        <div className="flex items-center gap-2 text-red-400 mb-3">
                          <AlertTriangle size={18} />
                          <h4 className="text-sm font-black uppercase tracking-widest">Vi phạm thủ công</h4>
                        </div>
                        <p className="text-sm text-slate-300 font-medium leading-relaxed">
                          {selectedStaffDetail.disciplines || "Ghi nhận: Nhân viên chấp hành tốt nội quy."}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <StaffPerformancePortfolio staffId={selectedStaffDetail.id} staffName={selectedStaffDetail.name} />
                )}
              </div>

              <div className="p-8 bg-slate-900 border-t border-slate-800 flex gap-4">
                <SCMDButton 
                  onClick={() => {
                    const staff = selectedStaffDetail;
                    setSelectedStaffDetail(null);
                    startEditingStaff(staff);
                  }}
                  className="flex-1 bg-scmd-cyber text-slate-950 font-black shadow-lg shadow-scmd-cyber/20 hover:scale-105"
                >
                  Sửa hồ sơ
                </SCMDButton>
                <SCMDButton 
                  onClick={() => setSelectedStaffDetail(null)}
                  variant="ghost"
                  className="flex-1 text-slate-400 hover:text-white"
                >
                  Đóng
                </SCMDButton>
              </div>
            </motion.div>
          </div>
        )}
      {/* Bug Report Modal */}
      <AnimatePresence>
        {showBugModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 text-slate-900">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowBugModal(false)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[40px] shadow-2xl overflow-hidden border border-slate-100"
            >
              <div className="p-8 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
                <div className="flex items-center gap-3 text-slate-900">
                  <div className="w-10 h-10 rounded-2xl bg-scmd-alert/10 flex items-center justify-center text-scmd-alert rotate-3">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Báo cáo lỗi hệ thống</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Phản hồi kỹ thuật 24/7</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowBugModal(false)}
                  className="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmitBug} className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tiêu đề lỗi</label>
                  <SCMDInput 
                    placeholder="VD: Không thể xuất báo cáo ca trực..."
                    value={bugReport.title}
                    onChange={(e) => setBugReport({ ...bugReport, title: e.target.value })}
                    className="h-12 border-slate-200 focus:border-slate-900"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Mức độ nghiêm trọng</label>
                  <div className="grid grid-cols-3 gap-3">
                    {['LOW', 'MEDIUM', 'CRITICAL'].map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setBugReport({ ...bugReport, severity: sev })}
                        className={cn(
                          "py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all",
                          bugReport.severity === sev 
                            ? "bg-slate-900 text-white border-slate-900 shadow-lg" 
                            : "bg-white text-slate-400 border-slate-100 hover:border-slate-200"
                        )}
                      >
                        {sev === 'LOW' ? 'Thường' : sev === 'MEDIUM' ? 'Cao' : 'Khẩn cấp'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Chi tiết lỗi</label>
                  <textarea 
                    rows={4}
                    placeholder="Mô tả chi tiết các bước gây ra lỗi..."
                    className="w-full bg-slate-50 border-slate-200 rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-slate-200 transition-all outline-none text-slate-900 placeholder:text-slate-400"
                    value={bugReport.description}
                    onChange={(e) => setBugReport({ ...bugReport, description: e.target.value })}
                  />
                </div>

                <SCMDButton 
                  type="submit"
                  disabled={isReportingBug}
                  className="w-full h-14 bg-slate-900 text-white hover:bg-slate-800 rounded-2xl shadow-xl shadow-slate-900/20"
                >
                  <div className="flex items-center justify-center gap-3">
                    {isReportingBug ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Zap size={18} />
                    )}
                    <span className="font-black text-sm uppercase tracking-widest">Gửi báo cáo lỗi</span>
                  </div>
                </SCMDButton>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </AnimatePresence>
    </div>
    </>
  );
};
