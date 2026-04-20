const { buildPrompt, buildCustomPrompt, parseAIResponse } = require("./aiHelpers");
const Groq = require("groq-sdk");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Normal Review
const reviewWithGroq = async (code, language) => {
  const prompt = buildPrompt(code, language);

  const response = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: "You are an expert code reviewer. Always respond in valid JSON only. No markdown, no explanation outside JSON." },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    max_tokens: 3000,
  });

  return parseAIResponse(response.choices[0].message.content);
};

// Normal Review Streaming
const reviewWithGroqStream = async (code, language, onChunk) => {
  const prompt = buildPrompt(code, language);

  const stream = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: "You are an expert code reviewer. Always respond in valid JSON only. No markdown, no explanation outside JSON." },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    max_tokens: 3000,
    stream: true,
  });

  let fullText = "";
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content || "";
    fullText += delta;
    onChunk(delta);
  }

  return parseAIResponse(fullText);
};

// ✅ Custom Prompt Streaming
const runCustomPromptStream = async (code, language, userPrompt, onChunk) => {
  const prompt = buildCustomPrompt(code, language, userPrompt);

  const stream = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: "You are an expert programmer. Always respond in valid JSON only. No markdown, no explanation outside JSON." },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    max_tokens: 4000,
    stream: true,
  });

  let fullText = "";
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content || "";
    fullText += delta;
    onChunk(delta);
  }

  return parseAIResponse(fullText);
};

module.exports = { reviewWithGroq, reviewWithGroqStream, runCustomPromptStream };