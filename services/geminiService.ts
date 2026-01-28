import { GoogleGenAI } from "@google/genai";
import { AiStatus } from "../types";

const apiKey = process.env.API_KEY || ''; 

export const generateAhpAnalysis = async (
  criteriaNames: string[],
  weights: number[],
  cr: number,
  goal: string,
  expertName?: string
): Promise<{ text: string; status: AiStatus }> => {
  if (!apiKey) {
    return { text: "缺少 API Key。", status: AiStatus.ERROR };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    // Switch to Chinese Prompt
    const prompt = `
      作为一个决策科学专家 (Decision Science Expert)，请分析以下 AHP (层次分析法) 的计算结果。
      
      决策目标: ${goal}
      ${expertName ? `当前分析对象: ${expertName} 的判断矩阵` : "分析对象: 综合群决策结果"}
      一致性比率 (CR): ${cr.toFixed(4)} (${cr < 0.1 ? "通过 (Passed)" : "未通过 (Failed)"})
      
      准则权重计算结果:
      ${criteriaNames.map((name, i) => `- ${name}: ${(weights[i] * 100).toFixed(2)}%`).join('\n')}
      
      请提供以下几点分析（请使用中文回答）:
      1. 简要评价判断的一致性 (如果是 "综合结果"，请评价群决策的有效性)。
      2. 指出哪些是最关键的决策准则（权重最高的），这对于实现 "${goal}" 意味着什么？
      3. 一句总结性的专业建议。
      
      请保持回答专业、简洁（200字以内）。
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return { text: response.text || "未能生成回答。", status: AiStatus.SUCCESS };
  } catch (error) {
    console.error("Gemini API Error:", error);
    return { text: "AI 分析生成失败。", status: AiStatus.ERROR };
  }
};
