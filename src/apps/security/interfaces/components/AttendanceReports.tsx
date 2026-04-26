import React, { useState, useMemo, useEffect } from 'react';
import { Download, Calendar, Clock, AlertTriangle, FileText, Users, ShieldAlert, LogIn, LogOut, BrainCircuit, TrendingUp, CheckCircle2, Zap, BarChart } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { apiFetch } from '../../../../lib/api';

interface AttendanceLog {
  id: string;
  tenantId: string;
  staffId: string;
  location?: { lat: number; lon: number };
  type: string;
  createdAt: string;
  isValid: boolean;
  staff?: { fullName: string; username: string };
}

interface StrategyInsight {
  summary: string;
  fraudRiskScore: number;
  fraudDetails: string[];
  efficiencyScore: number;
  topPerformers: string[];
  criticalIssues: string[];
  recommendations: string[];
}

interface AttendanceReportsProps {
  logs: AttendanceLog[];
}

export const AttendanceReports: React.FC<AttendanceReportsProps> = ({ logs }) => {
  const [reportType, setReportType] = useState<'shift' | 'daily' | 'weekly' | 'monthly'>('daily');
  const [selectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [aiInsights, setAiInsights] = useState<StrategyInsight | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);

  // Fetch AI Insights when on Monthly view
  useEffect(() => {
    if (reportType === 'monthly') {
      const fetchInsights = async () => {
        setIsLoadingAi(true);
        try {
          const month = selectedDate?.substring(0, 7) || new Date().toISOString().substring(0, 7);
          const data = await apiFetch(`/api/reports/smart-monthly?month=${month}`);
          setAiInsights(data);
        } catch (err) {
          console.error('Failed to fetch AI insights:', err);
        } finally {
          setIsLoadingAi(false);
        }
      };
      fetchInsights();
    }
  }, [reportType, selectedDate]);

  // Process logs to calculate anomalies (e.g., missing check-out, overtime, missing guards, LIVENESS)
  const processedData = useMemo(() => {
    // Group by staff and date
    const grouped: Record<string, Record<string, AttendanceLog[]>> = {};
    (logs || []).forEach(log => {
      try {
        const date = new Date(log.createdAt).toISOString().split('T')[0];
        if (!date) return;
        
        if (!grouped[date]) {
          grouped[date] = {};
        }
        
        const dayGroup = grouped[date];
        if (dayGroup) {
          const staffId = log.staff?.fullName || log.staffId;
          if (!dayGroup[staffId]) {
            dayGroup[staffId] = [];
          }
          dayGroup[staffId]?.push(log);
        }
      } catch (e) {
        console.error('Invalid timestamp in log:', log);
      }
    });

    const anomalies: any[] = [];
    const reports: any[] = [];

    Object.keys(grouped).forEach(date => {
      const dateLogs = grouped[date] ?? {};
      
      Object.keys(dateLogs).forEach(staffId => {
        const staffLogsRaw = dateLogs[staffId] ?? [];
        const staffLogs = [...staffLogsRaw].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        
        let checkInCount = 0;
        let livenessCount = 0;
        let checkoutCount = 0;
        
        for (let i = 0; i < staffLogs.length; i++) {
          const log = staffLogs[i];
          if (!log) continue;
          if (log.type === 'check-in') checkInCount++;
          if (log.type === 'LIVENESS') livenessCount++;
          if (log.type === 'check-out') checkoutCount++;
        }

        reports.push({
          date,
          staffId,
          checkInCount,
          checkOutCount: checkoutCount,
          livenessCount,
          totalLogs: staffLogs.length,
          lastActivity: staffLogs[staffLogs.length - 1]?.createdAt,
          logs: staffLogs
        });
      });
    });

    return { anomalies, reports };
  }, [logs]);

  const handleExportPDF = () => {
    window.print();
  };

  const filteredReports = processedData.reports.filter(r => {
    if (reportType === 'weekly') {
      const rDate = new Date(r.date || '').getTime();
      const sDate = new Date(selectedDate || '').getTime();
      return rDate <= sDate && rDate > sDate - 7 * 24 * 60 * 60 * 1000;
    }
    if (reportType === 'monthly') {
      const rMonth = r.date?.substring(0, 7);
      const sMonth = selectedDate?.substring(0, 7);
      return rMonth === sMonth;
    }
    return r.date === selectedDate;
  });
  
  const filteredAnomalies = processedData.anomalies.filter(a => {
    if (reportType === 'weekly') {
      const aDate = new Date(a.date || '').getTime();
      const sDate = new Date(selectedDate || '').getTime();
      return aDate <= sDate && aDate > sDate - 7 * 24 * 60 * 60 * 1000;
    }
    if (reportType === 'monthly') {
      const aMonth = a.date?.substring(0, 7);
      const sMonth = selectedDate?.substring(0, 7);
      return aMonth === sMonth;
    }
    return a.date === selectedDate;
  });

  const totalActivations = filteredReports.reduce((sum, r) => sum + r.totalLogs, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white p-5 rounded-[32px] border border-slate-200 shadow-sm">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-2xl overflow-x-auto no-scrollbar">
          {(['shift', 'daily', 'weekly', 'monthly'] as const).map((type) => (
            <button 
              key={type}
              id={`report-tab-${type}`}
              onClick={() => setReportType(type)}
              className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${reportType === type ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-500 hover:text-slate-900'}`}
            >
              {type === 'shift' ? 'Theo ca' : type === 'daily' ? 'Theo ngày' : type === 'weekly' ? 'Theo tuần' : 'Theo tháng'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <input 
              type="text" 
              readOnly
              value={selectedDate}
              className="pl-4 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-bold text-slate-400 w-48 focus:outline-none"
            />
            <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
          </div>
          <button 
            id="export-pdf-btn"
            onClick={handleExportPDF} 
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white px-8 py-3 rounded-2xl font-black text-sm transition-all shadow-xl shadow-blue-500/20"
          >
            <Download size={18} /> Xuất PDF
          </button>
        </div>
      </div>

      {/* AI Smart Monthly Insights */}
      {reportType === 'monthly' && (
        <div id="ai-smart-insights-section" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm flex flex-col h-[400px]">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight">Biểu đồ hoạt động theo tháng</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Lượng tương tác quét QR & Điểm danh</p>
                </div>
                <div className="bg-emerald-50 text-emerald-600 p-2 rounded-xl">
                  <BarChart size={20} />
                </div>
              </div>
              <div className="flex-1 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={filteredReports.map(r => ({ name: r.date.split('-')[2], count: r.totalLogs }))}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 800 }}
                    />
                    <Area type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={4} fillOpacity={1} fill="url(#colorCount)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm flex flex-col justify-between">
               <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight mb-1">Tình trạng Tuân thủ</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-6">SLA Compliance Rate</p>
                  
                  <div className="relative w-48 h-48 mx-auto mb-8">
                    <svg className="w-full h-full" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#f1f5f9" strokeWidth="10" />
                      <circle 
                        cx="50" 
                        cy="50" 
                        r="45" 
                        fill="none" 
                        stroke="#10b981" 
                        strokeWidth="10" 
                        strokeDasharray={`${(aiInsights?.efficiencyScore || 85) * 2.82}, 282`}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-4xl font-black text-slate-900">{aiInsights?.efficiencyScore || 85}%</span>
                      <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest">SLA Score</span>
                    </div>
                  </div>
               </div>

               <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-bold">Mục tiêu SLA:</span>
                    <span className="text-slate-900 font-black">95%</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-bold">Độ lệch:</span>
                    <span className="text-red-500 font-black">-{95 - (aiInsights?.efficiencyScore || 85)}%</span>
                  </div>
                  <button className="w-full py-4 bg-slate-950 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-900 transition-all">
                    Xem chi tiết SLA
                  </button>
               </div>
            </div>
          </div>

          <div className="bg-slate-900 text-white p-8 rounded-[40px] shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-12 opacity-10 group-hover:scale-110 transition-transform">
              <BrainCircuit size={120} />
            </div>
            
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-blue-500 p-2 rounded-lg">
                  <BrainCircuit size={24} className="text-white" />
                </div>
                <h2 className="text-2xl font-black tracking-tight">AI Strategic Insights - Tháng {selectedDate?.substring(0, 7)}</h2>
              </div>

              {isLoadingAi ? (
                <div className="flex flex-col items-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mb-4"></div>
                  <p className="font-bold text-slate-400">The Watcher đang phân tích dữ liệu...</p>
                </div>
              ) : aiInsights ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                  <div className="space-y-6">
                    <p className="text-lg leading-relaxed text-slate-300 ">"{aiInsights.summary}"</p>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/5 border border-white/10 p-5 rounded-2xl">
                        <div className="flex items-center gap-2 mb-2 text-red-400">
                          <ShieldAlert size={16} />
                          <span className="text-[10px] font-black uppercase tracking-wider">Rủi ro gian lận</span>
                        </div>
                        <div className="text-3xl font-black text-white">{aiInsights.fraudRiskScore}%</div>
                      </div>
                      <div className="bg-white/5 border border-white/10 p-5 rounded-2xl">
                        <div className="flex items-center gap-2 mb-2 text-emerald-400">
                          <TrendingUp size={16} />
                          <span className="text-[10px] font-black uppercase tracking-wider">Hiệu quả vận hành</span>
                        </div>
                        <div className="text-3xl font-black text-white">{aiInsights.efficiencyScore}%</div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">Vấn đề trọng yếu</h4>
                      {aiInsights.criticalIssues.map((issue, idx) => (
                        <div key={idx} className="flex items-center gap-3 text-sm font-bold text-red-200">
                          <AlertTriangle size={16} className="text-red-500 shrink-0" />
                          {issue}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="bg-blue-500/10 border border-blue-500/20 p-6 rounded-[32px]">
                      <h4 className="text-xs font-black uppercase tracking-widest text-blue-400 mb-4 flex items-center gap-2">
                        <CheckCircle2 size={16} /> Lộ trình đề xuất giải quyết nỗi đau
                      </h4>
                      <ul className="space-y-3">
                        {aiInsights.recommendations.map((rec, idx) => (
                          <li key={idx} className="flex gap-3 text-sm text-slate-200 font-medium leading-relaxed">
                            <Zap size={14} className="text-blue-500 shrink-0 mt-1" />
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>
                    
                    <div className="flex gap-4 items-center">
                       <span className="text-xs font-black uppercase tracking-widest text-slate-500">Top nhân sự:</span>
                       <div className="flex -space-x-1">
                         {aiInsights.topPerformers.map((p, idx) => (
                           <div key={idx} className="w-10 h-10 rounded-full bg-slate-800 border-2 border-slate-900 flex items-center justify-center text-[10px] font-black text-blue-400" title={p}>
                             {p.slice(0, 1)}
                           </div>
                         ))}
                       </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">Không có dữ liệu phân tích AI hỗ trợ.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div id="stat-total-attendance" className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-6 group">
          <div className="w-20 h-20 bg-emerald-50 rounded-[28px] flex items-center justify-center text-emerald-500">
            <Clock size={36} />
          </div>
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Tổng điểm danh</p>
            <p className="text-4xl font-black text-slate-900 tracking-tight">{totalActivations} <span className="text-sm font-bold text-slate-400">lượt</span></p>
          </div>
        </div>
        <div id="stat-active-staff" className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-6 group">
          <div className="w-20 h-20 bg-blue-50 rounded-[28px] flex items-center justify-center text-blue-500">
            <Users size={36} />
          </div>
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Nhân sự tham gia</p>
            <p className="text-4xl font-black text-slate-900 tracking-tight">{new Set(filteredReports.map(r => r.staffId)).size} <span className="text-sm font-bold text-slate-400">người</span></p>
          </div>
        </div>
        <div id="stat-total-anomalies" className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-6 group">
          <div className="w-20 h-20 bg-red-50 rounded-[28px] flex items-center justify-center text-red-500">
            <ShieldAlert size={36} strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Bất thường</p>
            <p className="text-4xl font-black text-slate-900 tracking-tight">{filteredAnomalies.length} <span className="text-sm font-bold text-slate-400">vụ</span></p>
          </div>
        </div>
      </div>

      {/* Anomalies Alert */}
      {filteredAnomalies.length > 0 && (
        <div id="anomalies-container" className="bg-red-50 border border-red-100 p-6 rounded-2xl">
          <div className="flex items-center gap-3 mb-4">
            <AlertTriangle className="text-red-500" size={24} />
            <h3 className="text-lg font-bold text-red-900">Cảnh báo bất thường ({filteredAnomalies.length})</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAnomalies.map((anomaly, idx) => (
              <div key={idx} className="bg-white p-4 rounded-xl border border-red-100 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-bold px-2 py-1 bg-red-100 text-red-700 rounded-lg">{anomaly.type}</span>
                  <span className="text-xs text-slate-500 font-medium">{anomaly.date}</span>
                </div>
                <p className="font-bold text-slate-900 mb-1">NV: {anomaly.staffId}</p>
                <p className="text-sm text-slate-600">{anomaly.details || 'Không có chi tiết'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report Table */}
      <div id="attendance-detail-table" className="bg-white rounded-[40px] border border-slate-200 shadow-2xl overflow-hidden">
        <div className="p-8 border-b border-slate-100 bg-white">
          <h3 className="text-xl font-black text-slate-900 flex items-center gap-3">
            <FileText size={24} className="text-emerald-500" />
            Chi tiết chấm công {reportType === 'daily' ? 'theo ngày' : reportType === 'shift' ? 'theo ca' : reportType === 'weekly' ? 'theo tuần' : 'theo tháng'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                <th className="px-10 py-8">Ngày</th>
                <th className="px-10 py-8">Nhân viên</th>
                <th className="px-10 py-8">Tổng giờ</th>
                <th className="px-10 py-8">Chi tiết Check-in/out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReports.map((report, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-10 py-8 text-sm font-bold text-slate-900">{report.date}</td>
                  <td className="px-10 py-8">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-600 border border-slate-200 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                        {report.staffId.slice(-2)}
                      </div>
                      <span className="text-sm font-black text-slate-900">{report.staffId}</span>
                    </div>
                  </td>
                  <td className="px-10 py-8">
                    <span className="text-sm font-black text-slate-900">
                      Check In: {report.checkInCount} / Liveness: {report.livenessCount} / Check Out: {report.checkOutCount}
                    </span>
                  </td>
                  <td className="px-10 py-8">
                    <div className="flex flex-wrap gap-2">
                       {report.logs.map((log: any, i: number) => (
                        <span key={i} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${
                          log.type === 'check-in' ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' : 
                          log.type === 'check-out' ? 'bg-slate-100 text-slate-600 border border-slate-200' : 
                          'bg-blue-500/10 text-blue-600 border border-blue-500/20'
                        }`}>
                          {log.type === 'check-in' ? <LogIn size={12} /> : log.type === 'check-out' ? <LogOut size={12} /> : <AlertTriangle size={12} />}
                          {log.type === 'LIVENESS' ? 'Báo thức' : log.type} - {new Date(log.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredReports.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-10 py-32 text-center text-slate-400 font-bold text-lg">
                    Không có dữ liệu chấm công cho thời gian này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
