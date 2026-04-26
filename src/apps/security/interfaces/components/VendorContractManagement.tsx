import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Plus, 
  Search, 
  FileText,
  TrendingUp,
  AlertTriangle,
  Target,
  Edit,
  Trash2,
  Phone,
  Mail,
  User,
  Briefcase,
  ShieldCheck,
  BarChart3
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../../lib/utils';
import { getAuthHeaders } from '../../../common/utils/auth';
import { Vendor, Contract, ComplianceScore } from '../../../../server/domain/entities';
import { VendorEvaluationReport } from './VendorEvaluationReport';

export const VendorContractManagement: React.FC = () => {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [complianceScores, setComplianceScores] = useState<ComplianceScore[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'vendors' | 'contracts' | 'performance'>('vendors');
  const [searchTerm, setSearchTerm] = useState('');
  const [evaluatingVendorId, setEvaluatingVendorId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [activeSubTab]);

  const loadData = async () => {
    try {
      const [vRes, cRes, sRes] = await Promise.all([
        fetch('/api/admin/vendors', { headers: getAuthHeaders() }),
        fetch('/api/admin/contracts', { headers: getAuthHeaders() }),
        fetch('/api/admin/compliance-scores', { headers: getAuthHeaders() })
      ]);

      if (vRes.ok && cRes.ok && sRes.ok) {
        const [vData, cData, sData] = await Promise.all([vRes.json(), cRes.json(), sRes.json()]);
        setVendors(vData);
        setContracts(cData);
        setComplianceScores(sData);
      }
    } catch (err) {
      console.error("Error loading vendor data:", err);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'suspended': return 'bg-red-500/10 text-red-400 border-red-500/20';
      case 'terminated': return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
      default: return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-slate-900/40 backdrop-blur-md p-8 rounded-[32px] border border-white/5 shadow-2xl">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-sky-500/10 rounded-3xl flex items-center justify-center text-sky-400 border border-sky-500/20 rotate-3 shadow-lg shadow-sky-500/5">
            <ShieldCheck size={32} />
          </div>
          <div>
            <h2 className="text-4xl font-black tracking-tighter text-white">Quản lý Nhà thầu & SLA</h2>
            <p className="text-slate-400 mt-1 font-medium  opacity-80 underline underline-offset-4 decoration-sky-500/30">Hệ thống giám sát chất lượng dựa trên dữ liệu & bằng chứng số.</p>
          </div>
        </div>
        <div className="flex bg-slate-950/50 p-1.5 rounded-2xl border border-white/5 self-end md:self-auto">
          {(['vendors', 'contracts', 'performance'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveSubTab(tab)}
              className={cn(
                "px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                activeSubTab === tab 
                  ? "bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20" 
                  : "text-slate-500 hover:text-slate-300"
              )}
            >
              {tab === 'vendors' ? 'Nhà thầu' : tab === 'contracts' ? 'Hợp đồng & SLA' : 'Xếp hạng & Đối soát'}
            </button>
          ))}
        </div>
      </header>

      {/* Stats Overview for Section */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: 'Tổng nhà thầu', value: vendors.length, icon: Building2, color: 'text-sky-400' },
          { label: 'Hợp đồng hiệu lực', value: contracts.filter(c => c.status === 'active').length, icon: FileText, color: 'text-emerald-400' },
          { label: 'SLA Compliance 🟢', value: '96.2%', icon: TrendingUp, color: 'text-sky-400' },
          { label: 'Vi phạm tháng này', value: '04', icon: AlertTriangle, color: 'text-amber-400' },
        ].map((stat, i) => (
          <div key={i} className="bg-slate-900/40 backdrop-blur-md border border-white/5 rounded-3xl p-6 shadow-xl hover:translate-y-[-2px] transition-all">
            <div className="flex items-center gap-4">
              <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center bg-white/5", stat.color)}>
                <stat.icon size={24} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">{stat.label}</p>
                <p className="text-2xl font-black text-white">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-slate-900/40 backdrop-blur-md border border-white/5 rounded-[32px] shadow-2xl overflow-hidden">
        <div className="p-8 border-b border-white/5 bg-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-600" size={18} />
            <input 
              type="text" 
              placeholder="Tra cứu nhà thầu, mã hợp đồng..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-14 pr-6 py-4 bg-slate-950/50 border border-white/10 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 text-white placeholder:text-slate-700 font-bold"
            />
          </div>
          <button className="w-full md:w-auto px-8 py-4 bg-sky-500 text-slate-950 rounded-2xl font-black text-sm hover:bg-sky-400 transition-all shadow-2xl shadow-sky-500/20 flex items-center justify-center gap-3">
            <Plus size={20} />
            {activeSubTab === 'vendors' ? 'Đăng ký Nhà thầu' : 'Khởi tạo Contract/SLA'}
          </button>
        </div>

        <div className="p-8">
          {activeSubTab === 'vendors' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {vendors.map((vendor) => (
                <motion.div 
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={vendor.id} 
                  className="group bg-slate-950/40 border border-white/5 rounded-[40px] p-8 shadow-2xl hover:border-sky-500/30 transition-all flex flex-col relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 blur-3xl rounded-full" />
                  
                  <div className="flex justify-between items-start mb-8">
                    <div className="w-16 h-16 bg-white/5 rounded-[24px] flex items-center justify-center text-slate-400 group-hover:scale-110 group-hover:bg-sky-500/10 group-hover:text-sky-400 transition-all duration-500 border border-white/5 shadow-inner">
                      <Briefcase size={28} />
                    </div>
                    <span className={cn(
                      "px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border",
                      getStatusColor(vendor.status)
                    )}>
                      {vendor.status}
                    </span>
                  </div>

                  <h3 className="text-2xl font-black text-white mb-2 leading-tight tracking-tight group-hover:text-sky-400 transition-colors uppercase">{vendor.name}</h3>
                  <div className="space-y-4 mb-8">
                    <div className="flex items-center gap-3 text-slate-500">
                      <User size={14} className="text-sky-500" />
                      <span className="text-xs font-bold leading-none">{vendor.contact_person}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500">
                      <Mail size={14} className="text-sky-400" />
                      <span className="text-xs font-bold leading-none">{vendor.email}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500">
                      <Phone size={14} className="text-emerald-400" />
                      <span className="text-xs font-bold leading-none">{vendor.phone}</span>
                    </div>
                  </div>

                  <div className="bg-white/5 rounded-3xl p-6 border border-white/5 mt-auto">
                    <div className="flex justify-between items-end mb-4">
                      <div>
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Performance Score</p>
                        <p className={cn(
                          "text-3xl font-black",
                          vendor.score >= 90 ? "text-emerald-400" : vendor.score >= 80 ? "text-sky-400" : "text-amber-400"
                        )}>{vendor.score}/100</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Contracts</p>
                        <p className="text-xl font-black text-white">{vendor.total_contracts}</p>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${vendor.score}%` }}
                        transition={{ duration: 1, ease: 'easeOut' }}
                        className={cn(
                          "h-full rounded-full shadow-[0_0_12px_rgba(14,165,233,0.3)]",
                          vendor.score >= 90 ? "bg-emerald-500" : vendor.score >= 80 ? "bg-sky-500" : "bg-amber-500"
                        )}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-6">
                    <button className="py-3.5 bg-white/5 hover:bg-white/10 rounded-2xl text-[10px] font-black text-slate-400 hover:text-white uppercase tracking-widest transition-all">
                      Hợp đồng (5)
                    </button>
                    <button 
                      onClick={() => setEvaluatingVendorId(vendor.id)}
                      className="py-3.5 bg-sky-500/10 hover:bg-sky-500/20 rounded-2xl text-[10px] font-black text-sky-400 uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                      <BarChart3 size={14} /> Xếp hạng
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {activeSubTab === 'contracts' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-slate-500 text-[10px] uppercase tracking-[0.2em] border-b border-white/5">
                    <th className="pb-6 font-black pl-4">Hợp đồng / Mục tiêu</th>
                    <th className="pb-6 font-black">Vendor</th>
                    <th className="pb-6 font-black">Thời hạn</th>
                    <th className="pb-6 font-black">SLA Parameters</th>
                    <th className="pb-6 font-black">SLA Compliance</th>
                    <th className="pb-6 font-black">Giá trị (VND)</th>
                    <th className="pb-6 font-black text-right pr-4">Quản lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {contracts.map((contract) => {
                    // Get latest compliance score for this contract
                    const latestScore = complianceScores
                      .filter(s => s.contractId === contract.id)
                      .sort((a, b) => b.month.localeCompare(a.month))[0];
                    
                    const score = latestScore?.total_score || 0;
                    const statusColor = score >= 95 ? 'text-emerald-400' : score >= 85 ? 'text-sky-400' : 'text-amber-400';
                    const barColor = score >= 95 ? 'bg-emerald-500' : score >= 85 ? 'bg-sky-500' : 'bg-amber-500';

                    return (
                      <tr key={contract.id} className="group hover:bg-white/5 transition-all duration-300">
                        <td className="py-8 pl-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center text-slate-400 border border-white/5 group-hover:scale-110 group-hover:border-sky-500/20 transition-all">
                              <Target size={20} />
                            </div>
                            <div>
                              <p className="font-black text-white text-lg tracking-tight group-hover:text-sky-400 transition-colors uppercase">{contract.site_name}</p>
                              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-none mt-1 group-hover:text-slate-400">ID: {contract.id} • {contract.guard_count_per_shift} guard/ca</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-8">
                          <span className="font-black text-slate-300 text-sm">{vendors.find(v => v.id === contract.vendorId)?.name}</span>
                        </td>
                        <td className="py-8">
                          <div className="space-y-1">
                            <p className="text-xs font-black text-white">{contract.start_date}</p>
                            <p className="text-[10px] font-bold text-slate-500 uppercase">Đến: {contract.end_date}</p>
                          </div>
                        </td>
                        <td className="py-8">
                          <div className="flex flex-wrap gap-2 max-w-[280px]">
                            <span className="px-3 py-1 bg-sky-500/5 border border-sky-500/10 rounded-lg text-[9px] font-black text-sky-400 uppercase tracking-tighter">Patrol: {contract.sla_config.patrol_frequency_minutes}m</span>
                            <span className="px-3 py-1 bg-emerald-500/5 border border-emerald-500/10 rounded-lg text-[9px] font-black text-emerald-400 uppercase tracking-tighter">KPI: &gt;{contract.sla_config.min_patrol_compliance}%</span>
                          </div>
                        </td>
                        <td className="py-8">
                          <div className="w-40 space-y-3">
                            <div className="flex justify-between items-end">
                              <span className={cn("text-lg font-black tracking-tighter", statusColor)}>{score}%</span>
                              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">{latestScore?.month || 'No Data'}</span>
                            </div>
                            <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${score}%` }}
                                className={cn("h-full rounded-full", barColor)}
                              />
                            </div>
                            <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">Compliance Level: {score >= 90 ? 'High' : score >= 75 ? 'Optimal' : 'Risk'}</p>
                          </div>
                        </td>
                        <td className="py-8">
                        <p className="text-sm font-black text-white">{contract.value.toLocaleString()}</p>
                        <p className="text-[10px] font-bold text-slate-600 uppercase">TỔNG GIÁ TRỊ</p>
                      </td>
                      <td className="py-8 text-right pr-4">
                        <div className="flex justify-end gap-3">
                          <button className="p-3 bg-white/5 hover:bg-sky-500/20 text-slate-500 hover:text-sky-400 rounded-xl transition-all border border-white/5">
                            <Edit size={16} />
                          </button>
                          <button className="p-3 bg-white/5 hover:bg-red-500/20 text-slate-500 hover:text-red-400 rounded-xl transition-all border border-white/5">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>
          )}

          {activeSubTab === 'performance' && (
            <div className="space-y-12">
              <div className="bg-sky-500/5 border border-sky-500/10 p-8 rounded-[40px] flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div className="w-20 h-20 bg-sky-500 text-slate-950 rounded-[28px] flex items-center justify-center shadow-2xl shadow-sky-500/20">
                    <TrendingUp size={40} />
                  </div>
                  <div>
                    <h3 className="text-3xl font-black text-white tracking-tighter">Phân tích Hiệu suất Nhà thầu</h3>
                    <p className="text-slate-400 font-medium max-w-xl">Hệ thống AI tự động đối soát bằng chứng số (GPS, Image Audit, Timeline) để xếp hạng nhà thầu chính xác nhất.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                   <div className="text-center px-8 border-r border-white/5 last:border-0">
                      <p className="text-4xl font-black text-sky-400">A+</p>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">Average Grade</p>
                   </div>
                   <div className="text-center px-8 border-r border-white/5 last:border-0">
                      <p className="text-4xl font-black text-emerald-400">98%</p>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">On-time Patrol</p>
                   </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {complianceScores.map((score) => {
                  const contract = contracts.find(c => c.id === score.contractId);
                  const vendor = vendors.find(v => v.id === score.vendorId);
                  
                  return (
                    <div key={score.id} className="bg-slate-950/40 border border-white/5 rounded-[48px] p-10 shadow-2xl relative group overflow-hidden">
                      <div className="absolute top-0 right-0 p-8">
                         <div className="w-16 h-16 rounded-[20px] bg-sky-500/10 border border-sky-500/20 flex flex-col items-center justify-center">
                            <span className="text-[10px] font-black text-slate-500 leading-none mb-1">GRADE</span>
                            <span className="text-xl font-black text-sky-400 leading-none">A</span>
                         </div>
                      </div>
                      
                      <div className="flex items-center gap-4 mb-10">
                        <div className="px-4 py-2 bg-white/5 border border-white/5 rounded-2xl">
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{score.month}</span>
                        </div>
                        <h4 className="text-2xl font-black text-white truncate max-w-[250px] uppercase tracking-tighter">{contract?.site_name}</h4>
                      </div>

                      <div className="grid grid-cols-3 gap-8 mb-10">
                        <div className="space-y-3">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] leading-none mb-1">Patrol Compliance</p>
                          <div className="flex items-end gap-2">
                             <p className="text-3xl font-black text-white">{score.patrol_rate}%</p>
                             <span className="text-[10px] font-bold text-emerald-400 pb-1.5">+2.1%</span>
                          </div>
                          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-sky-500 rounded-full" style={{ width: `${score.patrol_rate}%` }} />
                          </div>
                        </div>
                        <div className="space-y-3">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] leading-none mb-1">Incident Speed</p>
                          <div className="flex items-end gap-2">
                             <p className="text-3xl font-black text-white">{score.incident_rate}%</p>
                          </div>
                          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${score.incident_rate}%` }} />
                          </div>
                        </div>
                        <div className="space-y-3">
                          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] leading-none mb-1">Discipline</p>
                          <div className="flex items-end gap-2">
                             <p className="text-3xl font-black text-white">{score.discipline_rate}%</p>
                          </div>
                          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${score.discipline_rate}%` }} />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between p-6 bg-white/5 rounded-3xl border border-white/5 mb-8">
                         <div className="flex items-center gap-3">
                            <AlertTriangle size={18} className={score.violations_count > 0 ? "text-amber-500" : "text-slate-600"} />
                            <span className="text-sm font-black text-white">Exception Detected: {score.violations_count} Lỗi</span>
                         </div>
                         <div className="flex items-center gap-4">
                           {score.violations_count > 0 && contract && (
                             <div className="px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-[10px] font-black uppercase">
                               Penalty: -{(score.violations_count * contract.sla_config.penalty_per_violation).toLocaleString()} VND
                             </div>
                           )}
                           {score.total_score >= (contract?.sla_config.bonus_kpi_target || 100) && (
                             <div className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-[10px] font-black uppercase">
                               Bonus: +5.000.000 VND
                             </div>
                           )}
                           <button className="px-6 py-2.5 bg-white/5 hover:bg-sky-500 text-slate-400 hover:text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
                              Audit Timeline
                           </button>
                         </div>
                      </div>

                      <div className="flex items-center justify-between">
                         <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-sky-500/20 flex items-center justify-center text-sky-400">
                               <Briefcase size={14} />
                            </div>
                            <span className="text-xs font-black text-slate-400 uppercase tracking-widest">{vendor?.name}</span>
                         </div>
                         <div className="flex items-center gap-3">
                            <p className="text-xs font-black text-slate-600 uppercase tracking-widest">SLA Compliance: <span className="text-emerald-400">{score.total_score}%</span></p>
                         </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {evaluatingVendorId && (
        <VendorEvaluationReport 
          vendorId={evaluatingVendorId} 
          onClose={() => setEvaluatingVendorId(null)} 
        />
      )}
    </div>
  );
};
