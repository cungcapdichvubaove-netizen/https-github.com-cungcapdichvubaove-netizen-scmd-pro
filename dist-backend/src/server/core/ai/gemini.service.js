import { GoogleGenAI, Type } from "@google/genai";
import CircuitBreaker from 'opossum';
import { logger } from '../logger/index.js';
// Initialize Gemini AI
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
/**
 * Core Gemini Logic for Anomaly Detection
 */
async function analyzePatrolAnomalyInternal(gpsTrajectory, imageUri) {
    const prompt = `
    Bạn là "The Watcher" - Hệ thống AI giám sát an ninh cao cấp.
    Hãy phân tích dữ liệu tuần tra sau đây để tìm điểm bất thường:
    
    1. Quỹ đạo GPS: ${JSON.stringify(gpsTrajectory)}
    2. Hình ảnh báo cáo: ${imageUri ? "Đã cung cấp" : "Không có"}
    
    Các tiêu chí kiểm tra:
    - Tốc độ di chuyển: Nếu khoảng cách giữa các điểm GPS quá lớn trong thời gian ngắn (ví dụ: di chuyển > 20km/h trong tòa nhà), đó là bất thường.
    - Tính trung thực: Nếu hình ảnh không khớp với vị trí GPS hoặc có dấu hiệu giả mạo.
    
    Trả về kết quả dưới dạng JSON.
  `;
    const contents = [{ text: prompt }];
    if (imageUri) {
        const base64Data = imageUri.includes(',') ? imageUri.split(',')[1] : imageUri;
        contents.push({
            inlineData: {
                mimeType: "image/jpeg",
                data: base64Data
            }
        });
    }
    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: contents },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    isAnomaly: { type: Type.BOOLEAN, description: "True nếu phát hiện bất thường" },
                    reason: { type: Type.STRING, description: "Lý do chi tiết bằng tiếng Việt" },
                    confidence: { type: Type.NUMBER, description: "Độ tin tưởng từ 0-1" }
                },
                required: ["isAnomaly", "reason", "confidence"]
            }
        }
    });
    const text = response.text;
    if (!text)
        throw new Error("Empty response from Gemini");
    return JSON.parse(text);
}
/**
 * CIRCUIT BREAKER CONFIGURATION
 * Prevents cascading failures when Gemini API is down or rate-limited.
 */
const anomalyBreakerOptions = {
    timeout: 30000, // 30 seconds
    errorThresholdPercentage: 50, // Open if 50% requests fail
    resetTimeout: 60000 // Wait 1 minute before trying again
};
const anomalyBreaker = new CircuitBreaker(analyzePatrolAnomalyInternal, anomalyBreakerOptions);
// FALLBACK LOGIC
anomalyBreaker.fallback(() => {
    logger.warn('Gemini Circuit Breaker OPEN: Falling back to manual review state.');
    return {
        isAnomaly: true, // Mark as suspicious to trigger manual review
        reason: "⚠️ Hệ thống AI đang tạm nghỉ để bảo trì. Bản tin này được chuyển sang trạng thái: CHỜ DUYỆT THỦ CÔNG.",
        confidence: 0
    };
});
export const GeminiService = {
    analyzePatrolAnomaly: (gps, img) => anomalyBreaker.fire(gps, img),
    analyzeBehaviorAnomaly: (logs, checkpoints, staffList) => behaviorBreaker.fire(logs, checkpoints, staffList),
    analyzeMonthlyStrategy: (data) => strategyBreaker.fire(data)
};
/**
 * Monthly Strategic Analysis Logic
 */
