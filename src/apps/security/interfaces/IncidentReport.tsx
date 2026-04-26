import React, { useState } from 'react';
import { Camera, Send, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { apiFetch } from '../../../lib/api';
import { addToSyncQueue } from '../../../lib/db';
import { signData } from '../../../lib/crypto';
import translations from '../../common/constants/translations.json';
import { SCMDButton } from '../../common/interfaces/components/SCMDButton';
import { SCMDCard } from '../../common/interfaces/components/SCMDCard';
// SCMDInput removed because it was unused

export const IncidentReport: React.FC = () => {
  const [image, setImage] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<{ severity: string, advice: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const tenantId = localStorage.getItem('tenant_id') || 'default';
  const deviceSecret = localStorage.getItem('device_secret') || 'SCMD_SECRET_2026';

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        analyzeImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeImage = async (base64: string) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is not set. AI analysis skipped.");
      setResult({ severity: "N/A", advice: "Vui lòng cấu hình API Key để sử dụng tính năng phân tích AI." });
      return;
    }

    setAnalyzing(true);
    try {
      const ai = new GoogleGenAI({ apiKey });
      const base64Data = base64.split(',')[1];
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { mimeType: "image/jpeg", data: base64Data } },
            { text: "Bạn là chuyên gia an ninh. Hãy phân tích hình ảnh sự cố này và trả về JSON với 2 trường: 'severity' (Thấp/Trung bình/Cao) và 'advice' (Lời khuyên ngắn gọn cho bảo vệ). Trả về duy nhất JSON." }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              severity: { type: Type.STRING },
              advice: { type: Type.STRING }
            },
            required: ["severity", "advice"]
          }
        }
      });

      const text = response.text ?? '{}';
      const data = JSON.parse(text);
      setResult(data);
    } catch (error) {
      console.error("AI Analysis failed", error);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    const idempKey = 'incident-' + Date.now() + '-' + Math.random().toString(36).substring(7);
    const reportPayload = {
      type: description || 'Khác',
      severity: result?.severity || 'Thấp',
      description,
      imageUri: image
    };

    if (!navigator.onLine) {
      try {
        const t = Date.now();
        const signature = await signData(JSON.stringify(reportPayload) + t, deviceSecret);
        
        await addToSyncQueue({
          type: 'INCIDENT',
          tenantId,
          data: reportPayload,
          timestamp: t,
          signature,
          retryCount: 0,
          status: 'PENDING'
        });
        setSubmitted(true);
      } catch (err) {
        console.error(err);
        alert('Lỗi lưu ngoại tuyến.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    try {
      await apiFetch('/api/security/incidents', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempKey
        },
        body: JSON.stringify(reportPayload)
      });

      setSubmitted(true);
    } catch (err) {
      console.error(err);
      alert('Không thể báo cáo sự cố lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center h-full p-6 text-center space-y-4"
      >
        <div className="w-20 h-20 bg-scmd-safety/20 text-scmd-safety rounded-full flex items-center justify-center">
          <CheckCircle size={48} />
        </div>
        <h2 className="text-2xl font-bold">{translations.security.report_success}</h2>
        <p className="text-slate-400">Thông tin đã được gửi về trung tâm điều hành.</p>
        <SCMDButton onClick={() => setSubmitted(false)} className="w-full mt-8">Ghi nhận mới</SCMDButton>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="p-4 space-y-8 pb-48"
    >
      <header className="px-2">
        <h1 className="text-3xl font-black text-white tracking-tighter">{translations.security.incident_report}</h1>
        <p className="text-scmd-silver/50 text-[10px] font-black uppercase tracking-[0.2rem] mt-2 opacity-80">Ghi nhận thông tin thực địa • TRUNG TÂM PHẢN ỨNG</p>
      </header>

      <div className="space-y-6 px-2">
        <div className="relative aspect-video bg-scmd-slate/40 rounded-scmd-xl border-2 border-dashed border-white/10 flex items-center justify-center overflow-hidden group hover:border-scmd-primary transition-all shadow-scmd-deep">
          {image ? (
            <img src={image} alt="Incident" className="w-full h-full object-cover" />
          ) : (
            <label className="flex flex-col items-center gap-4 cursor-pointer">
              <div className="w-20 h-20 bg-scmd-navy rounded-scmd-md flex items-center justify-center text-slate-600 group-hover:text-scmd-primary transition-all border border-white/5">
                <Camera size={40} />
              </div>
              <span className="text-slate-500 font-bold text-xs uppercase tracking-widest">Chụp ảnh / Tải lên</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
          )}
          {analyzing && (
            <div className="absolute inset-0 bg-scmd-navy/80 backdrop-blur-md flex flex-col items-center justify-center gap-4">
              <div className="relative">
                <Loader2 className="animate-spin text-scmd-primary" size={48} />
                <div className="absolute inset-0 bg-scmd-primary/10 rounded-full blur-xl animate-pulse" />
              </div>
              <span className="text-scmd-primary font-black text-[10px] uppercase tracking-[0.3em] animate-pulse">AI ANALYZING...</span>
            </div>
          )}
        </div>

        {result && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <SCMDCard 
              className={cn(
                "p-6 border-2 flex gap-5 scmd-glow transition-all duration-500 rounded-scmd-lg",
                result.severity === 'Cao' ? "bg-scmd-error/10 border-scmd-error/40 shadow-[0_0_30px_rgba(239,68,68,0.15)]" : 
                result.severity === 'Trung bình' ? "bg-scmd-warning/10 border-scmd-warning/40" : 
                "bg-scmd-primary/10 border-scmd-primary/40 shadow-[0_0_30px_rgba(37,99,235,0.15)]"
              )}
            >
              <div className={cn(
                "w-12 h-12 rounded-scmd-md flex items-center justify-center shrink-0 border border-white/5",
                result.severity === 'Cao' ? "bg-scmd-error text-white" : 
                result.severity === 'Trung bình' ? "bg-scmd-warning text-white" : 
                "bg-scmd-primary text-white"
              )}>
                <AlertCircle size={24} />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-black uppercase text-scmd-silver/50 tracking-widest">Mức độ rủi ro</span>
                  <span className={cn(
                    "px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border",
                    result.severity === 'Cao' ? "bg-scmd-error/20 text-scmd-error border-scmd-error/30" : 
                    result.severity === 'Trung bình' ? "bg-scmd-warning/20 text-scmd-warning border-scmd-warning/30" : 
                    "bg-scmd-primary/20 text-scmd-primary border-scmd-primary/30"
                  )}>{result.severity}</span>
                </div>
                <p className="text-scmd-silver font-bold mt-2 leading-relaxed  opacity-90 uppercase text-[11px]">"{result.advice}"</p>
              </div>
            </SCMDCard>
          </motion.div>
        )}

        <div className="space-y-4">
          <label className="text-[10px] font-black text-scmd-silver/40 uppercase tracking-widest px-1">Phân loại sự cố</label>
          <div className="grid grid-cols-2 gap-3">
            {['Cháy nổ', 'Trộm cắp', 'Gây rối', 'Hư hỏng', 'Đột nhập', 'Khác'].map((type) => (
              <button
                key={type}
                onClick={() => setDescription(prev => prev.includes(type) ? prev : prev ? `${prev}, ${type}` : type)}
                className={cn(
                  "h-14 rounded-2xl border-2 font-black text-xs uppercase tracking-widest transition-all duration-300 active:scale-95 flex items-center justify-center",
                  description.includes(type) 
                    ? "bg-scmd-primary border-scmd-primary text-white shadow-scmd-glow" 
                    : "bg-scmd-slate/50 border-white/5 text-slate-500"
                )}
              >
                {type}
              </button>
            ))}
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-scmd-slate/30 border-2 border-white/5 rounded-scmd-xl p-6 h-32 focus:border-scmd-primary/30 outline-none transition-all text-scmd-silver text-sm ring-0 placeholder:text-slate-800"
            placeholder="Mô tả chi tiết diễn biến..."
          />
        </div>

        {/* Thumb-first Action Button */}
        <div className="fixed bottom-0 left-0 right-0 p-8 pt-12 bg-gradient-to-t from-scmd-navy via-scmd-navy/90 to-transparent z-50">
          <button
            onClick={handleSubmit}
            disabled={!image || submitting}
            className={cn(
              "w-full h-20 rounded-scmd-xl font-black text-2xl uppercase tracking-[0.2em] transition-all duration-500 flex items-center justify-center gap-4 border-b-8 active:border-b-0 active:translate-y-2 ",
              !(!image || submitting)
                ? "bg-scmd-primary text-white border-scmd-primary/30 shadow-[0_0_60px_rgba(37,99,235,0.2)]" 
                : "bg-scmd-slate/50 text-slate-700 border-white/5 opacity-50"
            )}
          >
            {submitting ? (
              <div className="flex items-center gap-4">
                <Loader2 className="animate-spin text-white" size={32} />
                <span className="text-[12px] font-black ">SENDING...</span>
              </div>
            ) : (
              <>
                <Send size={32} />
                BÁO CÁO PRO
              </>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
};

