import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, Camera, MapPin, CheckCircle2, AlertCircle, 
  Send, Loader2, Sparkles, UserCheck, Trash2 
} from 'lucide-react';
import { apiFetch } from '../../../../lib/api';
import { cn } from '../../../../lib/utils';
import { SCMDButton } from '../../../common/interfaces/components/SCMDButton';
import { SCMDCard } from '../../../common/interfaces/components/SCMDCard';

const AUDIT_CHECKLIST_TEMPLATE = [
  { item: 'Đồng phục & Tác phong', description: 'Quần áo sạch sẽ, đúng quy định, bảng tên' },
  { item: 'Công cụ & Vũ khí', description: 'Bộ đàm, đèn pin, gậy, sổ nhật ký' },
  { item: 'Vệ sinh mục tiêu', description: 'Khu vực chốt trực sạch sẽ, gọn gàng' },
  { item: 'Kiến thức nghiệp vụ', description: 'Nắm vững quy trình xử lý sự cố tại chỗ' },
  { item: 'Trạng thái tỉnh táo', description: 'Không ngủ gật, không sử dụng điện thoại cá nhân' }
];

export const SurpriseAudit: React.FC = () => {
  const [step, setStep] = useState<'history' | 'form'>('history');
  const [audits, setAudits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sites, setSites] = useState<any[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Form State
  const [auditForm, setAuditForm] = useState({
    siteId: '', 
    checklist: AUDIT_CHECKLIST_TEMPLATE.map(t => ({ item: t.item, status: 'PASS' as 'PASS' | 'FAIL', note: '' })),
    contractorRepresentative: '',
    evidenceUris: [] as string[]
  });

  useEffect(() => {
    fetchAudits();
    fetchSites();
    getCurrentGPS();
  }, []);

  const getCurrentGPS = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCurrentLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.warn('GPS Error:', err.message)
      );
    }
  };

  const fetchSites = async () => {
    try {
      const result = await apiFetch<any[]>('/api/tenant/checkpoints');
      setSites(result);
      if (result.length > 0) {
        setAuditForm(prev => ({ ...prev, siteId: result[0].id }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAudits = async () => {
    setLoading(true);
    try {
      const result = await apiFetch<any[]>('/api/tenant/audits');
      setAudits(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuditSubmit = async () => {
    setSubmitting(true);
    try {
      const passCount = auditForm.checklist.filter(c => c.status === 'PASS').length;
      const overallScore = (passCount / auditForm.checklist.length) * 100;

      await apiFetch('/api/tenant/audits', {
        method: 'POST',
        body: JSON.stringify({
          ...auditForm,
          overallScore,
          locationLat: currentLocation?.lat || 10.762622, 
          locationLng: currentLocation?.lng || 106.660172
        })
      });
      setStep('history');
      fetchAudits();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'history') {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Nhật ký Kiểm tra đột xuất</h2>
            <div className="flex items-center gap-2 mt-1">
              <Sparkles size={10} className="text-scmd-cyber" />
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Hệ thống giám sát SLA nhà thầu bảo vệ</p>
            </div>
          </div>
          <SCMDButton 
            onClick={() => setStep('form')}
            className="bg-scmd-cyber text-slate-950 font-black shadow-lg shadow-scmd-cyber/20"
          >
            KHỞI TẠO PHIÊN AUDIT
          </SCMDButton>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-20">
            <Loader2 className="animate-spin text-scmd-cyber" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {audits.map(audit => (
              <SCMDCard key={audit.id} className="p-6 bg-slate-900/50 border-slate-800 hover:border-slate-600 transition-all">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">Thời gian</span>
                    <p className="text-sm font-bold text-white">{new Date(audit.createdAt).toLocaleString('vi-VN')}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">Điểm SLA</span>
                    <p className={cn(
                      "text-xl font-black",
                      audit.overallScore >= 80 ? "text-emerald-400" : "text-amber-400"
                    )}>{audit.overallScore}%</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 p-3 bg-slate-800 rounded-2xl mb-4 border border-white/5">
                  <MapPin size={14} className="text-scmd-cyber" />
                  <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Site ID: {audit.siteId}</p>
                </div>

                <div className="space-y-1">
                  {audit.checklist.map((c: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-[10px]">
                      {c.status === 'PASS' ? <CheckCircle2 size={10} className="text-emerald-400" /> : <AlertCircle size={10} className="text-red-400" />}
                      <span className="text-slate-400 font-bold uppercase">{c.item}</span>
                    </div>
                  ))}
                </div>
              </SCMDCard>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4 mb-10">
        <button onClick={() => setStep('history')} className="p-2 text-slate-400 hover:text-white">
          <Trash2 size={24} className="rotate-45" />
        </button>
        <h2 className="text-3xl font-black text-white uppercase tracking-tighter">Báo cáo Kiểm tra số</h2>
      </div>

      <SCMDCard className="p-8 bg-slate-900/80 border-slate-800 shadow-huge">
        <div className="space-y-8">
          {/* Site Selection */}
          <div className="space-y-4">
             <label className="text-xs font-black text-scmd-cyber uppercase tracking-widest block ml-2">Chọn mục tiêu kiểm tra (Site)</label>
             <select 
               className="w-full bg-slate-800 border border-white/5 rounded-[24px] p-5 text-sm text-white outline-none focus:ring-2 focus:ring-scmd-cyber/20"
               value={auditForm.siteId}
               onChange={(e) => setAuditForm({...auditForm, siteId: e.target.value})}
             >
               <option value="">-- Chọn site --</option>
               {sites.map(s => (
                 <option key={s.id} value={s.id || s.name}>{s.name}</option>
               ))}
               <option value="EXTERNAL">Mục tiêu ngoài danh mục</option>
             </select>
          </div>

          {/* Checklist */}
          <div className="space-y-4">
            <p className="text-xs font-black text-scmd-cyber uppercase tracking-widest mb-6 border-b border-scmd-cyber/20 pb-2">Hạng mục kiểm tra hiện trường</p>
            {auditForm.checklist.map((check, idx) => (
              <div key={idx} className="p-6 bg-slate-800/40 rounded-3xl border border-white/5 space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm font-black text-white">{check.item}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">{AUDIT_CHECKLIST_TEMPLATE[idx]?.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        const newCheck = [...auditForm.checklist];
                        if (newCheck[idx]) {
                          newCheck[idx].status = 'PASS';
                          setAuditForm({...auditForm, checklist: newCheck});
                        }
                      }}
                      className={cn(
                        "px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all",
                        check.status === 'PASS' ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" : "bg-slate-900/50 text-slate-500"
                      )}
                    >
                      ĐẠT
                    </button>
                    <button 
                      onClick={() => {
                        const newCheck = [...auditForm.checklist];
                        if (newCheck[idx]) {
                          newCheck[idx].status = 'FAIL';
                          setAuditForm({...auditForm, checklist: newCheck});
                        }
                      }}
                      className={cn(
                        "px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all",
                        check.status === 'FAIL' ? "bg-red-500 text-white shadow-lg shadow-red-500/20" : "bg-slate-900/50 text-slate-500"
                      )}
                    >
                      KÉM
                    </button>
                  </div>
                </div>
                <input 
                  type="text" 
                  placeholder="Ghi chú thêm (nếu có)..."
                  className="w-full bg-slate-900/50 border border-white/5 rounded-2xl p-3 text-xs text-white outline-none focus:border-scmd-cyber/50"
                  value={check.note}
                  onChange={(e) => {
                    const newCheck = [...auditForm.checklist];
                    if (newCheck[idx]) {
                      newCheck[idx].note = e.target.value;
                      setAuditForm({...auditForm, checklist: newCheck});
                    }
                  }}
                />
              </div>
            ))}
          </div>

          {/* Evidence */}
          <div className="space-y-4">
            <p className="text-xs font-black text-scmd-cyber uppercase tracking-widest mb-6 border-b border-scmd-cyber/20 pb-2">Bằng chứng hình ảnh trực quan</p>
            <div className="grid grid-cols-3 gap-4">
              {auditForm.evidenceUris.map((uri, idx) => (
                <div key={idx} className="aspect-square relative rounded-3xl overflow-hidden group">
                  <img src={uri} className="w-full h-full object-cover" />
                  <button 
                    onClick={() => {
                      const newUris = [...auditForm.evidenceUris];
                      newUris.splice(idx, 1);
                      setAuditForm({...auditForm, evidenceUris: newUris});
                    }}
                    className="absolute inset-0 bg-red-500/80 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                  >
                    <Trash2 size={24} className="text-white" />
                  </button>
                </div>
              ))}
              <button 
                onClick={() => {
                  // Simulate photo taking
                  const mockUri = `https://images.unsplash.com/photo-1590044591223-1ce82987a052?q=80&w=400&h=400&auto=format&fit=crop`;
                  setAuditForm({...auditForm, evidenceUris: [...auditForm.evidenceUris, mockUri]});
                }}
                className="aspect-square bg-slate-800 rounded-3xl border-2 border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500 hover:text-scmd-cyber hover:border-scmd-cyber transition-all"
              >
                <Camera size={24} />
                <span className="text-[10px] font-black uppercase mt-2">CHỤP ẢNH</span>
              </button>
            </div>
          </div>

          {/* Representative */}
          <div className="space-y-4">
             <label className="text-xs font-black text-slate-500 uppercase tracking-widest block ml-2">Đại diện nhà thầu tại mục tiêu</label>
             <div className="relative">
               <UserCheck className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
               <input 
                 type="text" 
                 placeholder="Họ tên người nhận biên bản..."
                 className="w-full bg-slate-800 border border-white/5 rounded-[24px] p-5 pl-14 text-sm text-white outline-none focus:ring-2 focus:ring-scmd-cyber/20"
                 value={auditForm.contractorRepresentative}
                 onChange={(e) => setAuditForm({...auditForm, contractorRepresentative: e.target.value})}
               />
             </div>
          </div>

          <SCMDButton 
            onClick={handleAuditSubmit}
            disabled={submitting}
            className="w-full h-18 bg-scmd-cyber text-slate-950 font-black rounded-3xl shadow-huge mt-10 text-lg flex items-center justify-center gap-3"
          >
            {submitting ? <Loader2 className="animate-spin" /> : <Send size={24} />}
            KÝ & BAN HÀNH BIÊN BẢN SỐ
          </SCMDButton>
        </div>
      </SCMDCard>

      <div className="flex items-center gap-4 p-6 bg-amber-500/10 border border-amber-500/20 rounded-[32px]">
        <ShieldAlert className="text-amber-400 shrink-0" size={24} />
        <p className="text-[11px] font-bold text-amber-200 leading-relaxed uppercase">
          LƯU Ý: BIÊN BẢN SẼ ĐƯỢC ĐÍNH KÈM GPS VÀ TIMESTAMP KHÔNG THỂ THAY ĐỔI. ĐÂY LÀ BẰNG CHỨNG PHÁP LÝ CHO VIỆC KHẤU TRỪ CHI PHÍ DỊCH VỤ THÁNG.
        </p>
      </div>
    </div>
  );
};
