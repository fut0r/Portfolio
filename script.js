const projectsGrid = document.getElementById("projects-grid");
const languageTrigger = document.getElementById("language-trigger");
const languagePopup = document.getElementById("language-popup");
const themeToggle = document.getElementById("theme-toggle");

const githubUser = "fut0r";
const repoEndpoint = `https://api.github.com/users/${githubUser}/repos?per_page=100&sort=pushed&direction=desc`;
const repoCacheKey = "fut0r:repos:pushed";
const repoCacheTtl = 30 * 60 * 1000;
const projectCount = 5;

const pageLanguage = document.documentElement.lang === "ar" ? "ar" : "en";

const uiText = {
  en: {
    loading: "Loading repositories...",
    empty: "Nothing public here yet.",
    error: "Couldn't load my projects from GitHub right now. They're all on my profile though.",
    unspecified: "Other",
    fallbackDescription: "No description yet.",
    openRepo: (name) => `Open ${name} on GitHub`,
    stars: (count) => `${count} ${count === 1 ? "star" : "stars"}`,
    updated: "Updated",
    toDark: "Switch to dark theme",
    toLight: "Switch to light theme"
  },
  ar: {
    loading: "جارٍ تحميل المستودعات...",
    empty: "لا يوجد شيء عام هنا بعد.",
    error: "تعذّر تحميل مشاريعي من GitHub الآن، لكنها كلها موجودة على حسابي.",
    unspecified: "أخرى",
    fallbackDescription: "لا يوجد وصف بعد.",
    openRepo: (name) => `افتح ${name} على GitHub`,
    stars: (count) => `${count} نجمة`,
    updated: "آخر تحديث",
    toDark: "التبديل إلى الوضع الداكن",
    toLight: "التبديل إلى الوضع الفاتح"
  }
};

const text = uiText[pageLanguage];


function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;"
    };

    return entities[char];
  });
}

function formatRelativeDate(isoDate) {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime()) || typeof Intl.RelativeTimeFormat !== "function") {
    return "";
  }

  const formatter = new Intl.RelativeTimeFormat(pageLanguage, { numeric: "auto" });
  const seconds = (date.getTime() - Date.now()) / 1000;
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60]
  ];

  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) {
      return formatter.format(Math.round(seconds / size), unit);
    }
  }

  return formatter.format(0, "minute");
}

function createProjectMarkup(repo) {
  const description = repo.description
    ? escapeHtml(repo.description)
    : text.fallbackDescription;
  const language = repo.language ? escapeHtml(repo.language) : text.unspecified;
  const name = escapeHtml(repo.name);
  const stars = Number(repo.stargazers_count) || 0;
  const updated = formatRelativeDate(repo.pushed_at || repo.updated_at);

  const starsMarkup = stars
    ? `<span class="project-stars" title="${text.stars(stars)}">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.61a.75.75 0 0 1 .41 1.28l-3.04 2.96.72 4.18a.75.75 0 0 1-1.09.79L8 12.32l-3.75 1.97a.75.75 0 0 1-1.09-.79l.72-4.18L.84 6.36a.75.75 0 0 1 .41-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z"/></svg>
        <span class="sr-only">${text.stars(stars)}</span><span aria-hidden="true">${stars}</span>
      </span>`
    : "";

  const updatedMarkup = updated
    ? `<span class="project-updated" title="${text.updated}">${escapeHtml(updated)}</span>`
    : "";

  return `
    <a
      class="project-row"
      href="${escapeHtml(repo.html_url)}"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="${text.openRepo(name)}"
    >
      <div class="project-name">
        <h3 class="project-title">${name}</h3>
        <span class="project-arrow" aria-hidden="true">↗</span>
      </div>
      <p class="project-description" dir="auto">${description}</p>
      <div class="project-meta">
        <span class="project-language">${language}</span>
        ${starsMarkup}
        ${updatedMarkup}
      </div>
    </a>
  `;
}

function renderStatus(message) {
  projectsGrid.innerHTML = `
    <article class="project-row project-row--status">
      <p>${message}</p>
    </article>
  `;
}

function readRepoCache() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(repoCacheKey));

    if (cached && Date.now() - cached.savedAt < repoCacheTtl && Array.isArray(cached.repos)) {
      return cached.repos;
    }
  } catch (error) {
    // Storage can be unavailable (private mode, blocked cookies); fall through to the network.
  }

  return null;
}

function writeRepoCache(repos) {
  try {
    sessionStorage.setItem(repoCacheKey, JSON.stringify({ savedAt: Date.now(), repos }));
  } catch (error) {
    // Caching is a nice-to-have; ignore quota or privacy errors.
  }
}

async function fetchRepositories() {
  const response = await fetch(repoEndpoint, {
    signal: AbortSignal.timeout(7000),
    headers: {
      Accept: "application/vnd.github+json"
    }
  });

  if (!response.ok) {
    throw new Error(`GitHub responded with ${response.status}`);
  }

  const repos = await response.json();

  return repos
    .filter((repo) => !repo.fork && !repo.archived && repo.name !== githubUser)
    .slice(0, projectCount)
    .map(({ name, description, html_url, language, stargazers_count, pushed_at, updated_at }) => ({
      name,
      description,
      html_url,
      language,
      stargazers_count,
      pushed_at,
      updated_at
    }));
}

