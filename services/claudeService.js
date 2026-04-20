const { buildPrompt, parseAIResponse } = require("./aiHelpers");
const Anthropic = require("@anthropic-ai/sdk");

const anthropic = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY });

// ✅ customPrompt add kiya
const reviewWithClaude = async (code, language, customPrompt = "") => {
  const prompt = buildPrompt(code, language, customPrompt);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
    system: `You are an expert code reviewer. Always respond in valid JSON only. No markdown, no explanation outside JSON.`,
  });

  const raw = response.content[0].text;
  return parseAIResponse(raw);
};

module.exports = { reviewWithClaude };