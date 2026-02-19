/**
 * Portal-specific extraction profiles with resilient fallback selectors.
 */
(() => {
  const { textFromSelectors, safeQuery, safeQueryAll, normalizeText } = window.SJA_DOM;

  const PROFILES = {
    linkedin: {
      urlPattern: /linkedin\.com\/jobs/i,
      isJobPage: () => !!safeQuery([".jobs-search__job-details", ".jobs-unified-top-card"]),
      titleSelectors: [".jobs-unified-top-card__job-title", ".top-card-layout__title", "h1"],
      companySelectors: [".jobs-unified-top-card__company-name", ".topcard__org-name-link", ".job-details-jobs-unified-top-card__company-name"],
      descriptionSelectors: [".jobs-description__content", ".show-more-less-html__markup", "[class*='description']"],
      skillsSelectors: [".job-details-preferences-and-skills__pill", ".job-details-how-you-match__skills-item-subtitle", "a[href*='skill']"],
      applyButtonSelectors: [".jobs-apply-button", "button[aria-label*='Apply']", "button[data-control-name*='apply']"]
    },
    naukri: {
      urlPattern: /naukri\.com\/(job-listings|jobs)/i,
      isJobPage: () => !!safeQuery([".styles_job-header-container__", ".jd-header-title", "section.jd-container"]),
      titleSelectors: ["h1.styles_jd-header-title__rZwM1", ".jd-header-title", "h1"],
      companySelectors: ["a.styles_jd-header-comp-name__MvqAI", ".comp-name", ".jd-header-comp-name"],
      descriptionSelectors: ["div.styles_JDC__dang-inner-html__h0K4t", ".dang-inner-html", ".job-desc"],
      skillsSelectors: [".styles_chip__7YCfG", ".key-skill li", "a[href*='skill']"],
      applyButtonSelectors: ["#apply-button", "button.styles_apply-button__", "button[aria-label*='Apply']"]
    },
    indeed: {
      urlPattern: /indeed\.com\/viewjob/i,
      isJobPage: () => !!safeQuery(["#jobDescriptionText", "[data-testid='jobsearch-JobInfoHeader-title']"]),
      titleSelectors: ["h1[data-testid='jobsearch-JobInfoHeader-title']", "h1.jobsearch-JobInfoHeader-title", "h1"],
      companySelectors: ["div[data-testid='inlineHeader-companyName']", ".jobsearch-InlineCompanyRating div:first-child", "[data-company-name='true']"],
      descriptionSelectors: ["#jobDescriptionText", "div.jobsearch-jobDescriptionText", "[data-testid='jobDescriptionText']"],
      skillsSelectors: ["#skillsContainer li", "[data-testid='skillsSection'] li", "a[href*='q=skill']"],
      applyButtonSelectors: ["#indeedApplyButton", "button[data-testid='indeedApplyButton']", "button[aria-label*='Apply']"]
    },
    hirist: {
      urlPattern: /hirist\.com\/j\//i,
      isJobPage: () => !!safeQuery([".job-description", ".jobHeader", "section.jobDetail"]),
      titleSelectors: ["h1.jobTitle", ".jobHeader h1", "h1"],
      companySelectors: [".jobCompany", ".companyName", ".jobHeader a"],
      descriptionSelectors: [".job-description", ".jobDesc", "[class*='description']"],
      skillsSelectors: [".skillTag", ".skills li", "a[href*='skill']"],
      applyButtonSelectors: ["button.apply-btn", "a.apply-btn", "button[aria-label*='Apply']"]
    }
  };

  function identifyProfile(url = window.location.href) {
    return Object.values(PROFILES).find((profile) => profile.urlPattern.test(url)) || null;
  }

  function extractSkillsFromText(description = "") {
    const canonicalSkills = [
      "javascript", "typescript", "react", "node", "python", "java", "sql", "aws", "docker", "kubernetes",
      "html", "css", "rest", "graphql", "microservices", "mongodb", "postgresql", "redis", "git", "linux"
    ];

    const lowerDesc = description.toLowerCase();
    return canonicalSkills.filter((skill) => lowerDesc.includes(skill));
  }

  function extractJobData() {
    const profile = identifyProfile();
    if (!profile || !profile.isJobPage()) {
      return { isJobPage: false };
    }

    const title = textFromSelectors(profile.titleSelectors);
    const company = textFromSelectors(profile.companySelectors);

    const descriptionNode = safeQuery(profile.descriptionSelectors);
    const description = normalizeText(descriptionNode?.innerText || descriptionNode?.textContent || "");

    const skillNodes = safeQueryAll(profile.skillsSelectors);
    const listedSkills = skillNodes.map((node) => normalizeText(node.textContent || "")).filter(Boolean);

    const extractedSkills = listedSkills.length
      ? Array.from(new Set(listedSkills))
      : extractSkillsFromText(description);

    const applyElement = safeQuery(profile.applyButtonSelectors);

    return {
      isJobPage: Boolean(title && (company || description)),
      title,
      company,
      description,
      skills: extractedSkills,
      applyButtonFound: Boolean(applyElement),
      applyButtonSelector: profile.applyButtonSelectors.find((selector) => {
        try {
          return !!document.querySelector(selector);
        } catch (_error) {
          return false;
        }
      }) || null
    };
  }

  window.SJA_EXTRACTORS = {
    extractJobData,
    identifyProfile
  };
})();
