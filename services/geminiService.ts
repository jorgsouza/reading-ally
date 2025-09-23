
import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export async function translateText(text: string, targetLanguage: string): Promise<string> {
  if (!text) {
    return "";
  }
  
  try {
    const prompt = `Translate the following text to ${targetLanguage}. Provide only the translation, without any additional comments, introductory phrases, or explanations.
    
    Text to translate: "${text}"`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    return response.text.trim();

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    // Propagate the original error message for better handling upstream.
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}
