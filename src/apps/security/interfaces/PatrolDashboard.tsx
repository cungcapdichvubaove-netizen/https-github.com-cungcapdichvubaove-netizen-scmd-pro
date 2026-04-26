import React, { useState, useEffect, useCallback } from 'react';
import { 
  QrCode, 
  CheckCircle2, 
  MapPin, 
  Loader2, 
  Wifi, 
  WifiOff, 
  Flame, 
  Lock, 
  Camera, 
  Check, 
  X,
  ClipboardCheck,
  Zap,
  AlertCircle,
  Send,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Checkpoint } from '../../../server/domain/entities';
import { cn } from '../../../lib/utils';
import { addToSyncQueue } from '../../../lib/db';
import { SyncManager } from '../../../lib/sync-manager';
import { signData } from '../../../lib/crypto';
import { getAuthHeaders } from '../../common/utils/auth';
import translations from '../../common/constants/translations.json';
import { SCMDCard } from '../../common/interfaces/components/SCMDCard';
import { SCMDStatusBadge } from '../../common/interfaces/components/SCMDStatusBadge';
import { analyzePatrolAnomaly } from '../../../services/geminiService';
import { calculateDistance } from '../../../shared/utils/geo';
// socket removed because it was unused
import { TacticalMap } from './components/TacticalMap';

