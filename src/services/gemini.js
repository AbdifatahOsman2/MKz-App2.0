// Calls Google's Gemini and returns parsed JSON. The key comes from .env through app.config.js.
import Constants from 'expo-constants';

// The first is an alias that follows Google's current small model; the second is a fixed fallback
const MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite'];
const TIMEOUT_MS = 30000;

export const hasGeminiKey = () => Boolean(Constants.expoConfig?.extra?.geminiApiKey);

export async function askGemini(prompt, schema) {
  const key = (Constants.expoConfig?.extra?.geminiApiKey || '').trim();
  if (!key) throw new Error('no-key');

  let failure;
  for (const model of MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Gemini ${response.status}`);
      const data = await response.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      return JSON.parse(text);
    } catch (error) {
      failure = error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw failure;
}
