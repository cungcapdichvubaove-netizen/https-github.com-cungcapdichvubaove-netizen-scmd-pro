import React, { useState, useEffect } from 'react';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area
} from 'recharts';
import { 
  Shield, AlertTriangle, CheckCircle2, History, Plus, Gavel, Info, Loader2, Sparkles, BrainCircuit
} from 'lucide-react';
import { motion } from 'motion/react';
import { apiFetch } from '../../../../lib/api';
import { cn } from '../../../../lib/utils';
import { SCMDButton } from '../../../common/interfaces/components/SCMDButton';
import { SCMDCard } from '../../../common/interfaces/components/SCMDCard';

interface PerformanceData {
  metrics: {
    period: string;
    trustScore: number;
    attendanceRate: number;
    missedPoints: number;
    sosCount: number;
  }[];
  disciplinaryActions: {
    id: string;
    type: string;
    description: string;
    severity: string;
    evidenceUris: string[];
    actionTaken?: string;
    occurredAt: string;
  }[];
  summary: {
    patrolCount: number;
    sosCountRecent: number;
    currentTrustScore: number;
    attendanceRate: number;
  };
}

export const StaffPerformancePortfolio: React.FC<{ staffId: string; staffName: string }> = ({ staffId, staffName }) => {
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddDisciplinary, setShowAddDisciplinary] = useState(false);
  const [newAction, setNewAction] = useState({
    type: 'LATE',
    description: '',
    severity: 'LOW',
    actionTaken: '',
    occurredAt: new Date().toISOString().split('T')[0],
    evidenceUris: [] as string[]
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchPerformance();
  }, [staffId]);

  const fetchPerformance = async () => {
    setLoading(true);
    try {
      const result = await apiFetch<PerformanceData>(`/api/tenant/staff/${staffId}/performance`);
      setData(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDisciplinary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/api/tenant/staff/${staffId}/disciplinary`, {
        method: 'POST',
        body: JSON.stringify(newAction)
      });
      setShowAddDisciplinary(false);
      setNewAction({ 
        type: 'LATE', 
        description: '', 
        severity: 'LOW', 
        actionTaken: '',
        occurredAt: new Date().toISOString().split('T')[0],
        evidenceUris: [] as string[]
      });
      fetchPerformance();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-12 min-h-[300px]">
      <Loader2 className="animate-spin text-scmd-cyber mb-4" size={32} />
      <p className="text-slate-500 font-black tracking-widest text-xs">TRUY XUẤT BẰNG CHỨNG SỐ...</p>
    </div>
  );

  if (!data) return <div className="p-12 text-center text-slate-500 font-bold">Lỗi tải dữ liệu hồ sơ.</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SCMDCard className="p-4 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Tin cậy hiện tại</p>
          <div className="flex items-center gap-2">
            <Shield className={cn("w-5 h-5", data.summary.currentTrustScore > 90 ? "text-emerald-400" : "text-amber-400")} />
            <span className="text-2xl font-black text-white">{data.summary.currentTrustScore}%</span>
          </div>
        </SCMDCard>
        <SCMDCard className="p-4 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Đúng ca (30d)</p>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-scmd-cyber" />
            <span className="text-2xl font-black text-white">{data.summary.attendanceRate}%</span>
          </div>
        </SCMDCard>
        <SCMDCard className="p-4 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Tuần tra (30d)</p>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-400" />
            <span className="text-2xl font-black text-white">{data.summary.patrolCount}</span>
          </div>
        </SCMDCard>
        <SCMDCard className="p-4 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Cảnh báo SOS</p>
          <div className="flex items-center gap-2">
            <AlertTriangle className={cn("w-5 h-5", data.summary.sosCountRecent > 0 ? "text-red-400" : "text-slate-600")} />
            <span className="text-2xl font-black text-white">{data.summary.sosCountRecent}</span>
          </div>
        </SCMDCard>
      </div>

      {/* Trust Score History Chart */}
      <SCMDCard className="p-6 bg-slate-900/50 border-slate-800">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h4 className="text-sm font-black text-white uppercase tracking-widest">Lịch sử tin cậy (6 tháng)</h4>
            <div className="flex items-center gap-2 mt-1">
              <BrainCircuit size={10} className="text-scmd-cyber" />
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">
                Phân tích bởi Watcher AI™ • Digital Source of Truth
              </p>
            </div>
          </div>
          <Sparkles className="text-scmd-cyber animate-pulse" size={16} />
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={[...data.metrics].reverse()}>
              <defs>
                <linearGradient id="colorTrust" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1A2133" vertical={false} />
              <XAxis 
                dataKey="period" 
                stroke="#475569" 
                fontSize={10} 
                fontWeight="bold"
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                stroke="#475569" 
                fontSize={10} 
                fontWeight="bold"
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0D1324', border: '1px solid #1A2133', borderRadius: '12px', fontSize: '12px' }}
                itemStyle={{ fontWeight: 'bold', fontSize: '12px' }}
                cursor={{ stroke: '#1A2133', strokeWidth: 1 }}
              />
              <Area 
                type="monotone" 
                dataKey="trustScore" 
                stroke="#2563EB" 
                fillOpacity={1} 
                fill="url(#colorTrust)" 
                strokeWidth={3}
                name="Điểm tin cậy"
                animationDuration={1500}
              />
              <Area 
                type="monotone" 
                dataKey="attendanceRate" 
                stroke="#818cf8" 
                fill="transparent" 
                strokeWidth={2}
                name="Tỉ lệ đúng ca"
                strokeDasharray="5 5"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </SCMDCard>

      {/* Disciplinary Actions & Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <SCMDCard className="p-6 bg-slate-900/50 border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <h4 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
              <Gavel size={18} className="text-amber-400" /> Hồ sơ vi phạm & Kỷ luật
            </h4>
            <button 
              onClick={() => setShowAddDisciplinary(true)}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl transition-all text-emerald-400 shadow-sm"
              title="Ghi nhận vi phạm"
            >
              <Plus size={16} />
            </button>
          </div>

          <div className="space-y-4 max-h-[400px] overflow-y-auto no-scrollbar">
            {data.disciplinaryActions.length === 0 ? (
              <div className="p-10 text-center bg-emerald-500/5 rounded-[32px] border border-emerald-500/10">
                <CheckCircle2 className="mx-auto text-emerald-500 mb-3" size={32} />
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Sạch hồ sơ vi phạm</p>
                <p className="text-[9px] text-slate-500 font-bold mt-2 uppercase">Không có dữ liệu tiêu cực cho {staffName}</p>
              </div>
            ) : (
              data.disciplinaryActions.map(action => (
                <div key={action.id} className="p-5 bg-slate-800/40 rounded-3xl border border-slate-700/50 group hover:border-slate-500 transition-all">
                  <div className="flex justify-between items-start mb-3">
                    <span className={cn(
                      "text-[9px] font-black px-2.5 py-1 rounded-lg uppercase tracking-widest border",
                      action.severity === 'HIGH' 
                        ? "bg-red-500/10 text-red-500 border-red-500/20" 
                        : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                    )}>
                      {action.type}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-500">
                      {new Date(action.occurredAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 font-bold mb-4 leading-relaxed">{action.description}</p>
                  
                  {action.actionTaken && (
                    <div className="flex items-start gap-2 p-3 bg-slate-900/50 rounded-2xl border border-slate-700/30 mb-3">
                      <Info size={14} className="text-scmd-cyber shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-0.5">Xử lý đã thực hiện</p>
                        <p className="text-[11px] font-bold text-indigo-300">{action.actionTaken}</p>
                      </div>
                    </div>
                  )}

                  {action.evidenceUris.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {action.evidenceUris.map((uri, i) => (
                        <div key={i} className="w-14 h-14 bg-slate-700 rounded-xl overflow-hidden border border-white/5 cursor-pointer hover:scale-110 transition-transform shadow-md">
                           <img src={uri} alt="Evidence" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </SCMDCard>

        {/* Attendance Evidence & Performance Matrix */}
        <SCMDCard className="p-6 bg-slate-900/50 border-slate-800 flex flex-col">
           <h4 className="text-sm font-black text-white uppercase tracking-widest mb-8 flex items-center gap-2">
            <Sparkles size={18} className="text-scmd-cyber" /> Ma trận bằng chứng số
          </h4>
          <div className="space-y-6 flex-1">
            <div className="p-5 bg-slate-800/40 rounded-3xl border border-white/5">
              <div className="flex justify-between items-end mb-4">
                <div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Hiệu suất tuần tra</p>
                  <p className="text-2xl font-black text-white mt-1">{data.summary.attendanceRate}%</p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] font-bold text-scmd-cyber uppercase tracking-widest">ĐANG CẢI THIỆN</p>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter mt-1">Dựa trên {data.summary.patrolCount} lượt</p>
                </div>
              </div>
              <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-white/5">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${data.summary.attendanceRate}%` }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  className="h-full bg-scmd-cyber rounded-full relative"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
                </motion.div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-slate-800/40 rounded-3xl border border-white/5">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Phản ứng SOS</p>
                <p className="text-xl font-black text-white ">4.5 <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">m</span></p>
                <div className="mt-2 flex items-center gap-1 text-[9px] font-bold text-emerald-400">
                  <CheckCircle2 size={10} /> ĐẠT CHUẨN SLA
                </div>
              </div>
              <div className="p-5 bg-slate-800/40 rounded-3xl border border-white/5">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Báo cáo bất thường</p>
                <p className="text-xl font-black text-white">{data.disciplinaryActions.length}</p>
                <div className="mt-2 flex items-center gap-1 text-[9px] font-bold text-amber-400">
                  <AlertTriangle size={10} /> CẦN QUAN SÁT
                </div>
              </div>
            </div>

            <div className="p-6 bg-indigo-500/10 rounded-[32px] border border-indigo-500/20 mt-auto">
               <div className="flex items-center gap-2 mb-3">
                 <Shield className="text-indigo-400" size={16} />
                 <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Kết luận của Giám đốc An ninh</p>
               </div>
               <p className="text-[11px] font-bold text-indigo-200 leading-relaxed text-center px-4 ">
                 "{data.summary.currentTrustScore > 90 
                    ? `Nhân viên ${staffName} có chỉ số tin cậy vượt trội. Khuyến khích xếp loại TỐT và xem xét khen thưởng quý.` 
                    : `Nhân viên ${staffName} cần cải thiện tính kỷ luật và giảm tỉ lệ bỏ điểm tuần tra.`}"
               </p>
            </div>
          </div>
        </SCMDCard>
      </div>

      {/* Add Disciplinary Modal */}
      {showAddDisciplinary && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-md bg-white rounded-[48px] p-10 shadow-huge overflow-hidden relative"
          >
            <div className="absolute top-0 right-0 p-8">
              <button 
                onClick={() => setShowAddDisciplinary(false)} 
                className="w-10 h-10 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded-full text-slate-900 transition-all"
              >
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            
            <h3 className="text-3xl font-black text-slate-900 uppercase tracking-tighter mb-2">Ghi nhận vi phạm</h3>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-10">Tạo bằng chứng số cho hồ sơ nhân sự</p>
            
            <form onSubmit={handleAddDisciplinary} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-4">Loại vi phạm</label>
                <select 
                   value={newAction.type}
                   onChange={e => setNewAction({...newAction, type: e.target.value})}
                   className="w-full p-5 bg-slate-50 border border-slate-100 rounded-3xl font-bold text-slate-900 appearance-none focus:ring-4 focus:ring-scmd-cyber/10 outline-none"
                >
                  <option value="LATE">Đi trễ / Về sớm</option>
                  <option value="ABANDON">Bỏ điểm trực / Ngủ trong ca</option>
                  <option value="UNIFORM">Sai quy định tác phong / Đồng phục</option>
                  <option value="BEHAVIOR">Thái độ không chuẩn mực</option>
                  <option value="OTHER">Vi phạm khác</option>
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-4">Mô tả sự việc</label>
                <textarea 
                  required
                  value={newAction.description}
                  onChange={e => setNewAction({...newAction, description: e.target.value})}
                  className="w-full p-6 bg-slate-50 border border-slate-100 rounded-[32px] h-32 font-bold text-slate-900 focus:ring-4 focus:ring-scmd-cyber/10 outline-none text-sm"
                  placeholder="Mô tả cụ thể hành vi vi phạm..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-4">Mức độ</label>
                  <select 
                    value={newAction.severity}
                    onChange={e => setNewAction({...newAction, severity: e.target.value})}
                    className="w-full p-5 bg-slate-50 border border-slate-100 rounded-3xl font-bold text-slate-900 appearance-none focus:ring-4 focus:ring-scmd-cyber/10 outline-none"
                  >
                    <option value="LOW">NHẸ (Nhắc nhở)</option>
                    <option value="MEDIUM">TRUNG BÌNH</option>
                    <option value="HIGH">NGHIÊM TRỌNG</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-4">Ngày xảy ra</label>
                  <input 
                    type="date"
                    value={newAction.occurredAt}
                    onChange={e => setNewAction({...newAction, occurredAt: e.target.value})}
                    className="w-full p-5 bg-slate-50 border border-slate-100 rounded-3xl font-bold text-slate-900 focus:ring-4 focus:ring-scmd-cyber/10 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-4">Hình thức xử lý</label>
                <input 
                  type="text"
                  value={newAction.actionTaken}
                  onChange={e => setNewAction({...newAction, actionTaken: e.target.value})}
                  className="w-full p-5 bg-slate-50 border border-slate-100 rounded-3xl font-bold text-slate-900 focus:ring-4 focus:ring-scmd-cyber/10 outline-none"
                  placeholder="Kỷ luật / Trừ lương..."
                />
              </div>

              <div className="space-y-4">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-4">Bằng chứng hình ảnh</label>
                <div className="flex gap-2 flex-wrap ml-2">
                  {newAction.evidenceUris.map((uri, idx) => (
                    <div key={idx} className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 relative group">
                      <img src={uri} className="w-full h-full object-cover" />
                      <button 
                        type="button"
                        onClick={() => {
                          const newUris = [...newAction.evidenceUris];
                          newUris.splice(idx, 1);
                          setNewAction({...newAction, evidenceUris: newUris});
                        }}
                        className="absolute inset-0 bg-red-500/80 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                      >
                        <Plus className="rotate-45 text-white" size={20} />
                      </button>
                    </div>
                  ))}
                  <button 
                    type="button"
                    onClick={() => {
                      const mockUri = `https://images.unsplash.com/photo-1590044591223-1ce82987a052?q=80&w=400&h=400&auto=format&fit=crop`;
                      setNewAction({...newAction, evidenceUris: [...newAction.evidenceUris, mockUri]});
                    }}
                    className="w-16 h-16 rounded-2xl border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-400 hover:text-scmd-cyber hover:border-scmd-cyber transition-all"
                  >
                    <Plus size={24} />
                  </button>
                </div>
              </div>

              <SCMDButton 
                type="submit" 
                disabled={submitting}
                className="w-full h-18 bg-scmd-navy text-white font-black rounded-3xl shadow-huge mt-4 flex items-center justify-center gap-3"
              >
                {submitting ? <Loader2 className="animate-spin" /> : <Shield size={20} />}
                GHI HỒ SƠ SỐ NGAY
              </SCMDButton>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