async function loadRepositories() {
  if (!projectsGrid) {
    return;
  }

  let repos = readRepoCache();

  try {
    if (!repos) {
      renderStatus(text.loading);
      repos = await fetchRepositories();
      writeRepoCache(repos);
    }

    if (!repos.length) {
      renderStatus(text.empty);
      return;
    }

    projectsGrid.innerHTML = repos.map(createProjectMarkup).join("");
  } catch (error) {
    renderStatus(text.error);
    const portfolio = document.createElement("a");
    portfolio.className = "project-row";
    portfolio.href = "https://github.com/fut0r/Portfolio";
    portfolio.textContent = pageLanguage === "ar" ? "Portfolio — مصدر هذا الموقع ↗" : "Portfolio — source for this site ↗";
    projectsGrid.append(portfolio);
    console.error("Failed to fetch repositories:", error);
  }
}

/* Language popup */

function closeLanguagePopup({ restoreFocus = false } = {}) {
  if (!languagePopup || !languageTrigger || languagePopup.hidden) {
    return;
  }

  languagePopup.hidden = true;
  languageTrigger.setAttribute("aria-expanded", "false");

  if (restoreFocus) {
    languageTrigger.focus();
  }
}

function openLanguagePopup() {
  if (!languagePopup || !languageTrigger) {
    return;
  }

  languagePopup.hidden = false;
  languageTrigger.setAttribute("aria-expanded", "true");
  languagePopup.querySelector(".language-option.is-active, .language-option")?.focus();
}

languageTrigger?.addEventListener("click", () => {
  if (languagePopup.hidden) {
    openLanguagePopup();
  } else {
    closeLanguagePopup();
  }
});

document.addEventListener("click", (event) => {
  if (
    languagePopup &&
    languageTrigger &&
    !languagePopup.hidden &&
    !languagePopup.contains(event.target) &&
    !languageTrigger.contains(event.target)
  ) {
    closeLanguagePopup();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeLanguagePopup({ restoreFocus: true });
  }
});

languagePopup?.addEventListener("focusout", (event) => {
  if (!languagePopup.contains(event.relatedTarget) && event.relatedTarget !== languageTrigger) {
    closeLanguagePopup();
  }
});

/* Theme */

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

function currentTheme() {
  return document.documentElement.dataset.theme || (darkQuery.matches ? "dark" : "light");
}

function syncThemeControls() {
  const theme = currentTheme();
  const label = theme === "dark" ? text.toLight : text.toDark;

  themeToggle?.setAttribute("aria-label", label);
  themeToggle?.setAttribute("title", label);
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", theme === "dark" ? "#111111" : "#F5F5F3"));
}

themeToggle?.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";

  document.documentElement.dataset.theme = next;

  try {
    localStorage.setItem("theme", next);
  } catch (error) {
    // The choice still applies for this visit.
  }

  syncThemeControls();
});

darkQuery.addEventListener?.("change", syncThemeControls);
syncThemeControls();

document.querySelectorAll("[data-year]").forEach((node) => {
  node.textContent = new Date().getFullYear();
});

loadRepositories();

// Keep the two original lines and their height throughout the single typing pass.
function typeName(heading) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches) return;

  const lines = [...heading.children].filter(element => element.tagName === "SPAN");
  const words = lines.map(line => line.textContent);
  // Keep both scripts within the same short phrase duration.
  const interval = 1080 / words.join("").length;
  let lineIndex = 0;
  let length = 0;
  for (const line of lines) line.textContent = "\u200b";
  function nextCharacter() {
    const line = lines[lineIndex];
    if (motion.matches) {
      lines.forEach((item, i) => {
        item.textContent = words[i];
        item.classList.remove("typing-caret");
      });
      return;
    }
    line.classList.add("typing-caret");
    const prefix = words[lineIndex].slice(0, ++length);
    line.textContent = prefix;
    if (pageLanguage === "en") {
      const key = document.createElement("span");
      key.className = "key-strike";
      key.textContent = prefix.slice(-1);
      line.replaceChildren(prefix.slice(0, -1), key);
      key.addEventListener("animationend", () => key.replaceWith(key.textContent), { once: true });
    } else {
      // Move the joined Arabic run as a unit so each new letter shapes correctly.
      line.animate([{ top: ".055em" }, { top: "0" }], { duration: 110 });
    }
    if (length === words[lineIndex].length) {
      line.classList.remove("typing-caret");
      lineIndex++;
      length = 0;
    }
    if (lineIndex < words.length) setTimeout(nextCharacter, length ? interval + (length % 3) * 16 : 210);
  }
  lines[0].classList.add("typing-caret");
  setTimeout(nextCharacter, 100);
}
const heroName = document.querySelector(".typed-name");
if (heroName) typeName(heroName);

const notebook = document.querySelector(".journal-notebook");
if (notebook && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      notebook.classList.add("writing");
      observer.disconnect();
    }
  }, { threshold: 0.45 });
  observer.observe(notebook);
}

const stampToggle = document.querySelector(".stamp-toggle");
if (stampToggle) {
  stampToggle.hidden = false;
  stampToggle.addEventListener("click", () => {
    const paused = document.querySelector(".project-seal").classList.toggle("paused");
    stampToggle.textContent = pageLanguage === "ar"
      ? (paused ? "استئناف دوران الختم" : "إيقاف دوران الختم")
      : (paused ? "Resume stamp" : "Pause stamp");
  });
}
