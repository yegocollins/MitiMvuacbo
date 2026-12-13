const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8080";
const TOKEN_KEY = "miti_mvua_admin_token";
const DEFAULT_PHONE = "+254728922446";
const DEFAULT_EMAIL = "info@mitimvuacbo.org";
const DEFAULT_SLOGAN = "Karibu • Tupande Miti, Tulinde Miti";
const DEFAULT_HEADLINE =
  "Welcome to Miti Mvua CBO — Restoring Landscapes & Growing Tomorrow's Forests.";
const DEFAULT_SUBHEADLINE =
  "Together with schools, youth-owned nurseries, and local communities across Nandi, Uasin Gishu, and the North Rift, we plant, nurture, and protect indigenous and fruit trees for a thriving, climate-resilient future.";
const MAX_HERO_SLIDES = 10;

interface OrgContent {
  id: number;
  name: string;
  tagline: string;
  slogan: string;
  hero_headline: string;
  hero_subheadline: string;
  about_story: string;
  vision: string;
  mission: string;
  founder_quote: string;
  giving_instructions: string;
  phone: string;
  email: string;
  location: string;
}

interface Project {
  id: string;
  title: string;
  phase: string;
  region: string;
  summary: string;
  impact_metric: string;
  sort_order: number;
}

interface TeamMember {
  id: string;
  name: string;
  role_title: string;
  bio: string;
  photo_filename?: string;
  sort_order: number;
}

interface ReportItem {
  id: string;
  title: string;
  category: string;
  summary: string;
  file_url: string;
}

interface PhotoItem {
  id: string;
  filename: string;
  title: string;
  category: string;
  caption: string;
  file_path: string;
}

interface PublicOverview {
  org: OrgContent;
  projects: Project[];
  team: TeamMember[];
  reports: ReportItem[];
  photos: PhotoItem[];
}

interface HeroSlide {
  src: string;
  alt: string;
}

const FALLBACK_HERO_SLIDES: HeroSlide[] = [
  { src: "/assets/hero_1.jpeg", alt: "Miti Mvua CBO school greening and tree planting" },
  { src: "/assets/hero_2.jpeg", alt: "Indigenous forest restoration in Nandi and North Rift" },
  { src: "/assets/hero_3.jpeg", alt: "Youth-owned tree nurseries and community conservation" },
  { src: "/assets/hero_4.jpeg", alt: "Community tree nursery propagation and care" },
  { src: "/assets/hero_5.jpeg", alt: "Students adopting and labelling indigenous trees" },
  { src: "/assets/hero_6.jpeg", alt: "Watershed and spring catchment protection drive" },
  { src: "/assets/hero_7.jpeg", alt: "Community forest stewards inspecting young seedlings" },
  { src: "/assets/hero_8.jpeg", alt: "Agroforestry and fruit tree planting with local farmers" },
  { src: "/assets/hero_9.jpeg", alt: "Regional environmental clubs leading climate action" },
  { src: "/assets/hero_10.jpeg", alt: "Growing tomorrow's forests across the North Rift" },
];

let cachedOverview: PublicOverview | null = null;
let activePhase = "all";
let heroSlideIndex = 0;
let heroTimer: number | undefined;

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function setText(id: string, value: string) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function resolvePhotoUrl(filePath: string): string {
  if (!filePath) return "";
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    return filePath;
  }
  const normalized = filePath.startsWith("/") ? filePath : `/${filePath}`;
  return `${API_BASE}${normalized}`;
}

