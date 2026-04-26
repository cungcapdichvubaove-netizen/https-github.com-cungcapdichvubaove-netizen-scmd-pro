import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldAlert, User, CheckCircle2, Grid, List,
  Search, ArrowRight, Camera, 
  Loader2, Target, MapPin, 
  MessageSquare, UserPlus, ShieldCheck, Activity,
  Filter, Calendar, ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { apiFetch } from '../../../../lib/api';
import { cn } from '../../../../lib/utils';
import { SCMDButton } from '../../../common/interfaces/components/SCMDButton';
import { SCMDCard } from '../../../common/interfaces/components/SCMDCard';

interface Incident {
  id: string;
  type: string;
  severity: string;
  description: string;
  status: 'reported' | 'investigating' | 'resolved' | 'closed';
  imageUri?: string;
  location?: any;
  reportedAt: string;
  investigatingAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  resolutionNotes?: string;
  resolutionImages: string[];
  assignedToId?: string;
  reporter?: { fullName: string; role: string };
  assignee?: { fullName: string; role: string };
}

export const IncidentLifecycleManager: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // all, today, week, month
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [searchTerm, setSearchTerm] = useState('');
  const [assigningTo, setAssigningTo] = useState<string>('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [resolutionData, setResolutionData] = useState({ notes: '', images: [] as string[] });

  useEffect(() => {
    fetchIncidents();
    fetchStaff();
  }, []);

  const fetchIncidents = async () => {
    setLoading(true);
    try {
      const result = await apiFetch<Incident[]>('/api/tenant/incidents');
      setIncidents(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async () => {
    try {
      const result = await apiFetch<any[]>('/api/tenant/staff?role=supervisor,admin,tenant-admin');
      setStaff(result);
    } catch (err) {
      console.error(err);
    }
  };

  const mttrMinutes = useMemo(() => {
    const resolved = incidents.filter(i => i.resolvedAt && i.reportedAt);
    if (resolved.length === 0) return 0;
    const totalMinutes = resolved.reduce((acc, i) => {
      const diff = new Date(i.resolvedAt!).getTime() - new Date(i.reportedAt).getTime();
      return acc + (diff / 1000 / 60);
    }, 0);
    return Math.round(totalMinutes / resolved.length);
  }, [incidents]);

  const incidentsLast24h = useMemo(() => {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return incidents.filter(i => 
      i.status === 'closed' && 
      i.closedAt && 
      new Date(i.closedAt) >= twentyFourHoursAgo
    ).length;
  }, [incidents]);

  const handleAssign = async () => {
    if (!selectedIncident || !assigningTo) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/tenant/incidents/${selectedIncident.id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ staffId: assigningTo })
      });
      await fetchIncidents();
      setSelectedIncident(null);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (status: string) => {
    if (!selectedIncident) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/tenant/incidents/${selectedIncident.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ 
          status,
          resolutionNotes: resolutionData.notes,
          resolutionImages: resolutionData.images
        })
      });
      await fetchIncidents();
      setSelectedIncident(null);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredIncidents = useMemo(() => {
    return incidents
      .filter(i => {
        const matchesFilter = filter === 'all' || i.status === filter;
        
        // Severity mapping for normalizing
        const normSeverity = (i.severity || '').toLowerCase();
        const matchesSeverity = severityFilter === 'all' || 
                              (severityFilter === 'high' && (normSeverity === 'high' || normSeverity === 'cao' || normSeverity === 'khẩn cấp')) ||
                              (severityFilter === 'medium' && (normSeverity === 'medium' || normSeverity === 'trung bình')) ||
                              (severityFilter === 'low' && (normSeverity === 'low' || normSeverity === 'thấp'));

        const reportedDate = new Date(i.reportedAt);
        const now = new Date();
        const matchesDate = dateFilter === 'all' || (
          dateFilter === 'today' ? reportedDate.toDateString() === now.toDateString() :
          dateFilter === 'week' ? (now.getTime() - reportedDate.getTime()) <= 7 * 24 * 60 * 60 * 1000 :
          dateFilter === 'month' ? (now.getTime() - reportedDate.getTime()) <= 30 * 24 * 60 * 60 * 1000 : true
        );

        const matchesSearch = i.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              i.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
                              i.reporter?.fullName.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSeverity && matchesDate && matchesSearch;
      })
      .sort((a, b) => {
        const dateA = new Date(a.reportedAt).getTime();
        const dateB = new Date(b.reportedAt).getTime();
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
      });
  }, [incidents, filter, severityFilter, dateFilter, searchTerm, sortOrder]);

  return (
    <div className="space-y-8 pb-10">
      {/* Header & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <SCMDCard className="p-6 bg-slate-900/50 border-scmd-cyber/20">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">MTTR (Trung bình xử lý)</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white">{mttrMinutes}</span>
            <span className="text-xs font-bold text-scmd-cyber uppercase">Phút</span>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Activity size={12} className="text-emerald-400" />
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Hiệu suất mục tiêu: &lt; 30 Phút</p>
          </div>
        </SCMDCard>
        
        <SCMDCard className="p-6 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Đang xử lý</p>
          <span className="text-3xl font-black text-amber-400">
            {incidents.filter(i => ['reported', 'investigating'].includes(i.status)).length}
          </span>
        </SCMDCard>

        <SCMDCard className="p-6 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Khẩn cấp</p>
          <span className="text-3xl font-black text-red-500">
            {incidents.filter(i => i.severity === 'High' || i.severity === 'Cao' || i.severity === 'KHẨN CẤP').length}
          </span>
        </SCMDCard>

        <SCMDCard className="p-6 bg-slate-900/50 border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Hoàn thành (24h)</p>
          <span className="text-3xl font-black text-emerald-400">
            {incidentsLast24h}
          </span>
        </SCMDCard>
      </div>

      {/* Main List & Filters */}
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1 space-y-4">
          <div className="bg-slate-900/50 p-6 rounded-[32px] border border-slate-800 space-y-6">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex bg-slate-950/50 p-1 rounded-2xl border border-white/5">
                  {['all', 'reported', 'investigating', 'resolved', 'closed'].map(s => (
                    <button
                      key={s}
                      onClick={() => setFilter(s)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all whitespace-nowrap",
                        filter === s ? "bg-scmd-cyber text-slate-950 shadow-lg shadow-scmd-cyber/20" : "text-slate-500 hover:text-white"
                      )}
                    >
                      {s === 'all' ? 'Tất cả' : s === 'reported' ? 'Mới' : s === 'investigating' ? 'Đang xử lý' : s === 'resolved' ? 'Đã xử lý' : 'Đã đóng'}
                    </button>
                  ))}
                </div>

                <div className="flex bg-slate-950/50 p-1 rounded-xl border border-white/5">
                  <button 
                    onClick={() => setViewMode('list')}
                    className={cn(
                      "p-2 rounded-lg transition-all",
                      viewMode === 'list' ? "bg-slate-800 text-scmd-cyber" : "text-slate-600 hover:text-slate-400"
                    )}
                  >
                    <List size={16} />
                  </button>
                  <button 
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      "p-2 rounded-lg transition-all",
                      viewMode === 'grid' ? "bg-slate-800 text-scmd-cyber" : "text-slate-600 hover:text-slate-400"
                    )}
                  >
                    <Grid size={16} />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-slate-950/50 px-4 py-2 rounded-2xl border border-white/5 text-slate-500 hover:border-scmd-cyber/30 transition-all focus-within:border-scmd-cyber group w-full sm:w-64">
                <Search size={14} className="group-focus-within:text-scmd-cyber" />
                <input 
                  placeholder="Tìm kiếm sự cố..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-transparent border-none text-[11px] font-bold outline-none flex-1 text-white placeholder:text-slate-600 uppercase tracking-tight"
                />
              </div>
            </div>

            {/* Advanced Filters */}
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-4 border-t border-white/5">
               <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-[10px] font-black text-slate-600 uppercase tracking-widest">
                    <Filter size={10} /> Ưu tiên
                  </div>
                  <div className="flex gap-1">
                    {['all', 'high', 'medium', 'low'].map(sev => (
                      <button
                        key={sev}
                        onClick={() => setSeverityFilter(sev)}
                        className={cn(
                           "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase border transition-all",
                           severityFilter === sev 
                            ? "bg-slate-800 border-slate-600 text-white" 
                            : "bg-transparent border-slate-800/50 text-slate-600 hover:border-slate-700 hover:text-slate-400"
                        )}
                      >
                        {sev === 'all' ? 'Mọi mức độ' : sev === 'high' ? 'Khẩn' : sev === 'medium' ? 'Thường' : 'Thấp'}
                      </button>
                    ))}
                  </div>
               </div>

               <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-[10px] font-black text-slate-600 uppercase tracking-widest">
                    <Calendar size={10} /> Thời gian
                  </div>
                  <div className="flex gap-1">
                    {[
                      { id: 'all', label: 'Tất cả' },
                      { id: 'today', label: 'Hôm nay' },
                      { id: 'week', label: '7 ngày' },
                      { id: 'month', label: '30 ngày' }
                    ].map(d => (
                      <button
                        key={d.id}
                        onClick={() => setDateFilter(d.id)}
                        className={cn(
                           "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase border transition-all",
                           dateFilter === d.id 
                            ? "bg-slate-800 border-slate-600 text-white" 
                            : "bg-transparent border-slate-800/50 text-slate-600 hover:border-slate-700 hover:text-slate-400"
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
               </div>

               <div className="flex items-center gap-3">
                  <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">Sắp xếp</span>
                  <button
                    onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/50 border border-slate-800 rounded-lg text-[9px] font-black text-slate-400 uppercase hover:text-white hover:border-slate-600 transition-all"
                  >
                    {sortOrder === 'desc' ? 'Mới nhất' : 'Cũ nhất'}
                    <ChevronDown size={10} className={cn("transition-transform duration-300", sortOrder === 'asc' && "rotate-180")} />
                  </button>
               </div>
               
               {(filter !== 'all' || severityFilter !== 'all' || dateFilter !== 'all' || searchTerm) && (
                 <button
                    onClick={() => {
                      setFilter('all');
                      setSeverityFilter('all');
                      setDateFilter('all');
                      setSearchTerm('');
                    }}
                    className="ml-auto text-[9px] font-black text-scmd-cyber uppercase tracking-widest hover:underline decoration-scmd-cyber/30 underline-offset-4"
                 >
                    Đặt lại mặc định
                 </button>
               )}
            </div>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="flex flex-col items-center justify-center p-24 gap-4">
                <Loader2 className="animate-spin text-scmd-cyber w-8 h-8" />
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Đang tải dữ liệu thực tế...</p>
              </div>
            ) : filteredIncidents.length === 0 ? (
              <div className="text-center py-24 bg-slate-900/20 rounded-[32px] border-2 border-dashed border-slate-800">
                <ShieldAlert size={40} className="mx-auto mb-4 text-slate-800" />
                <p className="text-xs font-black text-slate-600 uppercase tracking-widest">Không tìm thấy sự cố nào khớp yêu cầu</p>
              </div>
            ) : (
              <div className="space-y-2">
                {viewMode === 'list' ? (
                  <>
                    {/* Header Row for "Table" look */}
                    <div className="flex items-center px-8 py-3 text-[9px] font-black text-slate-600 uppercase tracking-widest border-b border-slate-800">
                      <div className="w-12 text-center">Ưu tiên</div>
                      <div className="flex-1 ml-6">Thông tin sự cố / Phân loại</div>
                      <div className="w-32">Khu vực / Phân khu</div>
                      <div className="w-28">Người báo</div>
                      <div className="w-28 ml-2">Phụ trách</div>
                      <div className="w-28">Thời gian</div>
                      <div className="w-24 text-center">Trạng thái</div>
                      <div className="w-8"></div>
                    </div>

                    <div className="space-y-2 pt-2">
                      {filteredIncidents.map(incident => {
                        const normSeverity = (incident.severity || '').toLowerCase();
                        const isHigh = normSeverity === 'high' || normSeverity === 'cao' || normSeverity === 'khẩn cấp';
                        const isMedium = normSeverity === 'medium' || normSeverity === 'trung bình';
                        
                        return (
                          <SCMDCard 
                            key={incident.id}
                            onClick={() => setSelectedIncident(incident)}
                            className={cn(
                              "p-4 cursor-pointer transition-all border-slate-800 flex items-center hover:bg-slate-900/40 relative group",
                              selectedIncident?.id === incident.id ? "border-scmd-cyber bg-scmd-cyber/5 shadow-huge" : "hover:border-slate-600"
                            )}
                          >
                            <div className="w-12 flex justify-center">
                              <div className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                isHigh ? "bg-red-500/10 text-red-500 shadow-[0_0_15px_rgba(239,68,68,0.2)]" : 
                                isMedium ? "bg-amber-500/10 text-amber-500" :
                                "bg-slate-800 text-slate-500"
                              )}>
                                <ShieldAlert size={18} strokeWidth={isHigh ? 3 : 2} />
                              </div>
                            </div>

                            <div className="flex-1 ml-6 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className={cn(
                                  "text-[10px] font-black uppercase tracking-tight",
                                  isHigh ? "text-red-400" : "text-white"
                                )}>{incident.type}</span>
                                {incident.imageUri && <Camera size={10} className="text-scmd-cyber opacity-50" />}
                              </div>
                              <p className="text-[10px] text-slate-500 font-medium truncate pr-4">{incident.description}</p>
                            </div>

                            <div className="w-32 flex flex-col justify-center gap-0.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">Khu vực tòa A</span>
                              <span className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">Lầu 4 - GPS Match</span>
                            </div>

                            <div className="w-28 flex items-center gap-2">
                              <div className={cn(
                                "w-5 h-5 rounded-md flex items-center justify-center text-[8px] font-bold",
                                incident.reporter ? "bg-slate-800 text-slate-400" : "bg-slate-900 text-slate-700"
                              )}>
                                 {incident.reporter?.fullName.charAt(0) || '?'}
                              </div>
                              <span className={cn(
                                "text-[10px] font-black truncate uppercase leading-none",
                                incident.reporter ? "text-slate-400" : "text-slate-700 "
                              )}>
                                {incident.reporter?.fullName.split(' ').pop() || 'Hệ thống'}
                              </span>
                            </div>

                            <div className="w-28 ml-2 flex items-center gap-2">
                              {incident.assignee ? (
                                <>
                                  <div className="w-5 h-5 rounded-md bg-scmd-cyber/10 flex items-center justify-center text-[8px] font-bold text-scmd-cyber border border-scmd-cyber/20">
                                    {incident.assignee.fullName.charAt(0)}
                                  </div>
                                  <span className="text-[10px] font-black text-slate-400 truncate uppercase leading-none">
                                    {incident.assignee.fullName.split(' ').pop()}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <div className="w-5 h-5 rounded-md bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-slate-800">
                                    <UserPlus size={10} />
                                  </div>
                                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-tighter">Chờ xử lý</span>
                                </>
                              )}
                            </div>

                            <div className="w-28 flex flex-col justify-center gap-0.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">
                                {new Date(incident.reportedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">
                                {new Date(incident.reportedAt).toLocaleDateString('vi-VN')}
                              </span>
                            </div>

                            <div className="w-24 flex justify-center">
                              <span className={cn(
                                "text-[8px] font-black px-2 py-1 rounded-lg uppercase tracking-widest border",
                                incident.status === 'reported' ? "bg-blue-500/5 text-blue-400 border-blue-500/20" :
                                incident.status === 'investigating' ? "bg-amber-500/5 text-amber-400 border-amber-500/20" :
                                incident.status === 'resolved' ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/20" :
                                "bg-slate-900 text-slate-500 border-slate-800"
                              )}>
                                {incident.status === 'reported' ? 'Mới' : 
                                 incident.status === 'investigating' ? 'Đang xử lý' : 
                                 incident.status === 'resolved' ? 'Xong' : 'Đóng'}
                              </span>
                            </div>

                            <div className="w-8 flex justify-end">
                               <ArrowRight size={14} className={cn(
                                 "transition-all",
                                 selectedIncident?.id === incident.id ? "text-scmd-cyber translate-x-1" : "text-slate-800 group-hover:text-slate-500 group-hover:translate-x-1"
                               )} />
                            </div>
                          </SCMDCard>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 pt-4">
                    {filteredIncidents.map(incident => {
                      const normSeverity = (incident.severity || '').toLowerCase();
                      const isHigh = normSeverity === 'high' || normSeverity === 'cao' || normSeverity === 'khẩn cấp';
                      
                      return (
                        <SCMDCard 
                          key={incident.id}
                          onClick={() => setSelectedIncident(incident)}
                          className={cn(
                            "p-5 cursor-pointer transition-all border-slate-800 hover:bg-slate-900/40 relative group flex flex-col gap-4",
                            selectedIncident?.id === incident.id ? "border-scmd-cyber bg-scmd-cyber/5 shadow-huge ring-1 ring-scmd-cyber/50" : "hover:border-slate-600"
                          )}
                        >
                          <div className="flex justify-between items-start">
                            <div className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center",
                              isHigh ? "bg-red-500/10 text-red-500 shadow-[0_0_15px_rgba(239,68,68,0.2)]" : "bg-slate-800 text-slate-500"
                            )}>
                              <ShieldAlert size={20} strokeWidth={isHigh ? 3 : 2} />
                            </div>
                            <span className={cn(
                              "text-[8px] font-black px-2 py-1 rounded-lg uppercase tracking-widest border",
                              incident.status === 'reported' ? "bg-blue-500/5 text-blue-400 border-blue-500/20" :
                              incident.status === 'investigating' ? "bg-amber-500/5 text-amber-400 border-amber-500/20" :
                              incident.status === 'resolved' ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/20" :
                              "bg-slate-900 text-slate-500 border-slate-800"
                            )}>
                              {incident.status === 'reported' ? 'Mới' : 
                               incident.status === 'investigating' ? 'Xử lý' : 
                               incident.status === 'resolved' ? 'Xong' : 'Đóng'}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <h4 className={cn(
                              "text-xs font-black uppercase tracking-tight line-clamp-1",
                              isHigh ? "text-red-400" : "text-white"
                            )}>{incident.type}</h4>
                            <p className="text-[10px] text-slate-500 font-medium line-clamp-2 min-h-[30px]">{incident.description}</p>
                          </div>

                          <div className="flex items-center gap-4 pt-4 mt-auto border-t border-white/5">
                            <div className="flex-1 flex flex-col gap-0.5">
                              <span className="text-[9px] font-black text-slate-500 uppercase tracking-tighter">Báo cáo: {incident.reporter?.fullName.split(' ').pop() || 'Hệ thống'}</span>
                              <span className="text-[8px] font-bold text-slate-700 uppercase">{new Date(incident.reportedAt).toLocaleString('vi-VN')}</span>
                            </div>
                            <div className="flex -space-x-2">
                               <div className="w-6 h-6 rounded-lg bg-slate-800 border border-slate-900 flex items-center justify-center text-[8px] font-bold text-white uppercase ring-2 ring-slate-950">
                                 {incident.reporter?.fullName.charAt(0) || '?'}
                               </div>
                               {incident.assignee && (
                                 <div className="w-6 h-6 rounded-lg bg-scmd-cyber border border-slate-900 flex items-center justify-center text-[8px] font-bold text-slate-950 uppercase ring-2 ring-slate-950">
                                   {incident.assignee.fullName.charAt(0)}
                                 </div>
                               )}
                            </div>
                          </div>

                          <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                             <ArrowRight size={14} className="text-scmd-cyber" />
                          </div>
                        </SCMDCard>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Selected Details / Actions */}
        <div className="w-full lg:w-96 space-y-4">
          <AnimatePresence mode="wait">
            {selectedIncident ? (
              <motion.div
                key={selectedIncident.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="space-y-4"
              >
                <SCMDCard className="p-6 bg-slate-900 border-slate-800 shadow-huge overflow-hidden relative rounded-[32px]">
                  <div className="absolute top-0 right-0 p-4">
                     <button onClick={() => setSelectedIncident(null)} className="text-slate-600 hover:text-white transition-colors"><Target size={18} className="rotate-45" /></button>
                  </div>

                  <h3 className="text-lg font-black text-white uppercase tracking-tighter mb-4">Chi tiết sự cố</h3>
                  
                  <div className="space-y-6">
                    {/* Status Tracker */}
                    <div className="relative pb-4 pt-2">
                      <div className="absolute left-3 top-2 bottom-2 w-0.5 bg-slate-800" />
                      <div className="space-y-6">
                        {[
                          { label: 'Báo cáo', time: selectedIncident.reportedAt, active: true },
                          { label: 'Tiếp nhận', time: selectedIncident.investigatingAt, active: !!selectedIncident.investigatingAt },
                          { label: 'Đã xử lý', time: selectedIncident.resolvedAt, active: !!selectedIncident.resolvedAt },
                          { label: 'Đã đóng', time: selectedIncident.closedAt, active: !!selectedIncident.closedAt }
                        ].map((step, idx) => (
                          <div key={idx} className="relative pl-10">
                            <div className={cn(
                              "absolute left-1 w-4 h-4 rounded-full border-2 border-slate-900 z-10 transition-colors duration-500",
                              step.active ? "bg-scmd-cyber" : "bg-slate-800"
                            )} />
                            <p className={cn("text-[10px] font-black uppercase tracking-widest", step.active ? "text-white" : "text-slate-600")}>{step.label}</p>
                            {step.time && <p className="text-[10px] text-slate-500 font-bold">{new Date(step.time).toLocaleString('vi-VN')}</p>}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 bg-slate-950/50 rounded-2xl border border-white/5 space-y-3">
                       <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                          <MapPin size={12} className="text-scmd-cyber" /> Vị trí xác thực
                       </div>
                       <p className="text-[10px] text-slate-300 font-bold leading-relaxed">Khu vực tòa nhà A - Lầu 4<br/><span className="text-slate-600">(Dựa trên GPS & Checkpoint: CP-04)</span></p>
                       {selectedIncident.imageUri && (
                         <div className="relative group overflow-hidden rounded-xl mt-2">
                          <img src={selectedIncident.imageUri} className="w-full h-40 object-cover transition-transform duration-500 group-hover:scale-105" />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Camera size={20} className="text-white" />
                          </div>
                         </div>
                       )}
                    </div>

                    {/* Actions Panel */}
                    <div className="space-y-4 pt-4 border-t border-white/5">
                       {selectedIncident.status === 'reported' && (
                         <div className="space-y-4">
                            <div className="space-y-2">
                              <label className="text-[10px] font-black text-scmd-cyber uppercase tracking-widest block ml-1">Điều phối nhân sự</label>
                              <select 
                                className="w-full h-12 bg-slate-950 border border-white/5 rounded-2xl px-4 text-[11px] font-black text-white outline-none focus:border-scmd-cyber transition-all appearance-none uppercase tracking-tight"
                                value={assigningTo}
                                onChange={(e) => setAssigningTo(e.target.value)}
                              >
                                <option value="" className="bg-slate-900">Chọn cán bộ xử lý...</option>
                                {staff.map(s => (
                                  <option key={s.id} value={s.id} className="bg-slate-900">{s.fullName} - {s.role.toUpperCase()}</option>
                                ))}
                              </select>
                            </div>
                            <SCMDButton 
                              onClick={handleAssign}
                              disabled={!assigningTo || submitting}
                              isLoading={submitting}
                              className="w-full h-14 flex items-center justify-center gap-2 rounded-2xl"
                            >
                               {!submitting && <UserPlus size={18} />}
                               XÁC NHẬN ĐIỀU PHỐI
                            </SCMDButton>
                         </div>
                       )}

                       {selectedIncident.status === 'investigating' && (
                         <div className="space-y-4">
                            <div className="space-y-2">
                              <label className="text-[10px] font-black text-scmd-cyber uppercase tracking-widest block ml-1">Biên bản hiện trường</label>
                              <textarea 
                                className="w-full bg-slate-950 border border-white/5 rounded-2xl p-4 text-[11px] text-white outline-none min-h-[120px] focus:border-scmd-cyber transition-all placeholder:text-slate-700"
                                placeholder="Nhập chi tiết phương án xử lý và tình trạng hiện tại..."
                                value={resolutionData.notes}
                                onChange={(e) => setResolutionData({...resolutionData, notes: e.target.value})}
                              />
                            </div>
                            <div className="flex gap-3">
                               <button className="flex-1 h-14 bg-slate-800/50 border border-white/5 rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black text-slate-500 uppercase hover:text-white hover:bg-slate-800 transition-all">
                                  <Camera size={18} /> ẢNH
                               </button>
                               <SCMDButton 
                                onClick={() => handleUpdateStatus('resolved')}
                                disabled={!resolutionData.notes || submitting}
                                isLoading={submitting}
                                className="flex-[2] h-14 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 border-none transition-all active:scale-95"
                               >
                                  {!submitting && <ShieldCheck size={18} />}
                                  BÁO CÁO XONG
                               </SCMDButton>
                            </div>
                         </div>
                       )}

                       {selectedIncident.status === 'resolved' && (
                         <div className="space-y-4">
                           <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl mb-2">
                              <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Ghi chú xử lý:</p>
                              <p className="text-[10px] text-slate-400 font-medium ">"{selectedIncident.resolutionNotes || 'Không có ghi chú'}"</p>
                           </div>
                           <SCMDButton 
                             onClick={() => handleUpdateStatus('closed')}
                             disabled={submitting}
                             isLoading={submitting}
                             className="w-full h-16 bg-white text-slate-950 font-black rounded-[24px] flex items-center justify-center gap-3 hover:bg-slate-200 transition-all active:scale-95 shadow-2xl"
                           >
                              {!submitting && <CheckCircle2 size={24} />}
                              <div className="text-left">
                                <p className="text-[12px] leading-tight">NGHIỆM THU</p>
                                <p className="text-[8px] opacity-60 tracking-widest uppercase">Đóng hồ sơ sự cố</p>
                              </div>
                           </SCMDButton>
                         </div>
                       )}
                    </div>
                  </div>
                </SCMDCard>

                {selectedIncident.assignee && (
                   <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-4 p-4 bg-scmd-cyber/5 border border-scmd-cyber/20 rounded-[28px] group"
                   >
                      <div className="w-12 h-12 rounded-2xl bg-scmd-cyber flex items-center justify-center text-slate-950 shadow-lg shadow-scmd-cyber/20 transition-transform group-hover:rotate-6">
                         <User size={24} strokeWidth={2.5} />
                      </div>
                      <div>
                         <p className="text-[9px] font-black text-scmd-cyber uppercase tracking-[0.2em] leading-tight mb-0.5">Nhân sự phụ trách</p>
                         <p className="text-sm font-black text-white uppercase tracking-tight">{selectedIncident.assignee.fullName}</p>
                         <p className="text-[9px] font-bold text-slate-500 uppercase">{selectedIncident.assignee.role}</p>
                      </div>
                   </motion.div>
                )}
              </motion.div>
            ) : (
              <div className="h-[500px] flex flex-col items-center justify-center text-slate-700 bg-slate-900/40 rounded-[48px] border-2 border-dashed border-slate-800/50 p-8 text-center">
                 <div className="w-20 h-20 rounded-full bg-slate-800/50 flex items-center justify-center mb-6">
                   <MessageSquare size={32} className="opacity-20 animate-pulse" />
                 </div>
                 <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 max-w-[200px]">Chọn một bản ghi để bắt đầu phối hợp tác chiến</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
