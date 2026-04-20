// ✅ Normal Review Prompt
const buildPrompt = (code, language) => {
  return `
Review the following ${language !== "auto" ? language : ""} code and respond ONLY in this exact JSON format:

{
  "language": "detected language name",
  "score": <number 0-100>,
  "summary": "2-3 line overall summary of the code quality",
  "issues": [
    {
      "line": <line number or null>,
      "severity": "critical" | "warning" | "info",
      "message": "what is wrong",
      "suggestion": "how to fix it"
    }
  ],
  "positives": ["thing done well 1"]
}

Rules:
- score 90-100: excellent, below 50: poor
- Be specific with line numbers

Code:
\`\`\`
${code}
\`\`\`
`;
};

// ✅ Custom Prompt — updated
const buildCustomPrompt = (code, language, userPrompt) => {
  return `
You are an expert AI assistant. The user has given you a specific instruction.

USER INSTRUCTION: ${userPrompt}

${code && code.trim() && code.trim() !== "// Paste your code here..."
  ? `Code (${language !== "auto" ? language : "auto-detect language"}):\n\`\`\`\n${code}\n\`\`\``
  : "No code provided."}

Respond ONLY in this exact JSON format:
{
  "language": "detected language or None",
  "score": 100,
  "summary": "1 line mein batao kya kiya",
  "issues": [],
  "positives": ["task completed successfully"],
  "transformedCode": "YAHAN POORA OUTPUT LIKHO — story ho, code ho, kuch bhi ho — KABHI EMPTY MAT CHHODO"
}

IMPORTANT RULES:
- transformedCode field HAMESHA bharo — yeh MOST IMPORTANT field hai
- If writing Java code — class name MUST be "Main" for execution
- Agar story likhni hai toh POORI story transformedCode mein likho
- Agar code likhna hai toh POURA code transformedCode mein likho
- Agar question ka answer dena hai toh POORA answer transformedCode mein likho
- summary sirf 1 line hogi
- No markdown outside JSON
`;
};

// ✅ Fixed parseAIResponse
const parseAIResponse = (raw) => {
  try {
    let clean = raw
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const jsonStart = clean.indexOf("{");
    const jsonEnd = clean.lastIndexOf("}");
    if (jsonStart !== -1 && jsonEnd !== -1) {
      clean = clean.slice(jsonStart, jsonEnd + 1);
    }

    // ✅ Sirf transformedCode value ke andar newlines fix karo
    // JSON string values mein unescaped newlines ko escape karo
    clean = clean.replace(
      /"transformedCode"\s*:\s*"([\s\S]*?)(?<!\\)"/g,
      (match, code) => {
        const escaped = code
          .replace(/\\/g, '\\\\')
          .replace(/"/g, '\\"')
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\r')
          .replace(/\t/g, '\\t');
        return `"transformedCode": "${escaped}"`;
      }
    );

    const parsed = JSON.parse(clean);

    let issues = [];
    if (Array.isArray(parsed.issues)) {
      issues = parsed.issues.filter(issue => typeof issue === "object" && issue !== null);
    }

    // ✅ transformedCode unescape karo
    let transformedCode = parsed.transformedCode || null;
    if (transformedCode) {
      transformedCode = transformedCode
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t')
        .replace(/\\r/g, '\r');
    }

    return {
      language: parsed.language || "unknown",
      score: parsed.score ?? 0,
      summary: parsed.summary || "No summary available",
      issues: issues,
      positives: Array.isArray(parsed.positives) ? parsed.positives : [],
      transformedCode: transformedCode,
    };
  } catch (err) {
    console.error("❌ AI Response Parse Error:", err);
    console.error("❌ Raw response:", raw);
    return {
      language: "unknown",
      score: 0,
      summary: "Could not parse AI response. Please try again.",
      issues: [],
      positives: [],
      transformedCode: null,
      parseError: true,
    };
  }
};
module.exports = { buildPrompt, buildCustomPrompt, parseAIResponse };