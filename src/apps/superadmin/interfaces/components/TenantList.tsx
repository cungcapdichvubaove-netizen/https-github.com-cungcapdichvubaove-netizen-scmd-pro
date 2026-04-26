import React from 'react';
import { 
  Building2, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  ExternalLink 
} from 'lucide-react';
import { cn } from '../../../../lib/utils';
import translations from '../../../common/constants/translations.json';

interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  plan: string;
  status: string;
  is_active?: boolean; // Derived from status
  maxEmployees: number;
  staffCount?: number;
  checkpointCount?: number;
  subscriptionPlan?: 'FREE' | 'PRO';
  features_enabled: {
    patrol: boolean;
    attendance: boolean;
    ai_analytics: boolean;
  };
}

interface TenantListProps {
  tenants: Tenant[];
  onToggleStatus: (id: string, currentStatus: string) => void;
  onUpdateSubscription: (id: string, plan: 'FREE' | 'PRO') => void;
  onUpdateMaxEmployees: (id: string, count: number) => void;
  onFeatureToggle: (id: string, feature: any, current: boolean) => void;
  onResetPassword: (id: string) => void;
  setShowOnboarding: (show: boolean) => void;
  updatingSubscriptionId: string | null;
}

export const TenantList: React.FC<TenantListProps> = ({ 
  tenants, 
  onToggleStatus, 
  onUpdateSubscription, 
  onUpdateMaxEmployees,
  onFeatureToggle, 
  onResetPassword,
  setShowOnboarding,
  updatingSubscriptionId 
}) => {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 px-2">
        <div>
          <h3 className="text-4xl font-black text-scmd-silver tracking-tighter">{translations.entities.tenants}</h3>
          <p className="text-slate-400 font-medium text-sm mt-1">Hệ thống ảo hóa đa người dùng (Multi-tenancy)</p>
        </div>
        <button 
          onClick={() => setShowOnboarding(true)}
          className="h-14 flex items-center justify-center gap-3 px-8 bg-scmd-cyber text-scmd-navy rounded-2xl font-black text-sm uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-scmd-cyber/20 w-full sm:w-auto"
        >
          <Plus size={24} strokeWidth={3} />
          {translations.common.create_new}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {tenants.map(tenant => {
          const isActive = tenant.status === 'active';
          return (
            <div key={tenant.id} className="bg-scmd-slate/40 backdrop-blur-xl border border-white/5 rounded-[32px] p-6 sm:p-8 hover:border-scmd-cyber/30 transition-all group relative overflow-hidden">
              {/* Decorative accent */}
              <div className="absolute top-0 left-0 w-1 pt-24 h-full bg-scmd-cyber/50 opacity-0 group-hover:opacity-100 transition-opacity" />
              
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 bg-scmd-navy/60 rounded-[20px] flex items-center justify-center border border-white/5 group-hover:border-scmd-cyber/50 transition-all shadow-inner">
                    <Building2 size={32} className="text-scmd-cyber" />
                  </div>
                  <div>
                    <h4 className="text-2xl font-black text-scmd-silver leading-none">{tenant.name}</h4>
                    <div className="flex items-center gap-2 mt-2">
                         <span className="text-scmd-cyber/80 font-mono text-xs font-bold uppercase tracking-wider">{tenant.subdomain}.scmd.pro</span>
                         <a 
                            href={`https://${tenant.subdomain}.scmd.pro`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-500 hover:text-scmd-cyber transition-all"
                          >
                            <ExternalLink size={14} />
                          </a>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 items-center gap-6 lg:gap-12">
                  <div className="text-center sm:text-left">
                    <p className="text-2xl font-black text-scmd-silver">{tenant.staffCount || 0}</p>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-tight">{translations.entities.staff}</p>
                  </div>
                  
                  <div className="text-center sm:text-left">
                    <div className="flex flex-col items-center sm:items-start leading-tight">
                      <div className="flex items-center h-8">
                         <input 
                            type="number"
                            defaultValue={tenant.maxEmployees}
                            onBlur={(e) => {
                              const val = parseInt(e.target.value);
                              if (val !== tenant.maxEmployees) {
                                onUpdateMaxEmployees(tenant.id, val);
                              }
                            }}
                            className="w-16 bg-scmd-navy/40 border border-white/10 rounded-lg h-7 px-2 text-center text-sm font-black text-scmd-cyber focus:outline-none focus:border-scmd-cyber/50 transition-all"
                         />
                      </div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-0.5">Giới hạn user</p>
                    </div>
                  </div>

                  <div className="text-center sm:text-left">
                    <p className="text-2xl font-black text-scmd-silver">{tenant.checkpointCount || 0}</p>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-tight">{translations.entities.checkpoints}</p>
                  </div>

                  <div className="flex flex-col gap-2 min-w-[120px]">
                    <button 
                      onClick={() => onToggleStatus(tenant.id, tenant.status)}
                      className={cn(
                        "h-8 px-4 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all border",
                        isActive 
                          ? "bg-scmd-cyber/5 text-scmd-cyber border-scmd-cyber/20 hover:bg-scmd-cyber/20" 
                          : "bg-scmd-alert/5 text-scmd-alert border-scmd-alert/20 hover:bg-scmd-alert/20"
                      )}
                    >
                      {isActive ? <CheckCircle2 size={12} strokeWidth={3} /> : <XCircle size={12} strokeWidth={3} />}
                      {isActive ? translations.common.active : translations.common.suspended}
                    </button>
                    <button 
                      onClick={() => onUpdateSubscription(tenant.id, tenant.subscriptionPlan === 'PRO' ? 'FREE' : 'PRO')}
                      disabled={updatingSubscriptionId === tenant.id}
                      className={cn(
                        "h-8 px-4 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border",
                        tenant.subscriptionPlan === 'PRO' 
                          ? "bg-scmd-cyber text-scmd-navy border-scmd-cyber hover:brightness-110" 
                          : "bg-white/5 text-slate-400 border-white/5 hover:bg-white/10"
                      )}
                    >
                      {updatingSubscriptionId === tenant.id ? 'Updating...' : `Gói: ${tenant.subscriptionPlan || 'FREE'}`}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="flex flex-wrap justify-center sm:justify-start gap-3">
                  <FeatureToggle 
                    label="Tuần tra" 
                    active={!!tenant.features_enabled?.patrol} 
                    onClick={() => onFeatureToggle(tenant.id, 'patrol', !!tenant.features_enabled?.patrol)} 
                  />
                  <FeatureToggle 
                    label="Chấm công" 
                    active={!!tenant.features_enabled?.attendance} 
                    onClick={() => onFeatureToggle(tenant.id, 'attendance', !!tenant.features_enabled?.attendance)} 
                  />
                  <FeatureToggle 
                    label="AI Analytics" 
                    active={!!tenant.features_enabled?.ai_analytics} 
                    onClick={() => onFeatureToggle(tenant.id, 'ai_analytics', !!tenant.features_enabled?.ai_analytics)} 
                  />
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button 
                    onClick={() => onResetPassword(tenant.id)}
                    className="flex-1 sm:flex-none h-12 px-6 bg-white/5 text-slate-400 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-white/10 hover:text-white active:scale-95 transition-all border border-white/5"
                  >
                    Reset Admin Pass
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const FeatureToggle = ({ label, active, onClick }: { label: string, active: boolean, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className={cn(
      "h-10 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border active:scale-95",
      active 
        ? "bg-scmd-cyber/10 border-scmd-cyber/30 text-scmd-cyber" 
        : "bg-scmd-navy/40 border-white/5 text-slate-600"
    )}
  >
    {label}: <span className={active ? "text-scmd-cyber" : "text-slate-700"}>{active ? 'ON' : 'OFF'}</span>
  </button>
);