async function analyzeMonthlyStrategyInternal(data) {
    const prompt = `
    Bạn là "The Chief Strategist" - Chuyên gia tư vấn cấp cao cho các công ty dịch vụ bảo vệ.
    Nhiệm vụ: Phân tích báo cáo tháng ${data.month} để tối ưu hóa vận hành và giảm thiểu rủi ro.

    Dữ liệu (tháng ${data.month}):
    - Chấm công: ${data.attendanceLogs.length} lượt.
    - Tuần tra: ${data.patrolLogs.length} lượt quét QR.
    - Sự cố: ${data.incidents.length} vụ việc.
    - Tổng nhân sự: ${data.staffCount}.

    Hãy phân tích sâu và trả về JSON:
    1. Tóm tắt tình hình vận hành (summary).
    2. Điểm rủi ro gian lận (fraudRiskScore 0-100) và chi tiết (fraudDetails) - dựa trên các lượt chấm công không hợp lệ hoặc patrol log quá gần nhau.
    3. Điểm hiệu quả (efficiencyScore 0-100) - dựa trên độ phủ tuần tra.
    4. Top nhân viên xuất sắc.
    5. Các vấn đề nghiêm trọng cần xử lý ngay (criticalIssues).
    6. Đề xuất chiến lược (recommendations) cho tháng tới để tiết kiệm chi phí và tăng chất lượng dịch vụ.

    Ngôn ngữ: Tiếng Việt văn phong chuyên nghiệp.
  `;
    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    summary: { type: Type.STRING },
                    fraudRiskScore: { type: Type.NUMBER },
                    fraudDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
                    efficiencyScore: { type: Type.NUMBER },
                    topPerformers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    criticalIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
                    recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["summary", "fraudRiskScore", "fraudDetails", "efficiencyScore", "topPerformers", "criticalIssues", "recommendations"]
            }
        }
    });
    const text = response.text ?? '{}';
    return JSON.parse(text);
}
/**
 * Behavior Anomaly Detection Logic
 */
async function analyzeBehaviorAnomalyInternal(logs, checkpoints, staffList) {
    const prompt = `
    Bạn là "The Behavioral Analyst" - Chuyên viên phân tích tâm lý và hành vi nhân sự.
    Hãy phân tích các nhật ký hoạt động sau để tìm các dấu hiệu gian lận hoặc thiếu chuyên nghiệp:
    
    1. Logs: ${JSON.stringify(logs.slice(0, 20))}... (Trích đoạn)
    2. Điểm kiểm soát: ${checkpoints.length} điểm.
    3. Nhân sự: ${staffList.length} người.
    
    Hãy tìm các mẫu hành vi như:
    - Di chuyển quá nhanh giữa các điểm (speed).
    - Bỏ qua các điểm kiểm soát quan trọng (missed).
    - Mẫu di chuyển lặp đi lặp lại một cách máy móc (pattern).
    - Dấu hiệu sử dụng phần mềm giả lập GPS (fraud).
    
    Trả về mảng JSON chứa các đối tượng BehaviorAnomaly.
  `;
    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        staffId: { type: Type.STRING },
                        type: { type: Type.STRING, enum: ['speed', 'missed', 'pattern', 'fraud'] },
                        description: { type: Type.STRING },
                        severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
                        suggestedAction: { type: Type.STRING }
                    },
                    required: ["staffId", "type", "description", "severity", "suggestedAction"]
                }
            }
        }
    });
    const text = response.text ?? '[]';
    return JSON.parse(text);
}
const behaviorBreaker = new CircuitBreaker(analyzeBehaviorAnomalyInternal, anomalyBreakerOptions);
behaviorBreaker.fallback(() => []);
const strategyBreaker = new CircuitBreaker(analyzeMonthlyStrategyInternal, anomalyBreakerOptions);
strategyBreaker.fallback(() => ({
    summary: "Sẵn sàng phân tích dữ liệu tháng...",
    fraudRiskScore: 0,
    fraudDetails: ["Hệ thống AI đang được bảo trì."],
    efficiencyScore: 0,
    topPerformers: [],
    criticalIssues: ["Không thể kết nối AI lúc này"],
    recommendations: ["Vui lòng kiểm tra lại cấu hình API."]
}));