function renderHeroGallery(photos: PhotoItem[]) {
  const heroEl = document.querySelector<HTMLElement>(".hero");
  if (!heroEl) return;

  const uploadedSlides: HeroSlide[] = photos.map((ph) => ({
    src: resolvePhotoUrl(ph.file_path),
    alt: ph.title || ph.caption || "Miti Mvua CBO field gallery",
  }));

  const slides: HeroSlide[] = [...uploadedSlides, ...FALLBACK_HERO_SLIDES].slice(0, MAX_HERO_SLIDES);

  let galleryWrap = heroEl.querySelector<HTMLDivElement>(".hero-gallery");
  if (!galleryWrap) {
    galleryWrap = document.createElement("div");
    galleryWrap.className = "hero-gallery";
    heroEl.prepend(galleryWrap);
  }

  let overlayEl = heroEl.querySelector<HTMLDivElement>(".hero-overlay");
  if (!overlayEl) {
    overlayEl = document.createElement("div");
    overlayEl.className = "hero-overlay";
    galleryWrap.after(overlayEl);
  }

  galleryWrap.innerHTML = slides
    .map(
      (slide, idx) => `
      <img
        src="${escapeHtml(slide.src)}"
        alt="${escapeHtml(slide.alt)}"
        class="hero-slide ${idx === heroSlideIndex % slides.length ? "active" : ""}"
        loading="${idx === 0 ? "eager" : "lazy"}"
        onerror="this.remove()"
      />
    `
    )
    .join("");

  const heroLeft = heroEl.querySelector<HTMLElement>(".hero-grid > div:first-child");
  if (heroLeft) {
    let dotsWrap = heroLeft.querySelector<HTMLDivElement>(".gallery-dots");
    if (!dotsWrap) {
      dotsWrap = document.createElement("div");
      dotsWrap.className = "gallery-dots";
      heroLeft.appendChild(dotsWrap);
    }

    dotsWrap.innerHTML = slides
      .map(
        (_, idx) => `
        <button
          type="button"
          class="gallery-dot ${idx === heroSlideIndex % slides.length ? "active" : ""}"
          aria-label="Go to slide ${idx + 1}"
          data-slide-index="${idx}"
        ></button>
      `
      )
      .join("");

    dotsWrap.querySelectorAll<HTMLButtonElement>(".gallery-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        const nextIdx = Number(dot.dataset.slideIndex || 0);
        setActiveHeroSlide(nextIdx, slides.length);
        restartHeroAutoplay(slides.length);
      });
    });
  }

  setActiveHeroSlide(heroSlideIndex % slides.length, slides.length);
  restartHeroAutoplay(slides.length);
}

function setActiveHeroSlide(targetIndex: number, total: number) {
  if (total <= 0) return;
  heroSlideIndex = ((targetIndex % total) + total) % total;

  document.querySelectorAll<HTMLImageElement>(".hero-gallery .hero-slide").forEach((img, idx) => {
    img.classList.toggle("active", idx === heroSlideIndex);
  });

  document.querySelectorAll<HTMLButtonElement>(".gallery-dots .gallery-dot").forEach((dot, idx) => {
    dot.classList.toggle("active", idx === heroSlideIndex);
  });
}

function restartHeroAutoplay(total: number) {
  if (heroTimer !== undefined) {
    window.clearInterval(heroTimer);
  }
  if (total <= 1) return;
  heroTimer = window.setInterval(() => {
    setActiveHeroSlide(heroSlideIndex + 1, total);
  }, 4000);
}

function setupMobileNav() {
  const navBar = document.querySelector<HTMLElement>(".nav-bar");
  const navLinks = navBar?.querySelector<HTMLElement>(".nav-links");
  if (!navBar || !navLinks) return;

  let toggleBtn = navBar.querySelector<HTMLButtonElement>("#mobile-nav-toggle");
  if (!toggleBtn) {
    toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.id = "mobile-nav-toggle";
    toggleBtn.className = "nav-toggle";
    toggleBtn.setAttribute("aria-label", "Toggle navigation menu");
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.innerHTML = `<span></span><span></span><span></span>`;
    navBar.appendChild(toggleBtn);
  }

  toggleBtn.addEventListener("click", () => {
    const isOpen = navBar.classList.toggle("open");
    toggleBtn?.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navBar.classList.remove("open");
      toggleBtn?.setAttribute("aria-expanded", "false");
    });
  });
}

