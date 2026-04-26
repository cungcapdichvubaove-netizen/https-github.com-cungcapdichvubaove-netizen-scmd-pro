import React, { useEffect, useRef, useState } from 'react';
import { Map as MapIcon, Route, MapPin, AlertCircle, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../../lib/utils';
// Declare Leaflet as a global variable since it's loaded via CDN
declare const L: any;

interface MapPoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  status: 'ACTIVE' | 'INACTIVE' | 'SOS';
  type?: 'CHECKPOINT' | 'ALERT';
  description?: string;
  lastPatrol?: {
    time: string;
    staff: string;
  } | null;
}

interface TacticalMapProps {
  points: MapPoint[];
  onPointClick: (point: MapPoint) => void;
}

export const TacticalMap: React.FC<TacticalMapProps> = ({ points, onPointClick }) => {
  const [viewMode, setViewMode] = useState<'MAP' | 'SCHEMATIC'>('SCHEMATIC');
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});

  useEffect(() => {
    if (viewMode !== 'MAP' || !mapContainerRef.current || typeof L === 'undefined') return;

    if (!mapInstanceRef.current) {
      // Initialize map
      mapInstanceRef.current = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: true
      }).setView([10.762622, 106.660172], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(mapInstanceRef.current);

      // Add zoom control at bottom right for Thumb-first UI
      L.control.zoom({
        position: 'bottomright'
      }).addTo(mapInstanceRef.current);
    }

    // Update markers
    const currentMap = mapInstanceRef.current;
    
    // Clear old markers
    Object.values(markersRef.current).forEach(marker => currentMap.removeLayer(marker));
    markersRef.current = {};

    points.forEach(point => {
      const isAlert = point.type === 'ALERT';
      const iconHtml = `
        <div class="relative">
          ${point.status === 'SOS' ? '<div class="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-75"></div>' : ''}
          <div class="w-8 h-8 rounded-xl flex items-center justify-center shadow-2xl transition-all border-2 ${
            point.status === 'SOS' ? 'bg-red-500 border-white text-white' :
            point.status === 'ACTIVE' ? 'bg-emerald-500 border-emerald-500/50 text-white' :
            'bg-slate-800 border-slate-700 text-slate-500'
          }">
            ${isAlert ? 
              '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' :
              '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>'
            }
          </div>
          <div class="absolute top-full mt-1 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <span class="px-2 py-0.5 bg-slate-900/80 backdrop-blur-md rounded-md text-[8px] font-black ${isAlert ? 'text-red-400 border-red-500/30' : 'text-slate-300 border-slate-700/50'} uppercase tracking-widest border">
              ${point.name}
            </span>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: 'custom-div-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker([point.lat, point.lon], { icon: customIcon })
        .addTo(currentMap)
        .on('click', () => onPointClick(point));
      
      markersRef.current[point.id] = marker;
    });

    // Fit bounds if points exist
    if (points.length > 0) {
      const group = L.featureGroup(Object.values(markersRef.current));
      currentMap.fitBounds(group.getBounds().pad(0.2));
    }
  }, [points, onPointClick, viewMode]);

  // Clean up map when unmounting or switching to schematic
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current && viewMode === 'SCHEMATIC') {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [viewMode]);


  return (
    <div className="relative w-full h-full bg-scmd-navy rounded-scmd-xl border border-white/5 overflow-hidden group flex flex-col">
      {/* Top Toggle Bar */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex bg-slate-900/80 backdrop-blur-md p-1 rounded-xl border border-white/10 shadow-xl">
        <button 
          onClick={() => setViewMode('MAP')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[10px] font-bold tracking-widest transition-all ${viewMode === 'MAP' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
        >
          <MapIcon size={12} />
          BẢN ĐỒ
        </button>
        <button 
          onClick={() => setViewMode('SCHEMATIC')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[10px] font-bold tracking-widest transition-all ${viewMode === 'SCHEMATIC' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
        >
          <Route size={12} />
          SƠ ĐỒ
        </button>
      </div>

      {viewMode === 'MAP' ? (
        <>
          <div ref={mapContainerRef} className="w-full h-full z-0 flex-1 filter grayscale contrast-125 brightness-75" />
          
          {/* Legend */}
          <div className="absolute bottom-2 left-2 right-2 flex justify-center gap-4 bg-slate-900/80 backdrop-blur-md p-2 rounded-xl border border-white/10 shadow-xl overflow-hidden flex-wrap">
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
              <span className="text-[8px] font-bold text-slate-300 uppercase tracking-widest">Đã xong</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-2 h-2 rounded-full bg-slate-600" />
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Đang chờ</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
              <span className="text-[8px] font-bold text-red-400 uppercase tracking-widest">Sự cố</span>
            </div>
          </div>

          {/* Map Controls Overlay */}
          <div className="absolute top-6 right-6 z-10 hidden sm:flex flex-col gap-2">
            <div className="px-4 py-2 bg-scmd-slate/60 backdrop-blur-xl rounded-xl border border-white/5 text-scmd-cyber/60">
              <span className="text-[10px] font-black tracking-widest">OSM-SEC-GEOS</span>
            </div>
          </div>
        </>
      ) : (
        /* Schematic View - Enhanced with technical details */
        <div className="flex-1 w-full h-full flex items-center justify-start overflow-x-auto overflow-y-hidden px-12 no-scrollbar bg-scmd-navy relative">
           
           <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_#1A2133_0%,_#0D1324_100%)]"></div>
           <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-[0.05]"></div>

           <div className="flex items-center relative z-10 mx-auto min-w-max">
             {points.map((pt, i) => {
               const isAlert = pt.type === 'ALERT';
               return (
                 <div key={pt.id} className="flex items-center group/node shrink-0">
                   <div 
                     className="relative cursor-pointer flex flex-col items-center group-hover/node:-translate-y-3 transition-all duration-500"
                     onClick={() => onPointClick(pt)}
                   >
                     {/* Node Container */}
                     <div className="w-28 flex flex-col items-center">
                       {pt.status === 'SOS' && (
                         <div className="absolute top-0 w-16 h-16 bg-scmd-alert rounded-full animate-ping opacity-20 mt-[-8px]"></div>
                       )}
                       
                       <div className={cn(
                        "w-14 h-14 rounded-[1.5rem] flex items-center justify-center border-2 shadow-2xl transition-all duration-500 relative z-10",
                        pt.status === 'SOS' ? "bg-scmd-alert border-scmd-alert/50 text-white" : 
                        pt.status === 'ACTIVE' ? "bg-scmd-cyber border-scmd-cyber/50 text-white" : 
                        "bg-scmd-slate border-slate-700 text-slate-500"
                       )}>
                         {isAlert ? <AlertCircle size={24} /> : <MapPin size={24} />}
                         {pt.status === 'ACTIVE' && (
                            <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-white rounded-full flex items-center justify-center border-2 border-scmd-navy">
                              <CheckCircle2 size={12} className="text-scmd-navy" strokeWidth={3} />
                            </div>
                         )}
                       </div>
                       
                       <div className="mt-5 text-center px-2">
                         <div className="text-[12px] font-black text-scmd-silver line-clamp-1 uppercase tracking-tight">{pt.name}</div>
                         <div className={cn(
                            "text-[8px] font-black tracking-[0.2em] mt-1.5 px-2 py-0.5 rounded-full border inline-block whitespace-nowrap",
                            pt.status === 'ACTIVE' ? "text-scmd-cyber border-scmd-cyber/30 bg-scmd-cyber/5" : 
                            pt.status === 'SOS' ? "text-scmd-alert border-scmd-alert/30 bg-scmd-alert/5" : 
                            "text-slate-600 border-slate-800 bg-slate-900/50"
                         )}>
                           {pt.status === 'ACTIVE' ? 'VERIFIED' : pt.status === 'SOS' ? 'BREACH' : 'SCANNING'}
                         </div>
                       </div>
                     </div>
                   </div>
                   
                   {/* Connection Line with Flow Animation */}
                   {i < points.length - 1 && (
                     <div className="w-16 sm:w-24 lg:w-32 h-1.5 mx-[-16px] bg-slate-800/50 rounded-full relative overflow-hidden z-0 shadow-inner border border-white/5">
                       {pt.status === 'ACTIVE' && (
                         <motion.div 
                          initial={{ x: '-100%' }}
                          animate={{ x: points[i+1]?.status === 'ACTIVE' ? '0%' : '-50%' }}
                          className="absolute inset-0 bg-scmd-cyber shadow-[0_0_15px_rgba(66,133,244,0.4)]"
                         />
                       )}
                       <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />
                     </div>
                   )}
                 </div>
               );
             })}
           </div>
        </div>
      )}
    </div>
  );
};
