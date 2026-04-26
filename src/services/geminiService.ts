export interface AnomalyResult {
  isAnomaly: boolean;
  reason: string;
  confidence: number;
}

export interface BehaviorAnomaly {
  staffId: string;
  type: 'speed' | 'missed' | 'pattern' | 'fraud';
  description: string;
  severity: 'low' | 'medium' | 'high';
  suggestedAction: string;
}

/**
 * "The Watcher" - AI Anomaly Detection Service (Resilient Proxy)
 * Calls the backend which implements Circuit Breakers (opossum) 
 * and fallback logic for increased system resilience.
 */
export const analyzePatrolAnomaly = async (
  gpsTrajectory: { lat: number; lon: number; timestamp: string }[],
  imageUri?: string
): Promise<AnomalyResult> => {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch('/api/ai/analyze-patrol', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ gpsTrajectory, imageUri })
    });

    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Gemini Proxy Analysis Error:", error);
    return {
      isAnomaly: true, // Fail safe: manual review
      reason: "⚠️ Không thể kết nối với dịch vụ AI. Bản tin này được chuyển sang trạng thái: CHỜ DUYỆT THỦ CÔNG.",
      confidence: 0
    };
  }
};

/**
 * Behavior Analysis Proxy
 */
export const analyzeBehaviorAnomaly = async (
  logs: any[],
  checkpoints: any[],
  staffList: any[]
): Promise<BehaviorAnomaly[]> => {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch('/api/ai/analyze-behavior', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ logs, checkpoints, staffList })
    });

    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Gemini Proxy Behavior Analysis Error:", error);
    return [];
  }
};
