const { GoogleGenerativeAI } = require("@google/generative-ai");

async function generateJson(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    const error = new Error("AI features are not configured. Add GEMINI_API_KEY to the backend environment.");
    error.status = 503;
    throw error;
  }
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = client.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: { responseMimeType: "application/json", temperature: 0.35 }
  });
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  try {
    return JSON.parse(text);
  } catch (_error) {
    const error = new Error("The AI returned an unreadable response. Please try again.");
    error.status = 502;
    throw error;
  }
}

module.exports = { generateJson };
