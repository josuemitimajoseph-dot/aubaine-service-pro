/* ============================================================
   Aubaine Service Pro — scripts partagés
   Chargé en `defer` sur toutes les pages du site.
   ============================================================ */
(function () {
  "use strict";

  var doc = document;

  /* ---------- En-tête : ombre au défilement ---------- */
  var header = doc.getElementById("site-header");
  if (header) {
    var onScrollHeader = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScrollHeader();
    window.addEventListener("scroll", onScrollHeader, { passive: true });
  }

  /* ---------- Menu mobile ---------- */
  var menuBtn = doc.getElementById("menu-btn");
  var nav = doc.getElementById("primary-nav");

  if (menuBtn && nav) {
    var setMenu = function (open) {
      nav.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
      doc.body.classList.toggle("menu-open", open);
    };

    menuBtn.addEventListener("click", function () {
      setMenu(!nav.classList.contains("open"));
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () { setMenu(false); });
    });

    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });

    doc.addEventListener("click", function (e) {
      if (!nav.classList.contains("open")) return;
      if (nav.contains(e.target) || menuBtn.contains(e.target)) return;
      setMenu(false);
    });

    var wideScreen = window.matchMedia("(min-width: 981px)");
    if (wideScreen.addEventListener) {
      wideScreen.addEventListener("change", function (e) {
        if (e.matches) setMenu(false);
      });
    }
  }

  /* ---------- Navigation : lien de page courante ---------- */
  var path = window.location.pathname.split("/").pop() || "index.html";
  doc.querySelectorAll(".nav a[href]").forEach(function (link) {
    var href = link.getAttribute("href");
    if (!href || href.charAt(0) === "#") return;
    var target = href.split("#")[0];
    if (target && target === path) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });

  /* ---------- Navigation : section active (pages ancrées) ---------- */
  var navLinks = Array.prototype.slice.call(doc.querySelectorAll('.nav a[href^="#"]'));
  if (navLinks.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var hash = "#" + entry.target.id;
        navLinks.forEach(function (link) {
          link.classList.toggle("active", link.getAttribute("href") === hash);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    doc.querySelectorAll("main section[id]").forEach(function (section) {
      spy.observe(section);
    });
  }

  /* ---------- Apparition douce au défilement ---------- */
  var revealItems = doc.querySelectorAll(".reveal");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!revealItems.length) {
    /* rien à animer */
  } else if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (el) { el.classList.add("in"); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealItems.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Vidéos : chargées uniquement au clic ----------
     Usage HTML :
       <div class="video-frame">
         <img src="…" alt="…">
         <button class="play-btn" type="button"
                 data-video="fichier.mp4"
                 data-title="Titre de la vidéo">
           …
         </button>
       </div>
     --------------------------------------------------------- */
  var videoButtons = doc.querySelectorAll("[data-video]");

  videoButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var src = btn.getAttribute("data-video");
      if (!src) return;

      var frame = btn.closest(".video-frame");
      if (!frame) return;

      var poster = btn.getAttribute("data-poster") || "";
      var title = btn.getAttribute("data-title") || "Vidéo Aubaine Service Pro";

      var video = doc.createElement("video");
      video.className = "video-player";
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute("preload", "auto");
      video.setAttribute("aria-label", title);
      if (poster) video.poster = poster;

      var source = doc.createElement("source");
      source.src = src;
      source.type = "video/mp4";
      video.appendChild(source);

      frame.replaceWith(video);

      var playing = video.play();
      if (playing && typeof playing.catch === "function") {
        playing.catch(function () {});
      }
    });
  });

  /* ---------- Formulaire de contact → /api/lead (Supabase) ---------- */
  var leadForm = doc.getElementById("lead-form");

  if (leadForm) {
    var statusEl = doc.getElementById("lead-status");

    var setStatus = function (text, isError) {
      if (!statusEl) return;
      statusEl.textContent = text || "";
      statusEl.classList.toggle("is-error", !!isError);
    };

    leadForm.addEventListener("submit", function (e) {
      e.preventDefault();

      var name = (leadForm.elements.name.value || "").trim();
      var phone = (leadForm.elements.phone.value || "").trim();
      var pole = leadForm.elements.pole.value;
      var message = (leadForm.elements.message.value || "").trim();

      var subject = leadForm.elements.sujet ? leadForm.elements.sujet.value : "";
      if (subject) {
        message = "[" + subject + "] " + message;
      }

      if (name.length < 2) {
        setStatus("Merci d'indiquer votre nom.", true);
        leadForm.elements.name.focus();
        return;
      }
      if (phone.replace(/[^0-9]/g, "").length < 7) {
        setStatus("Merci d'indiquer un numéro joignable.", true);
        leadForm.elements.phone.focus();
        return;
      }

      var submitBtn = leadForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      setStatus("Envoi en cours…", false);

      var payload = {
        name: name,
        phone: phone,
        pole: pole,
        message: message,
        page: window.location.pathname
      };

      fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error("http " + res.status);
          return res.json().catch(function () { return { ok: true }; });
        })
        .then(function (data) {
          if (data && data.ok === false) throw new Error("refus");
          leadForm.reset();
          setStatus("Merci ! Votre demande est bien enregistrée. Nous vous répondons rapidement.", false);
        })
        .catch(function () {
          var text = "Bonjour Aubaine Service Pro, je suis " + name + " (" + phone + "). " + message;
          var fallback = "https://wa.me/243851306600?text=" + encodeURIComponent(text);
          if (statusEl) {
            statusEl.textContent = "";
            statusEl.classList.add("is-error");
            statusEl.append("Envoi impossible pour le moment. ");
            var link = doc.createElement("a");
            link.href = fallback;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Écrivez-nous sur WhatsApp";
            link.style.textDecoration = "underline";
            statusEl.append(link);
            statusEl.append(".");
          }
        })
        .then(function () {
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ---------- Année du pied de page ---------- */
  doc.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