export const PatrolDashboard: React.FC = () => {
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' | 'warning' } | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [tenantId] = useState(localStorage.getItem('scmd_tenant_id') || 'tenant_1');
  const [currentLocation, setCurrentLocation] = useState<{lat: number, lon: number} | null>(null);
  
  // Checklist states
  const [activeCheckpoint, setActiveCheckpoint] = useState<Checkpoint | null>(null);
  const [checklistValues, setChecklistValues] = useState<Record<string, any>>({});
  const [selectedItemInfo, setSelectedItemInfo] = useState<any | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [trajectory, setTrajectory] = useState<{ lat: number; lon: number; timestamp: string }[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Device-specific secret for signing (SaaS Multi-tenancy)
  const [deviceSecret] = useState(() => {
    let secret = localStorage.getItem('scmd_device_secret');
    if (!secret) {
      secret = `DS_${Math.random().toString(36).substring(2)}_${Date.now()}`;
      localStorage.setItem('scmd_device_secret', secret);
    }
    return secret;
  });

  const [isSyncing, setIsSyncing] = useState(false);

  const refreshPendingCount = useCallback(async () => {
    const count = await SyncManager.getPendingCount();
    setPendingCount(count);
  }, []);

  useEffect(() => {
    return SyncManager.subscribe((status) => {
      setPendingCount(status.pending);
      setIsSyncing(status.syncing);
      if (status.lastError) {
        console.error("[Sync] Manager reported error:", status.lastError);
      }
    });
  }, []);

  // Audio feedback: Beep
  const playBeep = (type: 'success' | 'error') => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      if (type === 'success') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
      } else {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(220, audioCtx.currentTime); // A3
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.3);
      }
    } catch (e) {
      console.warn("Audio feedback failed", e);
    }
  };

  const syncOfflineData = useCallback(async () => {
    await SyncManager.triggerSync();
  }, []);

  useEffect(() => {
    // Track GPS trajectory and current location
    let watchId: number | null = null;
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setCurrentLocation(coords);

        if (activeCheckpoint) {
          setTrajectory(prev => [...prev, {
            ...coords,
            timestamp: new Date().toISOString()
          }]);
        }
      },
      (err) => console.error("GPS Watch Error:", err),
      { enableHighAccuracy: true }
    );

    return () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, [activeCheckpoint]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      syncOfflineData();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Initial sync check
    syncOfflineData();
    refreshPendingCount();

    fetch('/api/security/patrol/checkpoints', { headers: getAuthHeaders() })
      .then(res => {
        if (!res.ok) throw new Error('Network response was not ok');
        return res.json();
      })
      .then(data => {
        setCheckpoints(data);
        localStorage.setItem('patrol_checkpoints', JSON.stringify(data));
        setLoading(false);
      })
      .catch(_err => {
        console.warn("Offline mode: Loading checkpoints from localStorage");
        const localData = JSON.parse(localStorage.getItem('patrol_checkpoints') || '[]');
        if (localData.length > 0) {
          setCheckpoints(localData);
        }
        setLoading(false);
      });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOfflineData, refreshPendingCount]);

  const triggerFeedback = (type: 'success' | 'error') => {
    // Vibration
    if ('vibrate' in navigator) {
      if (type === 'success') {
        navigator.vibrate([100]);
      } else {
        navigator.vibrate([100, 50, 100]);
      }
    }
    // Sound
    playBeep(type);
  };

  const handleScan = async () => {
    setScanning(true);
    // Simulate camera scan delay
    setTimeout(async () => {
      setScanning(false);
      setVerifying(true);
      
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          const nextCheckpoint = checkpoints.find(c => c.status === 'pending');
          
          if (nextCheckpoint) {
            const payload = {
              qr_hash: (nextCheckpoint as any).qr_hash || 'qr_gate_1',
              lat: latitude,
              lon: longitude
            };

            if (!navigator.onLine) {
              // Sign the payload before saving to IndexedDB
              const t = Date.now();
              const signature = await signData(JSON.stringify(payload) + t, deviceSecret);
              
              // New unified sync queue
              await addToSyncQueue({
                type: 'LOCATION',
                tenantId,
                data: payload,
                timestamp: t,
                signature,
                retryCount: 0,
                status: 'PENDING'
              });

              // Mock activation for offline
              setActiveCheckpoint({
                ...nextCheckpoint,
                check_items: [
                  { 
                    id: "item_1", 
                    task: "Kiểm tra hệ thống PCCC", 
                    type: "toggle", 
                    required: true,
                    description: "Kiểm tra áp suất bình chữa cháy và vòi phun.",
                    expected_format: "Trạng thái Bật/Tắt",
                    instructions: "Đảm bảo kim đồng hồ nằm trong vùng xanh. Không có vật cản trước bình."
                  },
                  { 
                    id: "item_2", 
                    task: "Kiểm tra khóa cửa an ninh", 
                    type: "toggle", 
                    required: true,
                    description: "Xác nhận tất cả các cửa ra vào đã được khóa chốt.",
                    expected_format: "Trạng thái Bật/Tắt",
                    instructions: "Thử kéo tay nắm cửa để chắc chắn khóa đã khớp."
                  },
                  { 
                    id: "item_3", 
                    task: "Chụp ảnh hiện trạng khu vực", 
                    type: "photo", 
                    required: true,
                    description: "Chụp ảnh bao quát khu vực tuần tra.",
                    expected_format: "Hình ảnh thực tế",
                    instructions: "Ảnh phải rõ nét, không bị nhòe, bao quát được các góc quan trọng."
                  }
                ]
              });
              setStartTime(Date.now());
              setChecklistValues({ item_1: false, item_2: false, item_3: null });
              
              triggerFeedback('success');
              setMessage({ text: `Đã lưu tạm (Offline). Hãy tiếp tục!`, type: 'warning' });
              setVerifying(false);
              refreshPendingCount();
              return;
            }

            try {
              const res = await fetch('/api/security/patrol/scan-qr', {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify(payload)
              });
              
              if (!res.ok) {
                throw new Error(`API Error: ${res.status}`);
              }

              const data = await res.json();
              
              if (data.success) {
                const cpWithItems = data.checkpoint;
                setActiveCheckpoint(cpWithItems);
                setStartTime(Date.now());
                const initialValues: Record<string, any> = {};
                (cpWithItems.check_items || []).forEach((item: any) => {
                  initialValues[item.id] = item.type === 'toggle' ? false : null;
                });
                setChecklistValues(initialValues);
                
                triggerFeedback('success');
              } else {
                triggerFeedback('error');
                setMessage({ text: "Sai mã QR. Thử lại.", type: 'error' });
              }
            } catch (err) {
              // BIZ-03: Offline fallback if network fails during fetch
              console.warn("Scan API failed, falling back to offline", err);
              const t = Date.now();
              const signature = await signData(JSON.stringify(payload) + t, deviceSecret);
              
              await addToSyncQueue({
                type: 'LOCATION',
                tenantId,
                data: payload,
                timestamp: t,
                signature,
                retryCount: 0,
                status: 'PENDING'
              });

              setActiveCheckpoint({
                ...nextCheckpoint,
                check_items: [
                  { id: "item_1", task: "Kiểm tra hệ thống", type: "toggle", required: true },
                  { id: "item_2", task: "Kiểm tra bảo mật", type: "toggle", required: true },
                  { id: "item_3", task: "Chụp ảnh", type: "photo", required: true }
                ]
              });
              setStartTime(Date.now());
              setChecklistValues({ item_1: false, item_2: false, item_3: null });
              
              triggerFeedback('success');
              setMessage({ text: `Đã lưu tạm (Offline fallback). Hãy tiếp tục!`, type: 'warning' });
              refreshPendingCount();
            }
          } else {
            triggerFeedback('error');
            setMessage({ text: "Không có điểm tuần tra nào đang chờ.", type: 'warning' });
          }
          setVerifying(false);
        },
        (_error) => {
          triggerFeedback('error');
          setMessage({ text: "Lỗi GPS.", type: 'error' });
          setVerifying(false);
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    }, 1500);
  };

  const handleCompleteCheckpoint = async () => {
    if (!activeCheckpoint || !startTime) return;
    setIsCompleting(true);
    setIsAnalyzing(true);
    
    const endTime = Date.now();
    const checkItemsData = (activeCheckpoint.check_items || []).map(item => ({
      id: item.id,
      task: item.task,
      type: item.type,
      value: checklistValues[item.id],
      is_gallery_upload: false,
      timestamp: new Date().toISOString()
    }));

    // Find photo if any
    const photoItem = checkItemsData.find(i => i.type === 'photo');
    const photoUrl = photoItem?.value;

    // AI Anomaly Detection ("The Watcher")
    const anomalyResult = await analyzePatrolAnomaly(trajectory, photoUrl);
    setIsAnalyzing(false);

    const reportData = {
      checkpointId: activeCheckpoint.id,
      startTime: new Date(startTime).toISOString(),
      endTime: new Date(endTime).toISOString(),
      checkItemsData,
      staffId: "NV001",
      deviceId: navigator.userAgent,
      location: null as any,
      anomaly: anomalyResult
    };

    // Get current position for final recording
    navigator.geolocation.getCurrentPosition(async (position) => {
      const { latitude, longitude } = position.coords;
      reportData.location = { lat: latitude, lon: longitude };

      if (!navigator.onLine) {
        const t = Date.now();
        const signature = await signData(JSON.stringify(reportData) + t, deviceSecret);

        await addToSyncQueue({
          type: 'REPORT',
          tenantId,
          data: reportData,
          timestamp: t,
          signature,
          retryCount: 0,
          status: 'PENDING'
        });

        const updatedCheckpoints = checkpoints.map(c => 
          c.id === activeCheckpoint.id ? { ...c, status: 'completed' as const } : c
        );
        setCheckpoints(updatedCheckpoints);
        localStorage.setItem('patrol_checkpoints', JSON.stringify(updatedCheckpoints));
        
        setActiveCheckpoint(null);
        setChecklistValues({});
        setStartTime(null);
        setMessage({ text: "Đã lưu tạm (Offline). Tiếp tục.", type: 'warning' });
        triggerFeedback('success');
        setIsCompleting(false);
        refreshPendingCount();
        return;
      }

      try {
        const res = await fetch('/api/security/patrol/complete', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(reportData)
        });

        if (res.ok) {
          const updatedCheckpoints = checkpoints.map(c => 
            c.id === activeCheckpoint.id ? { ...c, status: 'completed' as const } : c
          );
          setCheckpoints(updatedCheckpoints);
          localStorage.setItem('patrol_checkpoints', JSON.stringify(updatedCheckpoints));
          
          setActiveCheckpoint(null);
          setChecklistValues({});
          setStartTime(null);
          
          if (anomalyResult.isAnomaly) {
            setMessage({ text: `Cảnh báo AI: ${anomalyResult.reason}`, type: 'warning' });
            triggerFeedback('error');
          } else {
            setMessage({ text: "Đã xong. Tiếp tục.", type: 'success' });
            triggerFeedback('success');
          }
          refreshPendingCount();
        }
      } catch (err) {
        console.error(err);
        const t = Date.now();
        const signature = await signData(JSON.stringify(reportData) + t, deviceSecret);

        await addToSyncQueue({
          type: 'REPORT',
          tenantId,
          data: reportData,
          timestamp: t,
          signature,
          retryCount: 0,
          status: 'PENDING'
        });

        const updatedCheckpoints = checkpoints.map(c => 
          c.id === activeCheckpoint.id ? { ...c, status: 'completed' as const } : c
        );
        setCheckpoints(updatedCheckpoints);
        localStorage.setItem('patrol_checkpoints', JSON.stringify(updatedCheckpoints));
        
        setActiveCheckpoint(null);
        setChecklistValues({});
        setStartTime(null);
        setMessage({ text: "Đã lưu tạm (Offline fallback). Tiếp tục.", type: 'warning' });
        triggerFeedback('success');
        refreshPendingCount();
      } finally {
        setIsCompleting(false);
      }
    }, () => {
      setIsCompleting(false);
      setMessage({ text: "Lỗi GPS: Không thể hoàn thành.", type: 'error' });
    });
  };

  const toggleCheckItem = (id: string) => {
    setChecklistValues(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
    triggerFeedback('success');
  };

  const takePhoto = (id: string) => {
    // Simulate photo taking
    setChecklistValues(prev => ({
      ...prev,
      [id]: 'https://picsum.photos/seed/security/400/300'
    }));
    triggerFeedback('success');
  };

  const isChecklistValid = () => {
    if (!activeCheckpoint) return false;
    const items = activeCheckpoint.check_items || [];
    return items.every(item => {
      if (!item.required) return true;
      const val = checklistValues[item.id];
      if (item.type === 'toggle') return val === true;
      if (item.type === 'photo') return !!val;
      return true;
    });
  };

  const getTaskIcon = (task: string) => {
    const t = task.toLowerCase();
    if (t.includes('pccc') || t.includes('lửa') || t.includes('cháy')) return <Flame className="text-orange-500" size={32} />;
    if (t.includes('khóa') || t.includes('cửa')) return <Lock className="text-blue-500" size={32} />;
    if (t.includes('điện') || t.includes('trạm')) return <Zap className="text-yellow-500" size={32} />;
    return <ClipboardCheck className="text-emerald-500" size={32} />;
  };

  const handleSendReport = async () => {
    if (activeCheckpoint) {
      if (isChecklistValid()) {
        await handleCompleteCheckpoint();
      } else {
        setMessage({ text: "Vui lòng hoàn thành checklist trước khi gửi.", type: 'error' });
      }
    } else {
      if (navigator.onLine) {
        await syncOfflineData();
      } else {
        setMessage({ text: "Không có kết nối mạng để gửi báo cáo.", type: 'error' });
      }
    }
  };

  const isChecklistIncomplete = activeCheckpoint && !isChecklistValid();
  const isOfflineAndNoData = isOffline && pendingCount === 0 && !activeCheckpoint;
  const isSendDisabled = isChecklistIncomplete || isOfflineAndNoData || isCompleting || verifying;

  const isPatrolDone = checkpoints.length > 0 && checkpoints.every(c => c.status === 'completed');

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-scmd-cyber" size={32} />
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="p-4 space-y-6 pb-48"
    >
      <header className="flex justify-between items-center px-2">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tighter">{translations.security.patrol_route}</h1>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-scmd-silver/60 text-[10px] font-black uppercase tracking-[0.2em]">Ca sáng • Khu vực A</p>
            {isOffline ? (
              <span className="flex items-center gap-1 px-2 py-1 bg-scmd-alert/20 text-scmd-alert rounded-full text-[8px] font-black tracking-widest border border-scmd-alert/30">
                <WifiOff size={10} /> OFFLINE
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-1 bg-scmd-cyber/20 text-scmd-cyber rounded-full text-[8px] font-black tracking-widest border border-scmd-cyber/30">
                <Wifi size={10} /> ONLINE
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group cursor-pointer" onClick={syncOfflineData}>
            <div className={cn(
              "w-12 h-12 rounded-2xl bg-scmd-slate/80 flex items-center justify-center text-scmd-silver border border-slate-800 transition-all active:scale-90",
              isSyncing && "border-scmd-cyber text-scmd-cyber shadow-[0_0_15px_rgba(66,133,244,0.2)]",
              pendingCount > 0 && "border-scmd-cyber/50"
            )}>
              {isSyncing ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
            </div>
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 w-6 h-6 bg-scmd-cyber text-scmd-navy text-[10px] font-black rounded-full flex items-center justify-center border-2 border-scmd-navy animate-bounce">
                {pendingCount}
              </span>
            )}
          </div>
          <SCMDStatusBadge status="patrolling" />
        </div>
      </header>

      {/* Map Segment - Integrated into Navy Theme */}
      <div className="h-[220px] w-full rounded-[2.5rem] overflow-hidden border-2 border-slate-800 relative z-0 shadow-scmd-deep group">
        <TacticalMap 
          points={checkpoints.map(cp => ({
            id: cp.id,
            name: cp.name,
            lat: cp.latitude || 10.762622,
            lon: cp.longitude || 106.660172,
            status: cp.status === 'completed' ? 'ACTIVE' : 'INACTIVE',
            type: 'CHECKPOINT'
          }))}
          onPointClick={(point) => console.log('Clicked', point)}
        />
        <div className="absolute inset-0 pointer-events-none border-[6px] border-scmd-navy rounded-[2.5rem] mix-blend-overlay opacity-50" />
      </div>

      <div className="space-y-4 px-2">
        <div className="flex justify-between items-end mb-2">
          <h2 className="text-scmd-silver text-xs font-black uppercase tracking-widest bg-scmd-slate/50 px-3 py-1 rounded-md border border-slate-800/50">
            Lộ trình chi tiết
          </h2>
          <span className="text-[10px] text-scmd-silver/40 font-bold">
            {checkpoints.filter(c => c.status === 'completed').length}/{checkpoints.length} Hoàn tất
          </span>
        </div>
        
        {checkpoints.map((checkpoint, index) => {
          const isPendingTarget = index === checkpoints.findIndex(c => c.status === 'pending');
          const distVal = (currentLocation && checkpoint.latitude && checkpoint.longitude)
            ? calculateDistance(currentLocation.lat, currentLocation.lon, checkpoint.latitude, checkpoint.longitude)
            : null;
          const isNear = distVal !== null && distVal <= 50;

          return (
          <motion.div
            key={checkpoint.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <SCMDCard 
              className={cn(
                "p-5 flex flex-row items-center gap-5 border-2 transition-all duration-500 card-active",
                checkpoint.status === 'completed' 
                  ? "border-scmd-cyber/10 bg-scmd-slate/20 opacity-50 grayscale" 
                  : isPendingTarget
                    ? (isNear ? "border-scmd-cyber bg-scmd-cyber/10 scmd-glow" : "border-scmd-silver/20 bg-scmd-slate/60 shadow-lg shadow-black/20")
                    : "border-slate-800 bg-scmd-slate/30"
              )}
            >
              <div className={cn(
                "w-14 h-14 rounded-3xl flex items-center justify-center shrink-0 transition-all duration-700",
                checkpoint.status === 'completed' 
                  ? "bg-scmd-cyber/20 text-scmd-cyber" 
                  : isPendingTarget
                    ? (isNear ? "bg-scmd-cyber text-scmd-navy animate-pulse" : "bg-scmd-slate text-scmd-silver scale-110")
                    : "bg-scmd-navy text-slate-700"
              )}>
                {checkpoint.status === 'completed' ? <CheckCircle2 size={28} strokeWidth={2.5} /> : <MapPin size={28} />}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className={cn(
                  "font-black text-xl truncate transition-colors",
                  checkpoint.status === 'completed' ? "text-scmd-silver/50" : "text-scmd-silver"
                )}>{checkpoint.name}</h3>
                <div className="flex items-center gap-3 mt-1.5 text-xs">
                  <div className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    checkpoint.status === 'completed' ? "bg-scmd-cyber" : isPendingTarget ? "bg-scmd-cyber animate-ping" : "bg-slate-700"
                  )} />
                  <span className={cn(
                    "font-bold uppercase tracking-widest text-[10px]",
                    checkpoint.status === 'completed' ? "text-scmd-cyber/50" : "text-scmd-cyber"
                  )}>
                    {checkpoint.status === 'completed' ? "Đã xác thực" : "Chưa hoàn tất"}
                  </span>
                  
                  {distVal !== null && checkpoint.status !== 'completed' && (
                    <span className={cn(
                      "font-black px-2 py-0.5 rounded-md border border-slate-800/50",
                      isNear ? "text-scmd-cyber bg-scmd-cyber/5" : "text-scmd-silver/40 px-0 border-0"
                    )}>
                      Cách {Math.round(distVal)}m
                    </span>
                  )}
                </div>
              </div>
              {isPendingTarget && !isNear && (
                <div className="flex flex-col items-center justify-center text-scmd-silver/20 opacity-30">
                  <QrCode size={20} />
                  <span className="text-[8px] font-black mt-1">GẦN</span>
                </div>
              )}
            </SCMDCard>
          </motion.div>
        )})}
      </div>

      {/* Optimized Action Bar - Thumb Friendly (Floating above Nav) */}
      <div className="fixed bottom-[96px] left-0 right-0 z-30 pointer-events-none flex justify-center">
        <div className="max-w-md mx-auto w-full px-6 flex items-end justify-between gap-4 pointer-events-auto">
          
          {/* Thumb Zone Secondary: Map/GPS toggle */}
          <button
            onClick={() => {
              const el = document.querySelector('.group');
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-700 shadow-xl flex items-center justify-center text-slate-400 hover:text-white transition-all hover:-translate-y-1"
          >
            <MapPin size={20} />
          </button>

          {/* Primary Action: SCAN QR (Central, Huge Target) */}
          <div className="relative group mb-2">
            <button
              onClick={handleScan}
              disabled={scanning || verifying || isPatrolDone}
              className={cn(
                "w-20 h-20 rounded-full flex flex-col items-center justify-center transition-all relative z-10 border-[6px]",
                scanning || verifying
                  ? "bg-slate-800 text-slate-500 border-slate-900"
                  : isPatrolDone
                    ? "bg-blue-900/40 text-blue-400 border-slate-900 cursor-default"
                    : "bg-blue-600 text-white border-slate-900 shadow-[0_10px_40px_rgba(37,99,235,0.6)] hover:shadow-[0_15px_50px_rgba(37,99,235,0.8)] active:scale-95"
              )}
            >
              {scanning || verifying ? (
                <Loader2 className="animate-spin" size={28} />
              ) : isPatrolDone ? (
                <CheckCircle2 size={32} />
              ) : (
                <>
                  <QrCode size={30} strokeWidth={2.5} />
                  <span className="text-[10px] font-bold tracking-widest mt-0.5">QUÉT</span>
                </>
              )}
            </button>
            {!scanning && !verifying && !isPatrolDone && (
              <div className="absolute inset-0 -m-3 bg-blue-500/20 rounded-full animate-pulse blur-xl -z-0" />
            )}
          </div>

          {/* Thumb Zone Secondary: Send/Report */}
          <button
            onClick={handleSendReport}
            disabled={isSendDisabled}
            className={cn(
              "w-12 h-12 rounded-2xl bg-blue-100 text-blue-800 border border-blue-200 shadow-xl flex items-center justify-center transition-all hover:-translate-y-1",
              isSendDisabled && "opacity-40 grayscale cursor-not-allowed"
            )}
            title="Gửi báo cáo"
          >
            <Send size={20} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {selectedItemInfo && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedItemInfo(null)}
              className="absolute inset-0 bg-navy-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-navy-900 border border-slate-800 rounded-[32px] p-8 shadow-2xl"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-scmd-cyber/20 rounded-2xl flex items-center justify-center text-scmd-cyber">
                  <HelpCircle size={24} />
                </div>
                <button 
                  onClick={() => setSelectedItemInfo(null)}
                  className="p-2 text-slate-500 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <h3 className="text-xl font-black text-white mb-4">{selectedItemInfo.task}</h3>
              
              <div className="space-y-6">
                {selectedItemInfo.description && (
                  <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Mô tả</p>
                    <p className="text-sm text-slate-300 leading-relaxed">{selectedItemInfo.description}</p>
                  </div>
                )}
                
                {selectedItemInfo.expected_format && (
                  <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Định dạng yêu cầu</p>
                    <p className="text-sm text-scmd-cyber font-bold">{selectedItemInfo.expected_format}</p>
                  </div>
                )}

                {selectedItemInfo.instructions && (
                  <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                    <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                      <Zap size={12} /> Hướng dẫn thực hiện
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed ">
                      "{selectedItemInfo.instructions}"
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedItemInfo(null)}
                className="w-full mt-8 py-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl transition-all"
              >
                Đã hiểu
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeCheckpoint && (
          <motion.div
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            className="fixed inset-0 bg-scmd-navy z-[100] flex flex-col"
          >
            {/* Header - Navy Styled */}
            <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-scmd-slate/50 backdrop-blur-xl">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tighter">{activeCheckpoint.name}</h2>
                <p className="text-[10px] text-scmd-cyber font-black uppercase tracking-[0.2em] mt-1 opacity-80">Danh mục kiểm tra kỹ thuật</p>
              </div>
              <button 
                onClick={() => setActiveCheckpoint(null)}
                className="w-12 h-12 bg-scmd-slate rounded-2xl text-scmd-silver flex items-center justify-center border border-slate-700 active:scale-90 transition-all"
              >
                <X size={24} />
              </button>
            </div>

            {/* Checklist Content - Styled Cards */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 safe-area-bottom pb-40 no-scrollbar">
              <div className="px-2 mb-4">
                <div className="h-1 w-20 bg-scmd-cyber/30 rounded-full mb-2" />
                <p className="text-scmd-silver/50 text-xs font-bold leading-relaxed">Vui lòng hoàn thành tất cả các mục kiểm tra dưới đây để tiếp tục lộ trình.</p>
              </div>

              {(activeCheckpoint.check_items || []).map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <SCMDCard
                    className={cn(
                      "p-6 border-2 transition-all duration-500 flex items-center gap-6 min-h-[120px] card-active",
                      checklistValues[item.id] 
                        ? "bg-scmd-cyber/10 border-scmd-cyber/40 scmd-glow" 
                        : "bg-scmd-slate/40 border-slate-800/80"
                    )}
                    onClick={() => item.type === 'toggle' && toggleCheckItem(item.id)}
                  >
                    <div className={cn(
                      "w-16 h-16 rounded-[2rem] flex items-center justify-center shrink-0 transition-all duration-500",
                      checklistValues[item.id] ? "bg-scmd-cyber text-scmd-navy" : "bg-scmd-navy text-slate-600"
                    )}>
                      {checklistValues[item.id] ? <Check size={40} strokeWidth={3} /> : getTaskIcon(item.task)}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className={cn(
                          "font-black text-xl leading-tight transition-colors duration-500",
                          checklistValues[item.id] ? "text-scmd-cyber" : "text-scmd-silver"
                        )}>{item.task}</p>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedItemInfo(item);
                          }}
                          className="p-2 text-slate-500 hover:text-scmd-cyber transition-all active:scale-125"
                        >
                          <HelpCircle size={22} />
                        </button>
                      </div>
                      {item.required && !checklistValues[item.id] && (
                        <div className="flex items-center gap-1.5 mt-2">
                          <AlertCircle size={10} className="text-scmd-alert" />
                          <span className="text-[10px] font-black text-scmd-alert uppercase tracking-widest">Bắt buộc</span>
                        </div>
                      )}
                    </div>

                    {item.type === 'photo' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); takePhoto(item.id); }}
                        className={cn(
                          "w-20 h-20 rounded-2xl flex items-center justify-center transition-all shrink-0 border-2 overflow-hidden",
                          checklistValues[item.id] 
                            ? "border-scmd-cyber" 
                            : "bg-scmd-cyber text-scmd-navy border-scmd-cyber/50 shadow-scmd-glow"
                        )}
                      >
                        {checklistValues[item.id] ? (
                          <img 
                            src={checklistValues[item.id]} 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Camera size={36} />
                        )}
                      </button>
                    )}
                  </SCMDCard>
                </motion.div>
              ))}

              {(activeCheckpoint.check_items || []).length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-slate-600 space-y-6">
                  <div className="w-20 h-20 rounded-full bg-scmd-slate/30 flex items-center justify-center">
                    <ClipboardCheck size={48} className="opacity-40" />
                  </div>
                  <p className="text-center font-bold text-scmd-silver/30 leading-relaxed uppercase tracking-widest text-[10px]">
                    Mục tiêu này không có checklist.<br/>Hết sức đơn giản, bấm hoàn tất ngay.
                  </p>
                </div>
              )}
            </div>

            {/* Footer Action - Thumb Friendly (Floating with Blur) */}
            <div className="fixed bottom-0 left-0 right-0 p-8 pt-12 bg-gradient-to-t from-scmd-navy via-scmd-navy to-transparent z-50">
              <button
                onClick={handleCompleteCheckpoint}
                disabled={isSendDisabled}
                className={cn(
                  "w-full h-20 rounded-[2.5rem] font-black text-2xl uppercase tracking-[0.2em] transition-all duration-500 flex items-center justify-center gap-4 border-b-8 active:border-b-0 active:translate-y-2",
                  !isSendDisabled 
                    ? "bg-scmd-cyber text-scmd-navy border-scmd-cyber/50 shadow-[0_0_60px_rgba(66,133,244,0.3)]" 
                    : "bg-scmd-slate/50 text-slate-700 border-slate-800 opacity-50"
                )}
              >
                {isCompleting || isAnalyzing ? (
                  <div className="flex items-center gap-4">
                    <Loader2 className="animate-spin" size={32} />
                    <span className="text-[12px] font-black uppercase tracking-widest animate-pulse">
                      {isAnalyzing ? "AI Analyzing..." : "Uploading..."}
                    </span>
                  </div>
                ) : (
                  <>
                    <Send size={32} />
                    HOÀN THÀNH
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className={cn(
              "fixed bottom-48 left-4 right-4 p-4 rounded-xl shadow-lg text-center font-medium z-50 flex items-center justify-center gap-2",
              message.type === 'success' ? "bg-emerald-600 text-white" : 
              message.type === 'warning' ? "bg-yellow-500 text-slate-900" : "bg-red-600 text-white"
            )}
          >
            {message.type === 'warning' && <AlertCircle size={18} />}
            {message.text}
            <button 
              onClick={() => setMessage(null)}
              className="absolute top-1 right-2 text-white/50"
            >
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

