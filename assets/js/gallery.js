/* ============================================================
   Galerie photo — page /beaute (Sarah Style Hair)
   - lecture publique des photos (jour par jour)
   - espace salon protégé par mot de passe pour ajouter/supprimer
   ============================================================ */
(function () {
  "use strict";

  var API = "/api/gallery";
  var KEY_STORAGE = "asp-gallery-key";
  var MAX_EDGE = 1600;
  var QUALITY = 0.82;

  var root = document.querySelector("[data-g-gallery]");
  if (!root) return;

  var panel = root.querySelector("[data-g-panel]");
  var loading = root.querySelector("[data-g-loading]");
  var toolbar = root.querySelector("[data-g-toolbar]");
  var note = root.querySelector("[data-g-note]");
  var tabs = Array.prototype.slice.call(root.querySelectorAll("[data-g-tab]"));
  var counts = Array.prototype.slice.call(root.querySelectorAll("[data-g-count]"));

  var loginModal = document.querySelector('[data-g-modal="login"]');
  var uploadModal = document.querySelector('[data-g-modal="upload"]');
  var lightbox = document.querySelector("[data-g-lightbox]");
  var toastEl = document.querySelector("[data-g-toast]");

  var state = {
    categorie: "salon",
    view: "fil",
    photos: [],
    key: sessionStorage.getItem(KEY_STORAGE) || "",
    admin: false,
    lightboxIndex: -1,
    visible: []
  };

  /* ---------- Petits utilitaires ---------- */
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function dayLabel(iso) {
    if (!iso) return "Sans date";
    if (iso === todayISO()) return "Aujourd'hui";
    var d = new Date(iso + "T12:00:00");
    if (Number.isNaN(d.getTime())) return iso;
    var yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    var y = yesterday.getFullYear() + "-" + String(yesterday.getMonth() + 1).padStart(2, "0") + "-" + String(yesterday.getDate()).padStart(2, "0");
    if (iso === y) return "Hier";
    var label = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  var toastTimer = null;
  function toast(message, isError) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle("is-error", !!isError);
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-visible"); }, 3600);
  }

  function setError(modal, message) {
    if (!modal) return;
    var box = modal.querySelector("[data-g-error]");
    if (!box) return;
    if (!message) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false;
    box.textContent = message;
  }

  function openModal(modal) { if (modal) modal.classList.add("is-open"); }
  function closeModal(modal) { if (modal) modal.classList.remove("is-open"); }

  function apiError(status) {
    if (status === 401) return "Mot de passe incorrect.";
    if (status === 413) return "Photo trop lourde : choisissez une image plus légère.";
    if (status === 415) return "Format non accepté : utilisez JPG, PNG ou WebP.";
    if (status === 503) return "L'espace photo n'est pas encore activé.";
    return "Action impossible pour le moment. Réessayez.";
  }

  /* ---------- Lecture ---------- */
  function load() {
    if (loading) loading.hidden = false;
    return fetch(API, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (data) {
        if (!data || !data.ok) throw new Error((data && data.error) || "lecture");
        state.photos = Array.isArray(data.photos) ? data.photos : [];
        render();
      })
      .catch(function () {
        panel.innerHTML = '<div class="g-empty"><strong>Photos bientôt disponibles</strong>' +
          "La galerie se prépare. Revenez un peu plus tard.</div>";
        if (note) note.hidden = true;
      })
      .then(function () { if (loading) loading.hidden = true; });
  }

  /* ---------- Affichage ---------- */
  function itemHTML(p, badge) {
    var legend = p.legende || (p.categorie === "clients" ? "Cliente / client" : "Le salon");
    return '<figure class="g-item" data-g-photo="' + esc(p.id) + '" role="button" tabindex="0" aria-label="' + esc(legend) + '">' +
      '<img src="' + esc(p.url) + '" alt="' + esc(legend) + '" loading="lazy" decoding="async">' +
      (p.legende ? "<figcaption>" + esc(p.legende) + "</figcaption>" : "") +
      (badge ? '<span class="g-day-badge" aria-hidden="true">' + esc(dayLabel(p.jour)) + "</span>" : "") +
      '<button type="button" class="g-del" data-g-del="' + esc(p.id) + '" aria-label="Supprimer cette photo" title="Supprimer">✕</button>' +
      "</figure>";
  }

  function render() {
    var all = state.photos;
    counts.forEach(function (el) {
      var cat = el.getAttribute("data-g-count");
      el.textContent = all.filter(function (p) { return p.categorie === cat; }).length;
    });

    tabs.forEach(function (tab) {
      var active = tab.getAttribute("data-g-tab") === state.categorie;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    var list = all.filter(function (p) { return p.categorie === state.categorie; });
    list.sort(function (a, b) {
      if (a.jour === b.jour) return String(b.cree_le).localeCompare(String(a.cree_le));
      return String(b.jour).localeCompare(String(a.jour));
    });
    state.visible = list;

    if (!list.length) {
      panel.innerHTML = '<div class="g-empty"><strong>Pas encore de photo ici</strong>' +
        (state.admin
          ? "Ajoutez les premières photos du jour avec le bouton ci-dessus."
          : "Les nouvelles photos apparaîtront ici, jour après jour.") + "</div>";
      if (note) note.hidden = true;
      return;
    }

    var html;
    if (state.view === "fil") {
      // Fil déroulant : une seule piste horizontale, défilement « snap » photo par photo.
      html = '<div class="g-strip" aria-label="Fil de photos">' +
        list.map(function (p) { return itemHTML(p, true); }).join("") +
        "</div>" +
        '<p class="g-strip-hint">Faites défiler horizontalement →</p>';
    } else {
      var groups = [];
      var byDay = {};
      list.forEach(function (p) {
        if (!byDay[p.jour]) { byDay[p.jour] = []; groups.push(p.jour); }
        byDay[p.jour].push(p);
      });
      html = '<div class="g-days">';
      groups.forEach(function (jour) {
        html += '<section class="g-day"><h3 class="g-day-title">' + esc(dayLabel(jour)) +
          " <small>" + byDay[jour].length + (byDay[jour].length > 1 ? " photos" : " photo") + "</small></h3><div class=\"g-grid\">" +
          byDay[jour].map(function (p) { return itemHTML(p, false); }).join("") +
          "</div></section>";
      });
      html += "</div>";
    }
    panel.innerHTML = html;

    if (note) {
      note.hidden = false;
      note.textContent = "Photos publiées avec l'accord des personnes photographiées.";
    }
  }

  /* ---------- Visionneuse ---------- */
  function openLightbox(id) {
    var index = state.visible.findIndex(function (p) { return p.id === id; });
    if (index < 0) return;
    state.lightboxIndex = index;
    paintLightbox();
    lightbox.classList.add("is-open");
  }

  function paintLightbox() {
    var p = state.visible[state.lightboxIndex];
    if (!p) return;
    var img = lightbox.querySelector("img");
    var cap = lightbox.querySelector("figcaption");
    img.src = p.url;
    img.alt = p.legende || "Photo du salon";
    cap.textContent = (p.legende ? p.legende + " — " : "") + dayLabel(p.jour);
    var multi = state.visible.length > 1;
    lightbox.querySelector("[data-g-lb-prev]").style.display = multi ? "" : "none";
    lightbox.querySelector("[data-g-lb-next]").style.display = multi ? "" : "none";
  }

  function stepLightbox(delta) {
    if (!state.visible.length) return;
    state.lightboxIndex = (state.lightboxIndex + delta + state.visible.length) % state.visible.length;
    paintLightbox();
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.querySelector("img").src = "";
  }

  /* ---------- Espace salon ---------- */
  function setAdmin(on) {
    state.admin = !!on;
    root.classList.toggle("is-admin", state.admin);
    if (toolbar) toolbar.classList.toggle("is-open", state.admin);
    render();
  }

  function verifyKey(key) {
    return fetch(API + "?check=1", { headers: { "x-gallery-key": key } })
      .then(function (r) { return r.ok; })
      .catch(function () { return false; });
  }

  function login(password) {
    return verifyKey(password).then(function (ok) {
      if (!ok) return false;
      state.key = password;
      sessionStorage.setItem(KEY_STORAGE, password);
      setAdmin(true);
      return true;
    });
  }

  function logout() {
    state.key = "";
    sessionStorage.removeItem(KEY_STORAGE);
    setAdmin(false);
    toast("Vous avez quitté l'espace salon.");
  }

  /* ---------- Compression ---------- */
  function loadBitmap(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file).catch(function () { return loadImage(file); });
    }
    return loadImage(file);
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("image_illisible")); };
      img.src = url;
    });
  }

  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result).split(",")[1] || ""); };
      reader.onerror = function () { reject(new Error("lecture_impossible")); };
      reader.readAsDataURL(blob);
    });
  }

  function prepare(file) {
    return loadBitmap(file).then(function (bmp) {
      var width = bmp.width || bmp.naturalWidth;
      var height = bmp.height || bmp.naturalHeight;
      var scale = Math.min(1, MAX_EDGE / Math.max(width, height));
      var w = Math.max(1, Math.round(width * scale));
      var h = Math.max(1, Math.round(height * scale));
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bmp, 0, 0, w, h);
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          if (!blob) { reject(new Error("compression_impossible")); return; }
          toBase64(blob).then(function (data) {
            resolve({ data: data, mime: "image/jpeg", largeur: w, hauteur: h });
          }).catch(reject);
        }, "image/jpeg", QUALITY);
      });
    });
  }

  function uploadOne(payload) {
    return fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-gallery-key": state.key },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error(apiError(r.status));
      return r.json();
    });
  }

  /* ---------- Branchements ---------- */
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      state.categorie = tab.getAttribute("data-g-tab");
      render();
    });
  });

  panel.addEventListener("click", function (event) {
    var del = event.target.closest("[data-g-del]");
    if (del) {
      event.stopPropagation();
      var id = del.getAttribute("data-g-del");
      if (!state.admin) return;
      if (!window.confirm("Supprimer cette photo ?")) return;
      fetch(API + "?id=" + encodeURIComponent(id), {
        method: "DELETE",
        headers: { "x-gallery-key": state.key }
      }).then(function (r) {
        if (!r.ok) throw new Error(apiError(r.status));
        state.photos = state.photos.filter(function (p) { return p.id !== id; });
        render();
        toast("Photo supprimée.");
      }).catch(function (err) { toast(err.message || "Suppression impossible.", true); });
      return;
    }
    var item = event.target.closest("[data-g-photo]");
    if (item) openLightbox(item.getAttribute("data-g-photo"));
  });

  panel.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    var item = event.target.closest("[data-g-photo]");
    if (!item) return;
    event.preventDefault();
    openLightbox(item.getAttribute("data-g-photo"));
  });

  /* Fenêtres */
  document.querySelectorAll("[data-g-close]").forEach(function (btn) {
    btn.addEventListener("click", function () { closeModal(btn.closest(".g-modal")); });
  });
  document.querySelectorAll(".g-modal").forEach(function (modal) {
    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeModal(modal);
    });
  });

  /* Entrée dans l'espace salon */
  document.querySelectorAll("[data-g-admin]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      if (state.admin) {
        root.scrollIntoView({ behavior: "smooth", block: "start" });
        toast("Vous êtes déjà connecté à l'espace salon.");
        return;
      }
      setError(loginModal, "");
      openModal(loginModal);
      var input = loginModal.querySelector("input[type=password]");
      if (input) { input.value = ""; setTimeout(function () { input.focus(); }, 50); }
    });
  });

  var loginForm = loginModal && loginModal.querySelector("[data-g-login-form]");
  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = loginForm.querySelector("input[type=password]");
      var value = (input && input.value || "").trim();
      if (!value) { setError(loginModal, "Entrez le mot de passe."); return; }
      var submit = loginForm.querySelector("button[type=submit]");
      if (submit) submit.disabled = true;
      login(value).then(function (ok) {
        if (!ok) { setError(loginModal, "Mot de passe incorrect."); return; }
        closeModal(loginModal);
        toast("Bienvenue dans l'espace salon.");
        root.scrollIntoView({ behavior: "smooth", block: "start" });
      }).catch(function () {
        setError(loginModal, "Connexion impossible. Vérifiez votre réseau.");
      }).then(function () { if (submit) submit.disabled = false; });
    });
  }

  var logoutBtn = root.querySelector("[data-g-logout]");
  if (logoutBtn) logoutBtn.addEventListener("click", logout);

  var addBtn = root.querySelector("[data-g-add]");
  if (addBtn) {
    addBtn.addEventListener("click", function () {
      var form = uploadModal.querySelector("form");
      if (form) form.reset();
      setError(uploadModal, "");
      var dateInput = uploadModal.querySelector('input[type="date"]');
      if (dateInput) dateInput.value = todayISO();
      var catInput = uploadModal.querySelector("select");
      if (catInput) catInput.value = state.categorie;
      var progress = uploadModal.querySelector("[data-g-progress]");
      if (progress) progress.hidden = true;
      openModal(uploadModal);
    });
  }

  var uploadForm = uploadModal && uploadModal.querySelector("[data-g-upload-form]");
  if (uploadForm) {
    uploadForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!state.admin) { setError(uploadModal, "Reconnectez-vous à l'espace salon."); return; }

      var dateInput = uploadForm.querySelector('input[type="date"]');
      var catInput = uploadForm.querySelector("select");
      var legendInput = uploadForm.querySelector('input[type="text"], input:not([type])');
      var fileInput = uploadForm.querySelector('input[type="file"]');
      var files = fileInput && fileInput.files ? Array.prototype.slice.call(fileInput.files) : [];
      var submit = uploadForm.querySelector("[data-g-submit]");
      var progress = uploadForm.querySelector("[data-g-progress]");
      var progressText = uploadForm.querySelector("[data-g-progress-text]");
      var progressFill = uploadForm.querySelector("[data-g-progress-fill]");

      if (!files.length) { setError(uploadModal, "Choisissez au moins une photo."); return; }

      var jour = dateInput && dateInput.value ? dateInput.value : todayISO();
      var categorie = catInput && catInput.value ? catInput.value : "salon";
      var legende = legendInput && legendInput.value ? legendInput.value.trim().slice(0, 160) : "";

      setError(uploadModal, "");
      if (submit) submit.disabled = true;
      if (progress) progress.hidden = false;

      var done = 0;
      var failed = 0;

      function step() {
        if (done >= files.length) {
          if (progressFill) progressFill.style.width = "100%";
          if (submit) submit.disabled = false;
          if (failed) {
            setError(uploadModal, failed + " photo(s) n'ont pas pu être publiées.");
          } else {
            closeModal(uploadModal);
            toast(done + (done > 1 ? " photos publiées." : " photo publiée."));
          }
          load();
          return;
        }
        var file = files[done];
        if (progressText) progressText.textContent = "Envoi " + (done + 1) + " / " + files.length + "…";
        prepare(file).then(function (prepared) {
          return uploadOne({
            jour: jour,
            categorie: categorie,
            legende: legende,
            mime: prepared.mime,
            largeur: prepared.largeur,
            hauteur: prepared.hauteur,
            data: prepared.data
          });
        }).then(function () {
          done += 1;
        }).catch(function (err) {
          failed += 1;
          done += 1;
          if (err && err.message) setError(uploadModal, err.message);
        }).then(function () {
          if (progressFill) progressFill.style.width = Math.round((done / files.length) * 100) + "%";
          step();
        });
      }

      step();
    });
  }

  /* Visionneuse */
  if (lightbox) {
    lightbox.querySelector("[data-g-lb-close]").addEventListener("click", closeLightbox);
    lightbox.querySelector("[data-g-lb-prev]").addEventListener("click", function () { stepLightbox(-1); });
    lightbox.querySelector("[data-g-lb-next]").addEventListener("click", function () { stepLightbox(1); });
    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener("keydown", function (event) {
    if (lightbox && lightbox.classList.contains("is-open")) {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") stepLightbox(-1);
      if (event.key === "ArrowRight") stepLightbox(1);
      return;
    }
    if (event.key === "Escape") {
      document.querySelectorAll(".g-modal.is-open").forEach(closeModal);
    }
  });

  
  /* Bascule Fil déroulant / Par jour */
  Array.prototype.slice.call(root.querySelectorAll("[data-g-view]")).forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.view = btn.getAttribute("data-g-view");
      root.querySelectorAll("[data-g-view]").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      render();
    });
  });

  /* Démarrage : restaure une session éventuelle */
  load().then(function () {
    if (!state.key) return;
    verifyKey(state.key).then(function (ok) {
      if (ok) { setAdmin(true); return; }
      sessionStorage.removeItem(KEY_STORAGE);
      state.key = "";
    });
  });
})();