function syncFooterDetails(org?: OrgContent) {
  const phone = DEFAULT_PHONE;
  const email = org?.email || DEFAULT_EMAIL;

  setText("org-phone", phone);
  setText("org-email", email);

  const footer = document.querySelector<HTMLElement>(".site-footer");
  if (!footer) return;

  const cols = footer.querySelectorAll<HTMLElement>(".footer-col");
  if (cols[0]) {
    const heading = cols[0].querySelector("h3");
    if (heading) heading.textContent = "Quick Links";
    const list = cols[0].querySelector<HTMLUListElement>("ul.footer-links");
    if (list) {
      list.innerHTML = `
        <li><a href="#top">Home</a></li>
        <li><a href="#about">About Us</a></li>
        <li><a href="#projects">Projects</a></li>
        <li><a href="#volunteer">Volunteer</a></li>
        <li><a href="#donate">Donate</a></li>
      `;
    }
  }

  if (cols[1]) {
    const heading = cols[1].querySelector("h3");
    if (heading) heading.textContent = "Our Values";
    const list = cols[1].querySelector<HTMLUListElement>("ul");
    if (list) {
      list.className = "footer-links";
      list.innerHTML = `
        <li><a href="#about">Environmental Stewardship</a></li>
        <li><a href="#projects">Youth &amp; School Empowerment</a></li>
        <li><a href="#volunteer">Community Ownership</a></li>
        <li><a href="#donate">Sustainability &amp; Accountability</a></li>
      `;
    }
  }

  const phoneLink = footer.querySelector<HTMLAnchorElement>('a[href^="tel:"]');
  if (phoneLink) {
    phoneLink.href = `tel:${phone}`;
    phoneLink.textContent = phone;
  }

  const emailLink = footer.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
  if (emailLink) {
    emailLink.href = `mailto:${email}`;
    emailLink.textContent = email;
  }
}

async function loadPublicOverview() {
  renderHeroGallery([]);
  syncFooterDetails();

  try {
    const res = await fetch(`${API_BASE}/api/public/overview`);
    if (!res.ok) throw new Error("Failed to fetch overview");
    const data: PublicOverview = await res.json();
    cachedOverview = data;

    setText("nav-org-name", data.org.name);
    setText("nav-org-tagline", data.org.tagline);
    setText("hero-slogan", data.org.slogan?.trim() || DEFAULT_SLOGAN);
    setText("hero-headline", data.org.hero_headline?.trim() || DEFAULT_HEADLINE);
    setText("hero-subheadline", data.org.hero_subheadline?.trim() || DEFAULT_SUBHEADLINE);
    setText("about-story", data.org.about_story);
    setText("org-mission", data.org.mission);
    setText("org-vision", data.org.vision);
    setText("founder-quote", `"${data.org.founder_quote}"`);
    setText("giving-instructions", data.org.giving_instructions);
    setText("org-location", data.org.location);

    syncFooterDetails(data.org);
    populateAdminContentForm(data.org);
    renderHeroGallery(data.photos);
    renderProjects(data.projects);
    renderTeam(data.team);
    renderPhotos(data.photos);
    renderReports(data.reports);
  } catch (err) {
    console.error("Error loading public overview:", err);
  }
}

