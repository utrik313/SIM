import { analyzeWithLocalLLM, DEFAULT_AI_SETTINGS } from "../utils/ai-service.js";

/**
 * Service worker orchestrates AI analysis and tab-limited automation.
 */
const DEFAULT_PROFILE = {
  name: "",
  email: "",
  phone: "",
  resumeFileName: "",
  resumeJson: {
    summary: "",
    yearsExperience: 0,
    skills: [],
    roles: []
  }
};

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get(["profile", "aiSettings"]);
  if (!current.profile) {
    await chrome.storage.local.set({ profile: DEFAULT_PROFILE });
  }
  if (!current.aiSettings) {
    await chrome.storage.local.set({ aiSettings: DEFAULT_AI_SETTINGS });
  }
});

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function fetchJobDataFromActiveTab() {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error("No active tab found.");
  }

  const response = await chrome.tabs.sendMessage(tab.id, { type: "SJA_GET_JOB_DATA" });
  if (!response) {
    throw new Error("Could not read job details from this page.");
  }
  return { tabId: tab.id, ...response };
}

async function analyzeActiveJob() {
  const [{ profile, aiSettings }, jobData] = await Promise.all([
    chrome.storage.local.get(["profile", "aiSettings"]),
    fetchJobDataFromActiveTab()
  ]);

  if (!jobData.isJobPage) {
    return {
      ok: false,
      reason: "NOT_JOB_PAGE",
      message: "Open a supported job listing page first."
    };
  }

  const resume = profile?.resumeJson || DEFAULT_PROFILE.resumeJson;
  try {
    const aiResult = await analyzeWithLocalLLM(jobData, resume, aiSettings || DEFAULT_AI_SETTINGS);
    await chrome.storage.local.set({ lastAnalysis: { ts: Date.now(), jobData, aiResult } });
    return { ok: true, jobData, aiResult };
  } catch (error) {
    return {
      ok: false,
      reason: "AI_ANALYSIS_FAILED",
      message: error.message || "AI analysis failed.",
      jobData
    };
  }
}

async function runAutoFill(coverLetter = "") {
  const [tab, { profile }] = await Promise.all([getActiveTab(), chrome.storage.local.get(["profile"])]);
  if (!tab?.id) {
    throw new Error("No active tab found.");
  }

  return chrome.tabs.sendMessage(tab.id, {
    type: "SJA_AUTO_FILL",
    profile: profile || DEFAULT_PROFILE,
    coverLetter
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "SJA_ANALYZE_ACTIVE_JOB") {
    analyzeActiveJob().then(sendResponse).catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }

  if (message?.type === "SJA_AUTO_FILL") {
    runAutoFill(message.coverLetter)
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, message: error.message || "Autofill failed." }));
    return true;
  }

  if (message?.type === "SJA_SMART_APPLY") {
    analyzeActiveJob()
      .then(async (analysis) => {
        if (!analysis.ok) return analysis;
        const fillResult = await runAutoFill(analysis.aiResult.coverLetter || "");
        return { ok: true, analysis, fillResult };
      })
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, message: error.message || "Smart Apply failed." }));
    return true;
  }

  return false;
});
