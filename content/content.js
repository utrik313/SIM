/**
 * Content script for extraction and in-page automation.
 */
(() => {
  const STATE = {
    lastActionTs: 0,
    minActionIntervalMs: 1500
  };

  function canRunAction() {
    const now = Date.now();
    if (now - STATE.lastActionTs < STATE.minActionIntervalMs) {
      return false;
    }
    STATE.lastActionTs = now;
    return true;
  }

  function detectApplicationPage() {
    return Boolean(document.querySelector("form input, form textarea, form select"));
  }

  function getJobSnapshot() {
    const data = window.SJA_EXTRACTORS.extractJobData();
    return {
      ...data,
      url: location.href,
      portal: location.hostname
    };
  }

  function findField(candidates) {
    for (const selector of candidates) {
      try {
        const element = document.querySelector(selector);
        if (element && !element.disabled) {
          return element;
        }
      } catch (_error) {
        // Site selector compatibility issue; skip.
      }
    }
    return null;
  }

  function setInputValue(el, value) {
    if (!el) return false;
    el.focus();
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  async function autoFillApplication(profile, coverLetter) {
    if (!canRunAction()) {
      return { ok: false, message: "Rate limit active. Please wait briefly before retrying." };
    }

    if (!detectApplicationPage()) {
      return { ok: false, message: "No application form detected on this page." };
    }

    const mapping = [
      { value: profile?.name, selectors: ["input[name*='name']", "input[id*='name']", "input[placeholder*='Name']"] },
      { value: profile?.email, selectors: ["input[type='email']", "input[name*='email']", "input[id*='email']"] },
      { value: profile?.phone, selectors: ["input[type='tel']", "input[name*='phone']", "input[id*='phone']"] },
      { value: coverLetter, selectors: ["textarea[name*='cover']", "textarea[id*='cover']", "textarea[placeholder*='cover']"] }
    ];

    let fieldsFilled = 0;
    mapping.forEach((item) => {
      if (item.value && setInputValue(findField(item.selectors), item.value)) {
        fieldsFilled += 1;
      }
    });

    // Resume upload can only be done when a file path or blob is available from user data.
    if (profile?.resumeFileName) {
      const upload = findField(["input[type='file']", "input[name*='resume']", "input[id*='resume']"]);
      if (upload) {
        upload.setAttribute("data-sja-resume-pending", profile.resumeFileName);
      }
    }

    return {
      ok: fieldsFilled > 0,
      message: fieldsFilled > 0 ? `Filled ${fieldsFilled} field(s).` : "No matching form fields found.",
      fieldsFilled
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "SJA_GET_JOB_DATA") {
      sendResponse(getJobSnapshot());
      return true;
    }

    if (message?.type === "SJA_AUTO_FILL") {
      autoFillApplication(message.profile, message.coverLetter)
        .then(sendResponse)
        .catch((error) => {
          sendResponse({ ok: false, message: error.message || "Autofill failed." });
        });
      return true;
    }

    return false;
  });
})();