function renderProjects(projects: Project[]) {
  const grid = document.getElementById("projects-grid");
  if (!grid) return;

  const filtered =
    activePhase === "all"
      ? projects
      : projects.filter((p) => p.phase.toLowerCase() === activePhase);

  if (filtered.length === 0) {
    grid.innerHTML = `<p class="muted">No projects listed under this phase yet.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (p) => `
      <article class="card">
        <span class="badge">${escapeHtml(p.phase)} • ${escapeHtml(p.region)}</span>
        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.summary)}</p>
        <p><strong>Impact:</strong> ${escapeHtml(p.impact_metric)}</p>
      </article>
    `
    )
    .join("");
}

function renderTeam(team: TeamMember[]) {
  const grid = document.getElementById("team-grid");
  if (!grid) return;

  if (team.length === 0) {
    grid.innerHTML = `<p class="muted">Team profiles coming soon.</p>`;
    return;
  }

  grid.innerHTML = team
    .map(
      (m) => `
      <article class="card">
        <h3>${escapeHtml(m.name)}</h3>
        <p class="badge">${escapeHtml(m.role_title)}</p>
        <p>${escapeHtml(m.bio)}</p>
      </article>
    `
    )
    .join("");
}

function renderPhotos(photos: PhotoItem[]) {
  const grid = document.getElementById("photos-grid");
  if (!grid) return;

  if (photos.length === 0) {
    grid.innerHTML = `<p class="muted">Field photography updates will appear here once uploaded via Admin Studio.</p>`;
    return;
  }

  grid.innerHTML = photos
    .map(
      (ph) => `
      <article class="card photo-card">
        <img src="${escapeHtml(resolvePhotoUrl(ph.file_path))}" alt="${escapeHtml(ph.title)}" loading="lazy" />
        <span class="badge">${escapeHtml(ph.category)}</span>
        <h3>${escapeHtml(ph.title)}</h3>
        <p class="muted">${escapeHtml(ph.caption)}</p>
      </article>
    `
    )
    .join("");
}

function renderReports(reports: ReportItem[]) {
  const list = document.getElementById("reports-list");
  if (!list) return;

  if (reports.length === 0) {
    list.innerHTML = `<p class="muted">No impact reports published yet.</p>`;
    return;
  }

  list.innerHTML = reports
    .map(
      (r) => `
      <article class="card">
        <span class="badge">${escapeHtml(r.category)}</span>
        <h3>${escapeHtml(r.title)}</h3>
        <p>${escapeHtml(r.summary)}</p>
        <a href="${escapeHtml(r.file_url)}" target="_blank" rel="noopener" class="btn btn-outline">Read Report</a>
      </article>
    `
    )
    .join("");
}

function populateAdminContentForm(org: OrgContent) {
  const form = document.getElementById("admin-content-form") as HTMLFormElement | null;
  if (!form) return;
  (form.elements.namedItem("hero_headline") as HTMLInputElement).value = org.hero_headline;
  (form.elements.namedItem("hero_subheadline") as HTMLTextAreaElement).value = org.hero_subheadline;
  (form.elements.namedItem("about_story") as HTMLTextAreaElement).value = org.about_story;
  (form.elements.namedItem("mission") as HTMLTextAreaElement).value = org.mission;
  (form.elements.namedItem("vision") as HTMLTextAreaElement).value = org.vision;
  (form.elements.namedItem("founder_quote") as HTMLInputElement).value = org.founder_quote;
  (form.elements.namedItem("giving_instructions") as HTMLTextAreaElement).value = org.giving_instructions;
  (form.elements.namedItem("phone") as HTMLInputElement).value = org.phone || DEFAULT_PHONE;
  (form.elements.namedItem("email") as HTMLInputElement).value = org.email || DEFAULT_EMAIL;
  (form.elements.namedItem("location") as HTMLInputElement).value = org.location;
}

async function loadAdminSubmissions() {
  const token = getToken();
  const container = document.getElementById("admin-submissions-view");
  if (!token || !container) return;

  const res = await fetch(`${API_BASE}/api/admin/submissions`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 || res.status === 403) {
    setToken(null);
    updateAdminAuthUI();
    return;
  }

  const data = await res.json();
  container.innerHTML = `
    <div>
      <h4>Donations (${data.donations.length})</h4>
      ${
        data.donations
          .map(
            (d: any) =>
              `<p>• <strong>${escapeHtml(d.donor_name)}</strong> — KES ${d.amount_kes} (${d.trees_sponsored} trees via ${escapeHtml(d.channel)})</p>`
          )
          .join("") || `<p class="muted">No donations recorded yet.</p>`
      }
    </div>
    <div>
      <h4>Newsletter Subscribers (${data.subscribers.length})</h4>
      ${
        data.subscribers
          .map((s: any) => `<p>• ${escapeHtml(s.email)} ${s.name ? `(${escapeHtml(s.name)})` : ""}</p>`)
          .join("") || `<p class="muted">No subscribers yet.</p>`
      }
    </div>
    <div>
      <h4>Inquiries (${data.inquiries.length})</h4>
      ${
        data.inquiries
          .map(
            (i: any) =>
              `<p>• <strong>${escapeHtml(i.sender_name)}</strong> [${escapeHtml(i.inquiry_type)}]: ${escapeHtml(i.message)} (${escapeHtml(i.email)})</p>`
          )
          .join("") || `<p class="muted">No inquiries yet.</p>`
      }
    </div>
  `;
}

function updateAdminAuthUI() {
  const token = getToken();
  const loginForm = document.getElementById("admin-login-form");
  const dashboard = document.getElementById("admin-dashboard");
  if (!loginForm || !dashboard) return;

  if (token) {
    loginForm.classList.add("hidden");
    dashboard.classList.remove("hidden");
    loadAdminSubmissions();
  } else {
    loginForm.classList.remove("hidden");
    dashboard.classList.add("hidden");
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wireEvents() {
  setupMobileNav();

  // Phase filters
  document.querySelectorAll<HTMLButtonElement>(".filter-bar .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-bar .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      activePhase = btn.dataset.phase || "all";
      if (cachedOverview) renderProjects(cachedOverview.projects);
    });
  });

  // Tree sponsorship presets
  const treesInput = document.getElementById("trees-input") as HTMLInputElement | null;
  const amountInput = document.getElementById("amount-input") as HTMLInputElement | null;
  document.querySelectorAll<HTMLButtonElement>("[data-trees]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const trees = Number(btn.dataset.trees || 10);
      if (treesInput) treesInput.value = String(trees);
      if (amountInput) amountInput.value = String(trees * 50);
    });
  });

  // Public donation form
  document.getElementById("donation-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const payload = {
      donor_name: String(fd.get("donor_name") || ""),
      email: String(fd.get("email") || "") || null,
      phone: String(fd.get("phone") || "") || null,
      trees_sponsored: Number(fd.get("trees_sponsored") || 0),
      amount_kes: Number(fd.get("amount_kes") || 0),
      channel: String(fd.get("channel") || "M-Pesa"),
      note: String(fd.get("note") || "") || null,
    };
    const res = await fetch(`${API_BASE}/api/public/donations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setText(
      "donation-status",
      res.ok ? "Thank you! Your tree sponsorship has been recorded." : "Could not record sponsorship."
    );
    if (res.ok) form.reset();
  });

  // Newsletter form
  document.getElementById("newsletter-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const res = await fetch(`${API_BASE}/api/public/newsletter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(fd.get("name") || "") || null,
        email: String(fd.get("email") || ""),
      }),
    });
    setText("newsletter-status", res.ok ? "Subscribed to Miti Mvua updates!" : "Subscription failed.");
    if (res.ok) form.reset();
  });

  // Inquiry form
  document.getElementById("inquiry-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const res = await fetch(`${API_BASE}/api/public/inquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender_name: String(fd.get("sender_name") || ""),
        email: String(fd.get("email") || ""),
        inquiry_type: String(fd.get("inquiry_type") || ""),
        message: String(fd.get("message") || ""),
      }),
    });
    setText("inquiry-status", res.ok ? "Message received! Our team will respond shortly." : "Could not send message.");
    if (res.ok) form.reset();
  });

  // Abstracted Admin Studio access via #admin, ?admin=1, or Ctrl+Shift+A
  const adminPanel = document.getElementById("admin-studio");

  function openAdminStudio() {
    if (!adminPanel) return;
    adminPanel.classList.remove("hidden");
    adminPanel.setAttribute("aria-hidden", "false");
    updateAdminAuthUI();
    adminPanel.scrollIntoView({ behavior: "smooth" });
  }

  function closeAdminStudio() {
    if (!adminPanel) return;
    adminPanel.classList.add("hidden");
    adminPanel.setAttribute("aria-hidden", "true");
    if (window.location.hash === "#admin") {
      history.replaceState(null, "", window.location.pathname);
    }
  }

  function checkAdminRoute() {
    const params = new URLSearchParams(window.location.search);
    if (window.location.hash === "#admin" || params.get("admin") === "1" || getToken()) {
      openAdminStudio();
    }
  }

  window.addEventListener("hashchange", checkAdminRoute);
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      openAdminStudio();
    }
  });

  document.getElementById("close-admin-btn")?.addEventListener("click", closeAdminStudio);
  checkAdminRoute();

  // Admin login
  document.getElementById("admin-login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(fd.get("email") || ""),
        password: String(fd.get("password") || ""),
      }),
    });
    if (!res.ok) {
      setText("login-status", "Invalid credentials.");
      return;
    }
    const data = await res.json();
    setToken(data.token);
    setText("admin-user-badge", `Signed in: ${data.email}`);
    setText("login-status", "");
    updateAdminAuthUI();
  });

  document.getElementById("admin-logout-btn")?.addEventListener("click", () => {
    setToken(null);
    updateAdminAuthUI();
  });

  // Admin: create project
  document.getElementById("admin-project-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const res = await fetch(`${API_BASE}/api/admin/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({
        title: String(fd.get("title") || ""),
        phase: String(fd.get("phase") || "ongoing"),
        region: String(fd.get("region") || ""),
        impact_metric: String(fd.get("impact_metric") || ""),
        summary: String(fd.get("summary") || ""),
      }),
    });
    setText("admin-project-status", res.ok ? "Project published!" : "Failed to publish project.");
    if (res.ok) {
      form.reset();
      await loadPublicOverview();
    }
  });

  // Admin: upload photo
  document.getElementById("admin-photo-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const res = await fetch(`${API_BASE}/api/admin/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getToken()}` },
      body: fd,
    });
    setText("admin-photo-status", res.ok ? "Photo uploaded!" : "Photo upload failed.");
    if (res.ok) {
      form.reset();
      await loadPublicOverview();
    }
  });

  // Admin: create report
  document.getElementById("admin-report-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const res = await fetch(`${API_BASE}/api/admin/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify({
        title: String(fd.get("title") || ""),
        category: String(fd.get("category") || ""),
        file_url: String(fd.get("file_url") || ""),
        summary: String(fd.get("summary") || ""),
      }),
    });
    setText("admin-report-status", res.ok ? "Report published!" : "Failed to publish report.");
    if (res.ok) {
      form.reset();
      await loadPublicOverview();
    }
  });

  // Admin: update org content
  document.getElementById("admin-content-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!cachedOverview) return;
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const payload = {
      name: cachedOverview.org.name,
      tagline: cachedOverview.org.tagline,
      slogan: cachedOverview.org.slogan,
      hero_headline: String(fd.get("hero_headline") || ""),
      hero_subheadline: String(fd.get("hero_subheadline") || ""),
      about_story: String(fd.get("about_story") || ""),
      mission: String(fd.get("mission") || ""),
      vision: String(fd.get("vision") || ""),
      founder_quote: String(fd.get("founder_quote") || ""),
      giving_instructions: String(fd.get("giving_instructions") || ""),
      phone: String(fd.get("phone") || DEFAULT_PHONE),
      email: String(fd.get("email") || DEFAULT_EMAIL),
      location: String(fd.get("location") || ""),
    };
    const res = await fetch(`${API_BASE}/api/admin/content`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify(payload),
    });
    setText("admin-content-status", res.ok ? "Organization profile updated!" : "Failed to update content.");
    if (res.ok) await loadPublicOverview();
  });
}

wireEvents();
loadPublicOverview();