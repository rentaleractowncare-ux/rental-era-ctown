/* Rental Era Ctown — Admin Panel logic (redesign) */
(function () {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  const CATEGORIES = ["Boys PG", "Girls PG", "1 RK", "1 BHK", "2 BHK", "Independent Room", "2 Room Set", "Hostel"];
  const FURNISHING = ["Furnished", "Semi-Furnished", "Unfurnished"];
  const SHARING = ["Single", "Double", "Triple"];
  const ENQUIRY_STATUSES = ["New", "Contacted", "Booked", "Closed"];
  const PAGES = ["dashboard", "listings", "form", "enquiries"];
  const TITLES = { dashboard: "Dashboard", listings: "All Listings", form: "Add New Listing", enquiries: "Enquiries" };

  /* ============ helpers ============ */
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    }[ch]));
  }
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
  function fmtDate(d) {
    if (!d) return "";
    try { return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
    catch (e) { return d; }
  }

  async function api(url, opts = {}) {
    const base = (window.API_BASE_URL || "").replace(/\/$/, "");
    const res = await fetch(base + url, { credentials: "include", ...opts });
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || "Request failed");
    return data;
  }

  /* ============ toast ============ */
  function toast(msg, type = "success") {
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = msg;
    $("#toastWrap").appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    btn.classList.toggle("busy", busy);
    btn.disabled = busy;
  }

  /* ============ auth / view switching ============ */
  const loginView = $("#loginView");
  const appView = $("#appView");

  function showLogin() {
    appView.hidden = true;
    loginView.hidden = false;
  }

  async function showApp() {
    loginView.hidden = true;
    appView.hidden = false;
    navigate("dashboard");
    await Promise.all([loadListings(), loadEnquiries()]);
    loadStats();
  }

  async function checkAuth() {
    try {
      await api("/api/auth/me");
      await showApp();
    } catch (e) {
      showLogin();
    }
  }

  /* ============ navigation ============ */
  function navigate(page) {
    PAGES.forEach((p) => { $("#page-" + p).hidden = p !== page; });
    $$(".nav-item").forEach((b) => b.classList.toggle("is-active", b.dataset.page === page));
    $("#pageTitle").textContent = TITLES[page] || "Dashboard";
    closeDrawer();
  }

  $$(".nav-item").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.page === "form") openForm();
      else navigate(b.dataset.page);
    })
  );

  $("#addFromList").addEventListener("click", openForm);
  $("#addFromEmpty").addEventListener("click", openForm);
  $("#cancelEdit").addEventListener("click", () => { resetForm(); navigate("listings"); });

  /* ============ login ============ */
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("#loginError");
    const btn = $("#loginBtn");
    errEl.textContent = "";

    const u = $("#loginUser").value.trim();
    const p = $("#loginPass").value;
    if (!u || !p) { errEl.textContent = "Invalid username or password"; return; }

    setBusy(btn, true);
    try {
      await api("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p })
      });
      // Re-verify the session cookie before showing the dashboard.
      await api("/api/auth/me");
      $("#loginForm").reset();
      await showApp();
    } catch (ex) {
      errEl.textContent = ex.message || "Invalid username or password";
    } finally {
      setBusy(btn, false);
    }
  });

  function doLogout() {
    confirmAction(
      "Logout?",
      "Kya aap logout karna chahte hain?",
      async () => {
        try { await api("/api/auth/logout", { method: "POST" }); } catch (e) {}
        showLogin();
      }
    );
  }
  $("#logoutSidebar").addEventListener("click", doLogout);
  $("#logoutTop").addEventListener("click", doLogout);

  /* ============ show / hide password (eye toggle) ============ */
  const passInput = $("#loginPass");
  const togglePass = $("#togglePass");
  if (passInput && togglePass) {
    togglePass.addEventListener("click", () => {
      const show = passInput.type === "password";
      passInput.type = show ? "text" : "password";
      togglePass.setAttribute("aria-pressed", String(show));
      togglePass.classList.toggle("on", show);
      passInput.focus();
    });
  }

  /* ============ mobile drawer ============ */
  const sidebar = $("#sidebar");
  function closeDrawer() {
    sidebar.classList.remove("open");
    $("#backdrop").classList.remove("show");
  }
  $("#hamburger").addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    $("#backdrop").classList.toggle("show", open);
  });
  $("#backdrop").addEventListener("click", closeDrawer);

  /* ============ listings ============ */
  let allListings = [];

  function mediaImg(p) {
    const cover = (Array.isArray(p.photos) ? p.photos : (p.image ? [p.image] : [])).find(Boolean);
    if (cover) return `<img class="thumb-img" src="${esc(cover)}" alt="" loading="lazy" />`;
    return `<div class="thumb-ph">🏠</div>`;
  }

  function renderListings() {
    const q = $("#listSearch").value.trim().toLowerCase();
    const cat = $("#listCatFilter").value;
    const av = $("#listAvailFilter").value;

    let list = allListings;
    if (cat) list = list.filter((p) => p.category === cat);
    if (av !== "") list = list.filter((p) => String(p.available) === av);
    if (q) list = list.filter((p) =>
      (p.title + " " + (p.location || "") + " " + p.category + " " + (p.description || "")).toLowerCase().includes(q)
    );

    $("#listEmpty").hidden = list.length > 0;
    $("#listingList").innerHTML = list.map((p) => `
      <div class="listing-card">
        <div class="listing-thumb">${mediaImg(p)}</div>
        <div class="listing-info">
          <div class="listing-top">
            <h4>${esc(p.title)}</h4>
            <button type="button" class="badge ${p.available ? "av" : "full"}" data-toggle="${esc(p.id)}">${p.available ? "Available" : "Full"}</button>
          </div>
          <div class="listing-meta">
            <span>${esc(p.category)}</span>
            <span>💵 ${inr(p.rent)}/mo</span>
            <span>🔒 ${inr(p.deposit)} deposit</span>
            <span>🛋️ ${esc(p.furnishing)}</span>
            <span>👥 ${esc(p.sharing)}</span>
            <span>📍 ${esc(p.location)}</span>
          </div>
        </div>
        <div class="listing-actions">
          <button type="button" class="btn btn-small" data-edit="${esc(p.id)}">Edit</button>
          <button type="button" class="btn btn-small btn-danger" data-del="${esc(p.id)}">Delete</button>
        </div>
      </div>`).join("");
  }

  async function loadListings() {
    try {
      allListings = await api("/api/properties");
      renderListings();
    } catch (e) {
      allListings = [];
      renderListings();
    }
  }

  $("#listSearch").addEventListener("input", renderListings);
  $("#listCatFilter").addEventListener("change", renderListings);
  $("#listAvailFilter").addEventListener("change", renderListings);

  $("#listingList").addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;

    if (t.dataset.toggle) {
      try {
        await api(`/api/properties/${t.dataset.toggle}/availability`, { method: "PATCH" });
        toast("Availability updated");
        await loadListings(); await loadStats();
      } catch (ex) { toast(ex.message, "error"); }
    } else if (t.dataset.edit) {
      const p = allListings.find((x) => x.id === t.dataset.edit);
      if (p) openForm(p);
    } else if (t.dataset.del) {
      const p = allListings.find((x) => x.id === t.dataset.del);
      const title = p ? p.title : "ye listing";
      confirmAction(
        "Delete listing?",
        `Kya aap \"${title}\" ko delete karna chahte hain? Ye wapas nahi aayegi.`,
        async () => {
          await api(`/api/properties/${t.dataset.del}`, { method: "DELETE" });
          toast("Listing deleted");
          await loadListings(); await loadStats();
        }
      );
    }
  });

  /* ============ add / edit form ============ */
  function fillSelect(sel, arr, selected) {
    sel.innerHTML = '<option value="">Select…</option>' +
      arr.map((v) => `<option ${v === selected ? "selected" : ""}>${esc(v)}</option>`).join("");
  }
  function markInvalid(input) { input.closest(".field").classList.add("invalid"); }
  function clearFieldErrors() { $$(".field.invalid").forEach((f) => f.classList.remove("invalid")); }

  // Photos are kept as an ordered array. Each item is either
  // { file } for a freshly picked upload, or { url } for an existing photo.
  let photoItems = [];

  const ACCEPTED_EXT = ["jpg", "jpeg", "png", "webp"];
  const MAX_PHOTOS = 20;
  const MAX_FILE_SIZE = 2 * 1024 * 1024;

  function isFileTypeOk(name) {
    const ext = name.split(".").pop().toLowerCase();
    return ACCEPTED_EXT.includes(ext);
  }

  function coverIndex() { return 0; }

  function renderPhotoGrid() {
    const grid = $("#photoGrid");
    const err = $("#imgError");
    grid.innerHTML = photoItems.map((item, i) => {
      const src = item.url || (item.file ? URL.createObjectURL(item.file) : "");
      const cover = i === coverIndex();
      return `
        <div class="photo-item ${cover ? "is-cover" : ""}">
          <img src="${esc(src)}" alt="Photo ${i + 1}" />
          ${cover ? '<span class="cover-badge">Cover Photo</span>' : ""}
          <div class="photo-actions">
            ${!cover ? `<button type="button" class="photo-btn" data-cover="${i}" title="Make cover">⭐</button>` : ""}
            <button type="button" class="photo-btn photo-remove" data-remove="${i}" title="Remove photo">✕</button>
          </div>
        </div>`;
    }).join("");

    if (photoItems.length === 0) {
      grid.innerHTML = '<p class="photo-empty">Abhi koi photo nahi — upar "Choose Photos" dabao.</p>';
    }
    err.textContent = "";
  }

  function addFiles(files) {
    const err = $("#imgError");
    const list = Array.from(files || []);

    for (const f of list) {
      if (!isFileTypeOk(f.name)) {
        err.textContent = `"${f.name}" sirf JPG/PNG/WEBP ho sakti hai.`;
        continue;
      }
      if (f.size > MAX_FILE_SIZE) {
        err.textContent = `"${f.name}" 2MB se badi hai — chhota photo choose karo.`;
        continue;
      }
      photoItems.push({ file: f });
    }

    if (photoItems.length > MAX_PHOTOS) {
      const over = photoItems.length - MAX_PHOTOS;
      photoItems.splice(MAX_PHOTOS, over);
      err.textContent = "Zyada se zyada 20 photos allowed hain — extra hata diye.";
    }

    renderPhotoGrid();
  }

  function resetForm() {
    $("#propertyForm").reset();
    $("#f_id").value = "";
    $("#formTitle").textContent = "Add New Listing";
    $("#formError").textContent = "";
    $("#imgError").textContent = "";
    photoItems = [];
    renderPhotoGrid();
    clearFieldErrors();
  }

  function openForm(p) {
    resetForm();
    if (p) {
      $("#formTitle").textContent = "Edit Listing";
      $("#pageTitle").textContent = "Edit Listing";
      $("#f_id").value = p.id;
      $("#f_title").value = p.title;
      $("#f_category").value = p.category;
      $("#f_rent").value = p.rent;
      $("#f_deposit").value = p.deposit;
      $("#f_furnishing").value = p.furnishing;
      $("#f_sharing").value = p.sharing;
      $("#f_available").value = String(p.available);
      $("#f_location").value = p.location;
      $("#f_description").value = p.description || "";
      photoItems = (Array.isArray(p.photos) ? p.photos : (p.image ? [p.image] : [])).map((u) => ({ url: u }));
      renderPhotoGrid();
    }
    navigate("form");
  }

  $("#f_photos").addEventListener("change", (e) => {
    addFiles(e.target.files);
    e.target.value = "";
  });

  $("#photoGrid").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;

    if (t.dataset.remove !== undefined) {
      photoItems.splice(Number(t.dataset.remove), 1);
      renderPhotoGrid();
    } else if (t.dataset.cover !== undefined) {
      const idx = Number(t.dataset.cover);
      const [item] = photoItems.splice(idx, 1);
      photoItems.unshift(item);
      renderPhotoGrid();
    }
  });

  $("#propertyForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFieldErrors();
    $("#formError").textContent = "";

    const title = $("#f_title").value.trim();
    const category = $("#f_category").value;
    const rent = $("#f_rent").value;
    const deposit = $("#f_deposit").value;
    const furnishing = $("#f_furnishing").value;
    const sharing = $("#f_sharing").value;
    const location = $("#f_location").value.trim();

    let ok = true;
    if (!title) { markInvalid($("#f_title")); ok = false; }
    if (!category) { markInvalid($("#f_category")); ok = false; }
    if (rent === "" || Number(rent) < 0) { markInvalid($("#f_rent")); ok = false; }
    if (deposit === "" || Number(deposit) < 0) { markInvalid($("#f_deposit")); ok = false; }
    if (!furnishing) { markInvalid($("#f_furnishing")); ok = false; }
    if (!sharing) { markInvalid($("#f_sharing")); ok = false; }
    if (!location) { markInvalid($("#f_location")); ok = false; }
    if (photoItems.length === 0) {
      $("#imgError").textContent = "Kam se kam 1 photo add karo";
      ok = false;
    }
    if (!ok) return;

    const id = $("#f_id").value;
    const fd = new FormData();
    fd.append("title", title);
    fd.append("category", category);
    fd.append("rent", rent);
    fd.append("deposit", deposit);
    fd.append("furnishing", furnishing);
    fd.append("sharing", sharing);
    fd.append("available", $("#f_available").value);
    fd.append("location", location);
    fd.append("description", $("#f_description").value.trim());

    // Ordered photos: existing URLs + sentinel for freshly uploaded files.
    fd.append("photosJson", JSON.stringify(photoItems.map((it) => it.url || "__NEW_FILE__")));
    photoItems.forEach((it) => { if (it.file) fd.append("photos", it.file); });

    const btn = $("#saveBtn");
    setBusy(btn, true);
    try {
      const method = id ? "PUT" : "POST";
      const url = id ? `/api/properties/${id}` : "/api/properties";
      await api(url, { method, body: fd });
      toast(id ? "Listing updated" : "Listing added");
      navigate("listings");
      await loadListings(); await loadStats();
    } catch (ex) {
      $("#formError").textContent = ex.message;
    } finally {
      setBusy(btn, false);
    }
  });

  /* ============ enquiries ============ */
  let allEnquiries = [];

  function renderEnquiries() {
    const empty = $("#enqEmpty");
    empty.hidden = allEnquiries.length > 0;
    $("#enqBadge").hidden = allEnquiries.length === 0;
    $("#enqBadge").textContent = allEnquiries.length;

    $("#enquiryList").innerHTML = allEnquiries.map((enq) => `
      <div class="enquiry-card">
        <div class="enquiry-head">
          <div>
            <strong>${esc(enq.room_type)}</strong>
            <span class="enq-date">${fmtDate(enq.created_at)}</span>
          </div>
          <select class="status-select" data-id="${esc(enq.id)}" aria-label="Enquiry status">
            ${ENQUIRY_STATUSES.map((s) => `<option value="${s}" ${enq.status === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </div>
        <div class="enquiry-body">
          <span>💰 ${esc(enq.budget)}</span>
          <span>🧑 ${esc((enq.iam || []).join(", "))}</span>
          <span>📅 Move-in: ${esc(enq.move_in)}</span>
          ${enq.requirements ? `<span>📝 ${esc(enq.requirements)}</span>` : ""}
        </div>
        <div class="enquiry-actions">
          <button type="button" class="btn btn-small btn-danger" data-enq-del="${esc(enq.id)}">Delete</button>
        </div>
      </div>`).join("");
  }

  async function loadEnquiries() {
    try {
      allEnquiries = await api("/api/enquiries");
    } catch (e) {
      allEnquiries = [];
    }
    renderEnquiries();
  }

  $("#enquiryList").addEventListener("change", async (e) => {
    const sel = e.target.closest(".status-select");
    if (!sel) return;
    try {
      await api(`/api/enquiries/${sel.dataset.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: sel.value })
      });
      toast("Status updated");
    } catch (ex) { toast(ex.message, "error"); }
  });

  $("#enquiryList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-enq-del]");
    if (!b) return;
    const enq = allEnquiries.find((x) => x.id === b.dataset.enqDel);
    const label = enq ? enq.room_type : "ye enquiry";
    confirmAction(
      "Delete enquiry?",
      `Kya aap \"${label}\" enquiry delete karna chahte hain? Ye wapas nahi aayegi.`,
      async () => {
        await api(`/api/enquiries/${b.dataset.enqDel}`, { method: "DELETE" });
        toast("Enquiry deleted");
        await loadEnquiries(); await loadStats();
      }
    );
  });

  /* ============ stats ============ */
  function loadStats() {
    const total = allListings.length;
    const available = allListings.filter((p) => p.available).length;
    $("#statTotal").textContent = total;
    $("#statAvailable").textContent = available;
    $("#statFull").textContent = total - available;
    $("#statEnq").textContent = allEnquiries.length;
  }

  /* ============ confirm modal ============ */
  let confirmCb = null;

  // Open confirm modal with a SPECIFIC message. The callback runs only on
  // "Yes"; No / backdrop / Escape just close the popup with no action.
  function confirmAction(title, msg, cb) {
    $("#confirmTitle").textContent = title;
    $("#confirmMsg").textContent = msg;
    $("#confirmModal").hidden = false;
    confirmCb = typeof cb === "function" ? cb : null;
  }

  function closeConfirm() {
    $("#confirmModal").hidden = true;
    setBusy($("#confirmOk"), false);
    confirmCb = null;
  }

  $("#confirmOk").addEventListener("click", async () => {
    const okBtn = $("#confirmOk");
    const cb = confirmCb;
    if (!cb) { closeConfirm(); return; }
    setBusy(okBtn, true);
    try {
      await cb();
    } catch (ex) {
      toast(ex.message || "Something went wrong — please try again.", "error");
    } finally {
      setBusy(okBtn, false);
      closeConfirm();
    }
  });

  $("#confirmCancel").addEventListener("click", closeConfirm);
  $("#confirmModal").addEventListener("click", (e) => {
    if (e.target === $("#confirmModal")) closeConfirm();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeConfirm(); closeDrawer(); }
  });

  /* ============ boot ============ */
  fillSelect($("#f_category"), CATEGORIES, "");
  fillSelect($("#f_furnishing"), FURNISHING, "");
  fillSelect($("#f_sharing"), SHARING, "");
  $("#listCatFilter").innerHTML = '<option value="">All Categories</option>' +
    CATEGORIES.map((v) => `<option>${esc(v)}</option>`).join("");

  checkAuth();
})();
