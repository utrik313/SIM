const matchScoreEl = document.getElementById("matchScore");
const requiredSkillsEl = document.getElementById("requiredSkills");
const requiredListEl = document.getElementById("requiredList");
const mySkillsListEl = document.getElementById("mySkillsList");
const recommendationBadgeEl = document.getElementById("recommendationBadge");
const statusTextEl = document.getElementById("statusText");
const jobMetaEl = document.getElementById("jobMeta");

const analyzeBtn = document.getElementById("analyzeBtn");
const autoFillBtn = document.getElementById("autoFillBtn");
const smartApplyBtn = document.getElementById("smartApplyBtn");

function setStatus(message) {
  statusTextEl.textContent = message || "";
}

function renderList(container, items) {
  container.innerHTML = "";
  (items || []).slice(0, 8).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    container.appendChild(li);
  });
}

function renderChips(container, items) {
  container.innerHTML = "";
  (items || []).slice(0, 8).forEach((item) => {
    const chip = document.createElement("span");
    chip.textContent = item;
    container.appendChild(chip);
  });
}

function renderAnalysis(payload) {
  const { jobData, aiResult } = payload;
  matchScoreEl.textContent = `${Math.max(0, Math.min(100, Number(aiResult.matchScore) || 0))}%`;
  jobMetaEl.textContent = `${jobData.title || "Unknown title"} • ${jobData.company || "Unknown company"}`;

  const requiredSkills = aiResult.requiredSkills?.length ? aiResult.requiredSkills : jobData.skills || [];
  renderChips(requiredSkillsEl, requiredSkills);
  renderList(requiredListEl, requiredSkills);
  renderList(mySkillsListEl, aiResult.mySkills || []);

  const rec = (aiResult.recommendation || "--").toString();
  recommendationBadgeEl.textContent = rec;
  recommendationBadgeEl.className = rec.toLowerCase() === "apply" ? "apply" : rec.toLowerCase() === "skip" ? "skip" : "";
}

async function analyzeJob() {
  setStatus("Analyzing current job...");
  const result = await chrome.runtime.sendMessage({ type: "SJA_ANALYZE_ACTIVE_JOB" });
  if (!result?.ok) {
    setStatus(result?.message || "Analysis failed.");
    return null;
  }
  renderAnalysis(result);
  setStatus("Analysis complete.");
  return result;
}

analyzeBtn.addEventListener("click", () => {
  analyzeJob().catch((error) => setStatus(error.message));
});

autoFillBtn.addEventListener("click", async () => {
  setStatus("Auto-filling fields...");
  const result = await chrome.runtime.sendMessage({ type: "SJA_AUTO_FILL" });
  setStatus(result?.message || (result?.ok ? "Auto-fill complete." : "Auto-fill failed."));
});

smartApplyBtn.addEventListener("click", async () => {
  setStatus("Running Smart Apply...");
  const result = await chrome.runtime.sendMessage({ type: "SJA_SMART_APPLY" });
  if (!result?.ok) {
    setStatus(result?.message || "Smart Apply failed.");
    return;
  }
  renderAnalysis(result.analysis);
  setStatus(result.fillResult?.message || "Smart Apply complete.");
});
