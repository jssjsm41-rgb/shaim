
import { GoogleGenAI, Type } from "@google/genai";
import { Question, Language } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const fetchNewQuestion = async (level: number, lang: Language = 'ar'): Promise<Question> => {
  const difficulties = lang === 'ar' ? ['سهل', 'متوسط', 'صعب'] : ['Easy', 'Medium', 'Hard'];
  const difficulty = difficulties[Math.min(Math.floor(level / 3), 2)];

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Generate a professional trivia question in ${lang === 'ar' ? 'Arabic' : 'English'}. 
    Difficulty Level: ${difficulty}. 
    Category: Science, History, General Culture, or Tech. 
    Make it interesting and unique.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: {
            type: Type.OBJECT,
            properties: {
              A: { type: Type.STRING },
              B: { type: Type.STRING },
              C: { type: Type.STRING },
              D: { type: Type.STRING },
            },
            required: ["A", "B", "C", "D"]
          },
          correctAnswer: { type: Type.STRING, enum: ["A", "B", "C", "D"] },
          explanation: { type: Type.STRING, description: lang === 'ar' ? "شرح مختصر" : "Short explanation" },
          category: { type: Type.STRING },
          difficulty: { type: Type.STRING }
        },
        required: ["question", "options", "correctAnswer", "explanation", "category"]
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("Connection Error");
  return JSON.parse(text) as Question;
};
