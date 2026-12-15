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
        <span class="glyphicon glyphicon-star" aria-hidden="true"></span>
        <span class="sr-only">${text.stars(stars)}</span><span aria-hidden="true">${stars}</span>
      </span>`
    : "";

  const updatedMarkup = updated
    ? `<span title="${text.updated}">
        <span class="glyphicon glyphicon-time" aria-hidden="true"></span>
        <span class="sr-only">${text.updated}</span> ${escapeHtml(updated)}
      </span>`
    : "";

  return `
    <a class="list-group-item" href="${escapeHtml(repo.html_url)}" target="_blank"
       rel="noopener noreferrer" aria-label="${text.openRepo(name)}">
      <h3 class="list-group-item-heading">
        <bdi>${name}</bdi> ${starsMarkup}
      </h3>
      <p class="list-group-item-text" dir="auto">${description}</p>
      <div class="project-meta">
        <span class="label label-default">${language}</span>
        ${updatedMarkup}
      </div>
    </a>
  `;
}

function renderStatus(message) {
  const status = document.createElement("p");
  status.className = "list-group-item";
  status.textContent = message;
  projectsGrid.replaceChildren(status);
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
    portfolio.className = "list-group-item source-link";
    portfolio.href = "https://github.com/fut0r/Portfolio";
    portfolio.textContent = pageLanguage === "ar" ? "Portfolio — مصدر هذا الموقع" : "Portfolio — source for this site";
    const icon = document.createElement("span");
    icon.className = "glyphicon glyphicon-new-window";
    icon.setAttribute("aria-hidden", "true");
    portfolio.append(" ", icon);
    projectsGrid.append(portfolio);
    console.error("Failed to fetch repositories:", error);
  }
}

/* Bootstrap's mobile navbar, using the existing vanilla JavaScript. */
const menu = document.getElementById("navigation");
const menuButton = document.querySelector(".navbar-toggle");

function setMenuOpen(open) {
  menu.classList.toggle("in", open);
  menuButton.classList.toggle("collapsed", !open);
  menuButton.setAttribute("aria-expanded", String(open));
}

menuButton.addEventListener("click", () => setMenuOpen(!menu.classList.contains("in")));
menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenuOpen(false);
});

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

  setMenuOpen(false);
  languagePopup.hidden = false;
  languageTrigger.setAttribute("aria-expanded", "true");
  languagePopup.querySelector(".active a")?.focus();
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
    if (!languagePopup.hidden) {
      closeLanguagePopup({ restoreFocus: true });
    } else if (menu.classList.contains("in")) {
      setMenuOpen(false);
      menuButton.focus();
    }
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
    .forEach((meta) => meta.setAttribute("content", theme === "dark" ? "#1d1f21" : "#ffffff"));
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

// Keep the name in the document for screen readers and users who prefer less motion.
const heroName = document.querySelector(".typed-name");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
if (heroName && !reducedMotion.matches) {
  const name = heroName.textContent;
  let length = 0;
  heroName.classList.add("typing");
  function typeNextLetter() {
    if (reducedMotion.matches || ++length >= name.length) {
      heroName.textContent = name;
      heroName.classList.remove("typing");
      return;
    }
    heroName.textContent = name.slice(0, length);
    setTimeout(typeNextLetter, 1080 / name.length);
  }
  typeNextLetter();
}
