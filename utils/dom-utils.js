/**
 * Shared helpers for safe DOM querying and text normalization.
 */
(() => {
  const JOB_PORTAL_HOSTS = ["linkedin.com", "naukri.com", "indeed.com", "hirist.com"];

  function normalizeText(value = "") {
    return value.replace(/\s+/g, " ").trim();
  }

  function safeQuery(selectors, root = document) {
    for (const selector of selectors) {
      try {
        const element = root.querySelector(selector);
        if (element) {
          return element;
        }
      } catch (_error) {
        // Ignore bad selectors from vendor DOM updates.
      }
    }
    return null;
  }

  function safeQueryAll(selectors, root = document) {
    for (const selector of selectors) {
      try {
        const list = root.querySelectorAll(selector);
        if (list?.length) {
          return Array.from(list);
        }
      } catch (_error) {
        // Ignore bad selectors from vendor DOM updates.
      }
    }
    return [];
  }

  function textFromSelectors(selectors, root = document) {
    const element = safeQuery(selectors, root);
    return normalizeText(element?.innerText || element?.textContent || "");
  }

  function onSupportedPortal(url = window.location.href) {
    try {
      const host = new URL(url).hostname;
      return JOB_PORTAL_HOSTS.some((domain) => host.includes(domain));
    } catch (_error) {
      return false;
    }
  }

  window.SJA_DOM = {
    JOB_PORTAL_HOSTS,
    normalizeText,
    safeQuery,
    safeQueryAll,
    textFromSelectors,
    onSupportedPortal
  };
})();
