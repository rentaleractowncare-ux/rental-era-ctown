(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const escapeHtml = (str) =>
    String(str ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;",
    }[ch]));

  const formatINR = (n) => "₹" + Number(n).toLocaleString("en-IN");

  const apiBase = (window.API_BASE_URL || "").replace(/\/$/, "");
  let allProperties = [];

  // Uploaded photos are stored as origin-relative "/uploads/..." paths on the
  // backend. The homepage may live on a different origin (Vercel) than the
  // backend (Render), so we must prefix every relative media path with the
  // API base URL for the image to load. Absolute URLs pass through unchanged.
  function mediaUrl(src) {
    if (!src) return "";
    if (/^https?:\/\//i.test(src)) return src;
    if (src.startsWith("/uploads/")) return apiBase + src;
    return src;
  }

  // Load listings from the backend API (GET /api/properties).
  async function loadProperties() {
    try {
      const res = await fetch(apiBase + "/api/properties");
      if (!res.ok) throw new Error("load failed");
      allProperties = await res.json();
    } catch (e) {
      allProperties = [];
    }
    applyFilters();
  }

  const state = { query: "", budget: "all", category: null };
  let activeLocation = null; // set when a Student Hub / Locality card is clicked

  /* ---------- Header / Nav ---------- */
  const navToggle = $("#navToggle");
  const siteNav = $("#siteNav");

  navToggle.addEventListener("click", () => {
    const open = siteNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });

  $$("a", siteNav).forEach((link) =>
    link.addEventListener("click", () => {
      siteNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    })
  );

  /* ---------- Hero search ---------- */
  $("#heroSearch").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("#heroQuery").value.trim();
    const propSearch = $("#propertySearch");
    propSearch.value = q;
    state.query = q.toLowerCase();
    applyFilters();
    document.getElementById("properties").scrollIntoView({ behavior: "smooth" });
  });

  /* ---------- Categories ---------- */
  const categoryButtons = $$(".category-card");
  categoryButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.category;
      state.category = state.category === cat ? null : cat;
      categoryButtons.forEach((b) => b.classList.toggle("is-active", b === btn && state.category !== null));
      applyFilters();
      document.getElementById("properties").scrollIntoView({ behavior: "smooth" });
    });
  });

  /* ---------- Student Hubs + Localities ---------- */
  const placeCards = $$(".place-card");
  placeCards.forEach((card) => {
    card.addEventListener("click", (e) => {
      e.preventDefault();

      const isAll = card.dataset.all === "true";
      placeCards.forEach((c) => c.classList.toggle("is-active", c === card && !isAll));

      const propSearch = $("#propertySearch");
      if (isAll) {
        // "All Colleges" / "All Localities" -> show everything
        activeLocation = null;
        state.query = "";
        if (state.category !== null) {
          state.category = null;
          categoryButtons.forEach((b) => b.classList.remove("is-active"));
        }
        propSearch.value = "";
      } else {
        activeLocation = card.dataset.place || card.textContent.trim();
        state.query = (card.dataset.query || activeLocation).toLowerCase();
        propSearch.value = state.query;
      }

      applyFilters();
      document.getElementById("properties").scrollIntoView({ behavior: "smooth" });
    });
  });

  /* ---------- Search + Budget ---------- */
  const propertySearch = $("#propertySearch");
  const budgetChips = $$(".chip");

  propertySearch.addEventListener("input", () => {
    state.query = propertySearch.value.trim().toLowerCase();
    applyFilters();
  });

  budgetChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      state.budget = chip.dataset.budget;
      budgetChips.forEach((c) => c.classList.toggle("is-active", c === chip));
      applyFilters();
    });
  });

  /* ---------- Render properties ---------- */
  const grid = $("#propertyGrid");

  function getPhotos(p) {
    return (Array.isArray(p.photos) ? p.photos : (p.image ? [p.image] : [])).filter(Boolean);
  }
  function getCover(p) {
    return getPhotos(p)[0] || "";
  }

  // Replace a broken image element with the house placeholder so the card
  // never shows an ugly broken-image icon when a photo fails to load.
  function imgFallback(imgEl) {
    if (!imgEl || !imgEl.parentNode) return;
    const fallback = document.createElement("div");
    fallback.className = "media-fallback";
    fallback.setAttribute("aria-hidden", "true");
    fallback.textContent = "🏠";
    imgEl.parentNode.replaceChild(fallback, imgEl);
  }

  function buildCard(p) {
    const photos = getPhotos(p);
    const cover = mediaUrl(photos[0] || "");
    const mediaImg = cover
      ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(p.title)}" loading="lazy" onerror="this.classList.add('media-broken')" />`
      : `<div class="media-fallback" aria-hidden="true">🏠</div>`;

    const status = p.available
      ? '<span class="property-status available">✓ Available Now</span>'
      : '<span class="property-status occupied">Occupied</span>';

    const multiBadge = photos.length > 1
      ? `<span class="property-photo-badge">+${photos.length - 1} photos</span>`
      : "";

    const msg = `Hi Rental Era Ctown, I am interested in ${p.category} (${p.title}) at ${formatINR(p.rent)}/month near Graphic Era University. Please share available options.`;
    const waLink = `https://wa.me/918534960728?text=${encodeURIComponent(msg)}`;

    const card = document.createElement("article");
    card.className = "property-card";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", `View details: ${p.title}`);
    card.dataset.propid = p.id || p.title;
    card.innerHTML = `
      <div class="property-media">${mediaImg}${status}${multiBadge}</div>
      <div class="property-body">
        <h3 class="property-title">${escapeHtml(p.title)}</h3>
        <div class="property-price">${formatINR(p.rent)} <small>/month</small></div>
        <div class="property-meta">
          <span>📍 ${escapeHtml(p.location)}</span>
          <span>🛋️ ${escapeHtml(p.furnishing)}</span>
          <span>🛏️ ${escapeHtml(p.sharing || "")} sharing</span>
          <span>🔒 ${formatINR(p.deposit)} refundable</span>
          ${p.description ? `<span>📝 ${escapeHtml(p.description)}</span>` : ""}
        </div>
        <a class="btn btn-whatsapp" href="${waLink}" data-enquire target="_blank" rel="noopener">Enquire on WhatsApp 💬</a>
      </div>`;

    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-enquire]")) return;
      openDetail(p);
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!e.target.closest("[data-enquire]")) openDetail(p);
      }
    });
    return card;
  }

  function renderEmptyState() {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">🏘️</div>
        <h3>New listings coming soon</h3>
        <p>We are adding fresh verified options near Graphic Era University. Enquire now to get early access.</p>
        <a class="btn btn-whatsapp" href="https://wa.me/918534960728?text=${encodeURIComponent(
          "Hi Rental Era Ctown, I am looking for a property near Graphic Era University. Please share available options."
        )}" target="_blank" rel="noopener">Enquire on WhatsApp 💬</a>
      </div>`;
  }

  function applyFilters() {
    let filtered = allProperties.slice();

    if (state.category) filtered = filtered.filter((p) => p.category === state.category);

    if (state.budget !== "all") {
      const key = String(state.budget);
      if (key.endsWith("+")) {
        const min = Number(key.slice(0, -1));
        filtered = filtered.filter((p) => p.rent >= min);
      } else if (key.includes("-")) {
        const [lo, hi] = key.split("-").map(Number);
        filtered = filtered.filter((p) => p.rent >= lo && p.rent <= hi);
      } else {
        const limit = Number(key);
        filtered = filtered.filter((p) => p.rent <= limit);
      }
    }

    if (state.query) {
      filtered = filtered.filter((p) => {
        const haystack = `${p.title} ${p.location} ${p.category} ${p.furnishing} ${p.description || ""}`.toLowerCase();
        return haystack.includes(state.query);
      });
    }

    grid.innerHTML = "";

    if (filtered.length === 0) {
      if (allProperties.length === 0) {
        renderEmptyState();
      } else if (activeLocation) {
        const loc = activeLocation;
        const waMsg = `Hi Rental Era Ctown, I am looking for a PG/Room near ${loc}. Please share available options.`;
        const waLink = `https://wa.me/918534960728?text=${encodeURIComponent(waMsg)}`;
        grid.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon" aria-hidden="true">📍</div>
            <h3>No listings yet in this area</h3>
            <p>We don't have live options near ${escapeHtml(loc)} right now. Enquire on WhatsApp and we'll help you find something.</p>
            <a class="btn btn-whatsapp" href="${waLink}" target="_blank" rel="noopener">Enquire on WhatsApp 💬</a>
          </div>`;
      } else {
        grid.innerHTML = `<div class="empty-state"><div class="empty-icon" aria-hidden="true">🔍</div><h3>No matches found</h3><p>Try a different keyword, category, or budget range.</p></div>`;
      }
      return;
    }

    filtered.forEach((p) => grid.appendChild(buildCard(p)));
  }

  /* ---------- Property detail modal ---------- */
  const detailModal = $("#detailModal");
  let detailPhotos = [];
  let detailIdx = 0;

  function renderDetailThumbs() {
    const el = $("#detailThumbs");
    el.innerHTML = detailPhotos.map((src, i) => `
      <button type="button" class="d-thumb ${i === detailIdx ? "is-active" : ""}" data-idx="${i}">
        <img src="${escapeHtml(mediaUrl(src))}" alt="Thumbnail ${i + 1}" loading="lazy" onerror="this.classList.add('media-broken')" />
      </button>`).join("");
  }

  function showDetailPhoto() {
    const src = mediaUrl(detailPhotos[detailIdx] || "");
    const mainImg = $("#detailMainImg");
    mainImg.src = src;
    mainImg.classList.remove("media-broken");
    mainImg.onerror = () => mainImg.classList.add("media-broken");
    $("#detailPrev").disabled = detailIdx === 0;
    $("#detailNext").disabled = detailIdx >= detailPhotos.length - 1;
    renderDetailThumbs();
  }

  function openDetail(p) {
    detailPhotos = getPhotos(p);
    detailIdx = 0;

    $("#detailTitle").textContent = p.title;
    $("#detailPrice").innerHTML = `${formatINR(p.rent)} <small>/month</small>`;

    const avail = p.available ? '<span class="property-status available">✓ Available Now</span>' : '<span class="property-status occupied">Occupied</span>';
    $("#detailMeta").innerHTML = `
      <span>${avail}</span>
      <span>📍 ${escapeHtml(p.location)}</span>
      <span>🏷️ ${escapeHtml(p.category)}</span>
      <span>🛋️ ${escapeHtml(p.furnishing)}</span>
      <span>🛏️ ${escapeHtml(p.sharing || "")} sharing</span>
      <span>🔒 ${formatINR(p.deposit)} refundable deposit</span>
    `;

    $("#detailDesc").textContent = p.description || "";
    $("#detailDesc").style.display = p.description ? "block" : "none";

    const waMsg = `Hi Rental Era Ctown, I am interested in ${p.category} (${p.title}) at ${formatINR(p.rent)}/month near Graphic Era University. Please share available options.`;
    $("#detailWa").href = `https://wa.me/918534960728?text=${encodeURIComponent(waMsg)}`;

    showDetailPhoto();
    detailModal.hidden = false;
    document.body.style.overflow = "hidden";

    // Remember the page scroll position so closing returns to it.
    detailScrollY = window.scrollY;
    // Push a state so Android / browser back closes the modal instead of
    // leaving the site (the popstate handler below pops it).
    history.pushState({ detailOpen: true }, "");
  }

  let detailScrollY = 0;

  function closeDetail() {
    if (detailModal.hidden) return;
    detailModal.hidden = true;
    document.body.style.overflow = "";
    if (typeof detailScrollY === "number") {
      window.scrollTo(0, detailScrollY);
    }
  }

  // Android / browser back while the detail modal is open -> close the modal
  // and return to the saved scroll position instead of navigating away.
  window.addEventListener("popstate", () => {
    if (!detailModal.hidden) closeDetail();
  });

  $("#detailClose").addEventListener("click", closeDetail);
  $("#detailPrev").addEventListener("click", () => { if (detailIdx > 0) { detailIdx--; showDetailPhoto(); } });
  $("#detailNext").addEventListener("click", () => { if (detailIdx < detailPhotos.length - 1) { detailIdx++; showDetailPhoto(); } });
  $("#detailThumbs").addEventListener("click", (e) => {
    const b = e.target.closest(".d-thumb");
    if (b) { detailIdx = Number(b.dataset.idx); showDetailPhoto(); }
  });
  detailModal.addEventListener("click", (e) => { if (e.target === detailModal) closeDetail(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !detailModal.hidden) closeDetail(); });

  loadProperties();

  /* ---------- Enquiry form → WhatsApp ---------- */
  const form = $("#enquiryForm");
  const markInvalid = (field, invalid) => field.classList.toggle("invalid", invalid);

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const roomType = $("#roomType");
    const budget = $("#budget");
    const moveIn = $("#moveIn");
    const requirements = $("#requirements");
    const iam = $$('input[name="iam"]:checked').map((cb) => cb.value);

    let ok = true;
    markInvalid(roomType, !roomType.value);
    markInvalid(budget, !budget.value);
    markInvalid(moveIn, !moveIn.value);
    const iamField = $(".checkbox-row").closest(".field");
    markInvalid(iamField, iam.length === 0);

    if (!roomType.value || !budget.value || !moveIn.value || iam.length === 0) ok = false;
    if (!ok) return;

    const clean = (v) => String(v ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 300);
    const reqText = clean(requirements.value) || "None";

    const message =
      `Hi Rental Era Ctown, I am interested in a ${clean(roomType.value)} within ` +
      `${clean(budget.value)} range. I am a ${iam.join(", ")}. ` +
      `My planned move-in date is ${clean(moveIn.value)}. ` +
      `Additional requirements: ${reqText}. Please share available options.`;

    const waUrl = `https://wa.me/918534960728?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener");

    // Also store the enquiry (best-effort) so it shows in the admin panel.
    // This never blocks opening WhatsApp and only stores what the visitor
    // chose to share in the form — no secret or stored user data.
    fetch(apiBase + "/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomType: roomType.value,
        budget: budget.value,
        iam,
        moveIn: moveIn.value,
        requirements: reqText === "None" ? "" : reqText
      })
    }).catch(() => {});
  });

  form.addEventListener("input", (e) => {
    const field = e.target.closest(".field");
    if (field) field.classList.remove("invalid");
  });

  const today = new Date().toISOString().split("T")[0];
  $("#moveIn").min = today;

  /* ---------- Privacy modal ---------- */
  const modal = $("#privacyModal");
  const openModal = () => { modal.hidden = false; };
  const closeModal = () => { modal.hidden = true; };

  const privacyLink = $("#privacyLink");
  if (privacyLink) privacyLink.addEventListener("click", (e) => { e.preventDefault(); openModal(); });
  $("#privacyClose").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  /* ---------- Reveal animation ---------- */
  const revealEls = $$(".section:not(.hero) .section-head, .category-card, .place-card, .property-card");
  revealEls.forEach((el) => el.classList.add("fade-up"));

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in-view"));
  }

  $("#year").textContent = new Date().getFullYear();
})();
