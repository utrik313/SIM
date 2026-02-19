/**
 * AI integration utilities for Ollama-compatible local endpoints.
 */
export const DEFAULT_AI_SETTINGS = {
  endpoint: "http://localhost:11434/api/generate",
  model: "llama3",
  temperature: 0.2,
  maxTokens: 700
};

export function buildAnalysisPrompt(jobData, resume) {
  return `You are an ATS and recruiting assistant.\nAnalyze this job and candidate profile.\n\nJob Title: ${jobData.title}\nCompany: ${jobData.company}\nJob Description:\n${jobData.description}\n\nRequired Skills from page:\n${(jobData.skills || []).join(", ")}\n\nCandidate Resume JSON:\n${JSON.stringify(resume, null, 2)}\n\nReturn ONLY valid minified JSON with keys:\nmatchScore (number 0-100),\nskillMatchPercent (number 0-100),\nexperienceRelevance (number 0-100),\natsKeywordMatch (number 0-100),\nrequiredSkills (string[]),\nmySkills (string[]),\nmissingSkills (string[]),\nrecommendation ('Apply'|'Skip'),\ncoverLetter (string, <= 180 words).`;
}

function safeParseAIResponse(text) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_innerError) {
        return null;
      }
    }
    return null;
  }
}

export async function analyzeWithLocalLLM(jobData, resume, settings = DEFAULT_AI_SETTINGS) {
  const payload = {
    model: settings.model || DEFAULT_AI_SETTINGS.model,
    prompt: buildAnalysisPrompt(jobData, resume),
    stream: false,
    options: {
      temperature: settings.temperature ?? DEFAULT_AI_SETTINGS.temperature,
      num_predict: settings.maxTokens ?? DEFAULT_AI_SETTINGS.maxTokens
    }
  };

  const response = await fetch(settings.endpoint || DEFAULT_AI_SETTINGS.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`AI endpoint error (${response.status}). Ensure local Ollama is running.`);
  }

  const data = await response.json();
  const parsed = safeParseAIResponse(data.response || "");

  if (!parsed) {
    throw new Error("Could not parse AI response JSON.");
  }

  return parsed;
}
