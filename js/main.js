/* Laurie Legault — small enhancements only. The site works without this file. */
(() => {
  /* ---- Links within the same page (Home, Work, Contact): scroll smoothly ----
     Arriving from another page at #cv still jumps straight there. */
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]:not(.skip):not(.bib-login-open)');   // "Sign in" opens its box instead (below)
    if (!link) return;
    const target = document.getElementById(link.getAttribute("href").slice(1));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    history.pushState(null, "", link.getAttribute("href"));
  });

  /* ---- "Read online": open the Word document in Microsoft's online viewer ----
     Only on the live site (Microsoft can't reach a file on this computer);
     otherwise the link simply opens the file itself. */
  const live = location.protocol === "https:" && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (live) {
    document.querySelectorAll("a.doc-read[data-doc]").forEach((link) => {
      const file = encodeURIComponent(new URL(link.dataset.doc, location.href).href);
      link.href = "https://view.officeapps.live.com/op/view.aspx?src=" + file;
    });
  }

  /* ---- Heights of the red bar and the © footer, so one-screen sections fit exactly ---- */
  const bar = document.querySelector(".site-nav");
  const footer = document.querySelector(".colophon");
  const setHeights = () => {
    if (bar) document.documentElement.style.setProperty("--nav-h", bar.offsetHeight + "px");
    if (footer) document.documentElement.style.setProperty("--footer-h", footer.offsetHeight + "px");
  };
  setHeights();
  addEventListener("resize", setHeights);

  /* ---- Galleries of cards (Projects, Awards): glide left / right like walking past paintings ----
     Arrows appear only when there are more cards than fit. Swipe, trackpad and ← → keys work too.
     Without JavaScript the row simply scrolls sideways. */
  const svgNS = "http://www.w3.org/2000/svg";
  const arrow = (d) => {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    svg.append(path);
    return svg;
  };
  document.querySelectorAll(".gallery").forEach((gallery) => {
    const track = gallery.querySelector(".works__row, .gallery__track");   // cards, or photos (book gallery)
    if (!track) return;
    const cards = () => [...track.children];
    const makeButton = (dir) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gallery__btn gallery__btn--" + dir;
      b.setAttribute("aria-label", dir === "prev" ? "Previous" : "Next");
      b.append(arrow(dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"));
      b.hidden = true;
      gallery.append(b);
      return b;
    };
    const prev = makeButton("prev");
    const next = makeButton("next");
    const step = () => {
      const card = cards()[0];
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return card ? card.getBoundingClientRect().width + gap : track.clientWidth * 0.8;
    };
    const glide = (dir) => track.scrollBy({ left: dir * step(), behavior: reduceMotion.matches ? "auto" : "smooth" });
    prev.addEventListener("click", () => glide(-1));
    next.addEventListener("click", () => glide(1));
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        glide(e.key === "ArrowLeft" ? -1 : 1);
      }
    });
    const update = () => {
      const scrollable = track.scrollWidth > track.clientWidth + 2;
      gallery.classList.toggle("is-scrollable", scrollable);
      prev.hidden = next.hidden = !scrollable;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
      // Cards at least 3/4 in view are lit; the others are dimmed (CSS, only while the row glides).
      // Measured from layout (offsetLeft), so a dimmed card's smaller size doesn't count.
      const left = track.scrollLeft, right = left + track.clientWidth;
      cards().forEach((c) => {
        const a = c.offsetLeft, b = a + c.offsetWidth;
        const shown = Math.max(0, Math.min(b, right) - Math.max(a, left));
        c.classList.toggle("is-in-view", shown >= c.offsetWidth * 0.75);
      });
    };
    // Photos (book gallery): drag them sideways with the mouse too (fingers and trackpads already swipe)
    if (track.matches(".gallery__track")) {
      let startX = 0, startLeft = 0, down = false, dragged = false;
      track.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        down = true; dragged = false; startX = e.clientX; startLeft = track.scrollLeft;
      });
      track.addEventListener("pointermove", (e) => {
        if (!down) return;
        if (!track.classList.contains("is-dragging") && Math.abs(e.clientX - startX) > 4) {
          track.classList.add("is-dragging");
          dragged = true;
          track.setPointerCapture(e.pointerId);
        }
        if (track.classList.contains("is-dragging")) track.scrollLeft = startLeft - (e.clientX - startX);
      });
      const end = () => {
        if (!down) return;
        down = false;
        if (!track.classList.contains("is-dragging")) return;
        // settle on the nearest photo
        const mid = track.scrollLeft + track.clientWidth / 2;
        const near = cards().reduce((best, c) => {
          const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
          return d < best.d ? { c, d } : best;
        }, { c: null, d: Infinity }).c;
        track.classList.remove("is-dragging");
        if (near) track.scrollTo({ left: near.offsetLeft + near.offsetWidth / 2 - track.clientWidth / 2, behavior: reduceMotion.matches ? "auto" : "smooth" });
      };
      track.addEventListener("pointerup", end);
      track.addEventListener("pointercancel", end);
      // a drag is not a click: don't open the photo it ended on
      track.addEventListener("click", (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
    }
    track.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(track);
    // Cards added or removed later: check again
    new MutationObserver(update).observe(track, { childList: true });
    update();
  });

  /* ---- Photo viewer (book gallery): click a photo to see it large ----
     ← → (or the arrows, or a swipe) for the previous / next photo, round and round; Esc, × or a click on the
     dark veil closes it, and the gallery row follows to the photo you were looking at. */
  const viewer = document.querySelector("#viewer");
  const photos = [...document.querySelectorAll(".plate__open")];
  if (viewer && photos.length && viewer.showModal) {
    const big = viewer.querySelector(".viewer__img");
    const text = viewer.querySelector(".viewer__text");
    const count = viewer.querySelector(".viewer__count");
    let at = 0;
    const show = (i) => {
      at = (i + photos.length) % photos.length;
      const img = photos[at].querySelector("img");
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      big.width = img.naturalWidth || img.width;
      big.height = img.naturalHeight || img.height;
      big.style.animation = "none"; void big.offsetWidth; big.style.animation = "";   // the soft fade-in, every time
      text.textContent = photos[at].closest(".plate__fig").querySelector(".plate__label").textContent;
      count.textContent = (at + 1) + " / " + photos.length;
    };
    photos.forEach((b, i) => b.addEventListener("click", () => { show(i); viewer.showModal(); }));
    viewer.querySelector(".viewer__btn--prev").addEventListener("click", () => show(at - 1));
    viewer.querySelector(".viewer__btn--next").addEventListener("click", () => show(at + 1));
    viewer.querySelector(".viewer__close").addEventListener("click", () => viewer.close());
    viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });   // the dark veil
    viewer.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); show(at - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(at + 1); }
    });
    // swipe on phones
    let sx = null;
    viewer.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") sx = e.clientX; });
    viewer.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const d = e.clientX - sx; sx = null;
      if (Math.abs(d) > 40) show(at + (d < 0 ? 1 : -1));
    });
    // on closing: back to the photo in the row, and focus on it
    viewer.addEventListener("close", () => {
      const b = photos[at];
      b.closest(".plate").scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
      b.focus({ preventScroll: true });
    });
  }

  /* ---- Sections fade into view once, as you scroll down or when the page loads ----
     Only sections marked class="fade". Without JavaScript they are simply visible. */
  const fading = document.querySelectorAll(".fade");
  if (fading.length && document.documentElement.classList.contains("fade-ready")) {
    // Each section fades in ONCE, the first time it comes into view (scrolling down, or right
    // after the page loads/reloads), then stays: it is never hidden again, so scrolling back up
    // or down past it shows it straight away.
    // Shown at once, without fading (a section above the screen, e.g. a reload lower down the page)
    const showNow = (el) => {
      el.classList.add("fade-instant", "is-visible");
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("fade-instant")));
    };
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const box = entry.boundingClientRect;
        let done = false;
        if (box.top < 0 && (entry.isIntersecting || box.bottom <= 0)) { showNow(entry.target); done = true; }
        else if (entry.intersectionRatio >= 0.12) { entry.target.classList.add("is-visible"); done = true; }
        if (done) seen.unobserve(entry.target);       // shown for good: stop watching it
      });
    }, { threshold: [0, 0.12] });
    fading.forEach((el) => seen.observe(el));
  }

  /* ---- La bibitte à sucre: the caramel photo belongs to the title screen ----
     The photo scrolls up with the page, pushed by the Newsletter under it (CSS). This script only:
     - keeps the strip behind the bar lined up with the photo while it is being pushed up (--push),
     - makes that strip turn cream exactly at the photo's bottom edge (--cut), so as the edge passes behind
       the bar it is photo above the edge and cream below it, never a sudden jump, and
     - once the photo's edge passes the middle of the bar, adds body class "bib-light": the bar turns dark brown.
       Back on the photo, it turns white again. */
  const bibPhoto = document.querySelector(".bibitte .bib-hero__photo");
  const bibStrip = document.querySelector(".bib-barbg");
  const bibPill = document.querySelector(".bib-pill");
  if (bibPhoto) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const box = bibPhoto.getBoundingClientRect();
      // how far the photo has moved: up as you scroll, and also DOWN when the page stretches past the top
      // (the bounce on Mac/iPhone), so the strip behind the bar never comes apart from the photo
      const push = box.top;
      if (bibStrip) {
        // At the very top nothing is under the bar yet, so the strip is switched off. This also covers the
        // bounce when you pull past the top (Mac/iPhone): browsers don't report that movement, so a strip
        // left on would stay put while the photo moves down, showing the photo twice.
        bibStrip.classList.toggle("is-off", scrollY <= 1);
        bibStrip.style.setProperty("--push", push + "px");
        bibStrip.style.setProperty("--cut", Math.max(0, box.bottom) + "px");   // where the photo ends, from the top of the screen
      }
      // the bar turns dark brown once the photo's edge has passed its middle
      const pillBox = bibPill ? bibPill.getBoundingClientRect() : { top: 0, bottom: 60 };
      document.body.classList.toggle("bib-light", box.bottom <= (pillBox.top + pillBox.bottom) / 2);
      // while the edge is behind the bar, each line of text is split at the edge: white above it (over the
      // photo), dark brown below it (over the cream), so nothing is ever half-unreadable (user)
      const crossing = !!bibPill && box.bottom > pillBox.top && box.bottom < pillBox.bottom;
      document.body.classList.toggle("bib-crossing", crossing);
      if (crossing) bibPill.style.setProperty("--edge", (box.bottom - pillBox.top) + "px");
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    update();

    /* Title slideshow: every 5 seconds the next photo cross-fades in (CSS does the fade), in the title screen
       and in the strip behind the bar at the same moment. Pauses while the tab is hidden. */
    const heroSlides = [...bibPhoto.querySelectorAll(".bib-slide")];
    const stripSlides = bibStrip ? [...bibStrip.querySelectorAll(".bib-slide")] : [];
    if (heroSlides.length > 1) {
      let current = 0;
      const show = (i) => {
        [heroSlides, stripSlides].forEach((set) => set.forEach((s, n) => s.classList.toggle("is-on", n === i)));
      };
      setInterval(() => {
        if (document.hidden) return;
        current = (current + 1) % heroSlides.length;
        show(current);
      }, 5000);
    }
  }

  /* ---- La bibitte à sucre: Newsletter cards ----
     As many whole cards side by side as fit (up to 4), spread across the whole width, issue 1 on the far
     left. Every 3 seconds they all move one step to the left like a belt, round and round: the card on the
     left slides off the edge while the next one slides in from the right (no card ever jumps across where
     you can see it). For that, the cards are copied once (the copies are hidden from screen readers and Tab).
     Phones (room for one): one card in the middle, the next ones peeking in, moving the same way.
     < > and dragging with a finger (or the mouse) move them; clicking any card you can see opens its issue. It waits while the mouse is
     over the cards, while something in it has keyboard focus, while the tab is hidden or the cards are off
     screen, and doesn't move on its own when the reader prefers reduced motion.
     When ALL the issues fit side by side (e.g. 4 issues on a laptop), they simply stay still: no sliding, no < >,
     no dragging (user). With more issues than fit, it slides as described above.
     Each card gets --pos (its place, in card steps from the middle); CSS does the moving. */
  const carousel = document.querySelector(".bib-carousel");
  if (carousel) {
    const list = carousel.querySelector(".bib-issues");
    const originals = [...list.querySelectorAll(".bib-issue")];
    const n = originals.length;
    const controls = carousel.querySelector(".bib-carousel__controls");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // the copies, so a card can leave on the left while "the same" card arrives on the right
    const copies = n > 1 ? originals.map((card) => {
      const copy = card.cloneNode(true);
      copy.classList.add("is-copy");
      copy.setAttribute("aria-hidden", "true");
      copy.querySelector("a").setAttribute("tabindex", "-1");
      copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      list.appendChild(copy);
      return copy;
    }) : [];
    const items = originals.concat(copies);
    const N = items.length;
    let wide, active, slots = 0, still = false;   // still: every issue fits on screen, so nothing moves (user)
    let hovered = false, focused = false, visible = true;
    const where = items.map(() => 0);

    // How many whole cards fit side by side (at least 14rem each, 1.5rem apart, 3.5rem kept for each < >), up to 4
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const fit = () => Math.max(1, Math.min(4, n, Math.floor((carousel.clientWidth - 7 * rem + 1.5 * rem) / (15.5 * rem))));

    // place in the line: wide = 0, 1, 2… from the left (-1 = just past the left edge, "slots" and up = waiting
    // past the right edge); phones = 0 in the middle, -1 left, 1 right
    const posOf = (j) => {
      let p = (((j - active) % N) + N) % N;
      if (wide) { if (p === N - 1) p = -1; }
      else if (p > N / 2) p -= N;
      return p;
    };
    const shown = (p) => (wide ? p >= 0 && p < slots : Math.abs(p) <= 1);
    const offset = () => (wide ? -(slots - 1) / 2 : 0);   // centres the row of cards

    const place = (item, p, animate) => {
      item.classList.toggle("no-anim", !animate);
      // wide: cards waiting past an edge sit half a step further out, so not even a sliver shows
      const out = wide && !shown(p) ? (p < 0 ? -0.5 : 0.5) : 0;
      item.style.setProperty("--pos", p + offset() + out);
      item.classList.toggle("is-side", !wide && Math.abs(p) === 1);
      item.classList.toggle("is-off", !shown(p));
      if (item.classList.contains("is-copy")) return;   // copies stay hidden from screen readers and Tab
      const link = item.querySelector("a");
      if (shown(p)) { link.removeAttribute("tabindex"); item.removeAttribute("aria-hidden"); }
      else { link.setAttribute("tabindex", "-1"); item.setAttribute("aria-hidden", "true"); }
    };

    // move by "steps" cards (1 = one to the left); a card going round the back always does it out of sight,
    // so it just jumps, every other card slides
    const go = (steps) => {
      if (still || N < 2 || !steps) return;
      active = (((active + steps) % N) + N) % N;
      items.forEach((item, j) => {
        const from = where[j], to = posOf(j);
        where[j] = to;
        place(item, to, to - from === -steps);
      });
    };

    let timer = 0;
    let dragging = false;
    const tick = () => { if (!reduce && !hovered && !focused && !dragging && visible && !document.hidden) go(1); };
    const restart = () => { clearInterval(timer); if (n > 1 && !still) timer = setInterval(tick, 3000); };   // faster (user); never when they all fit

    const setup = () => {
      slots = fit();
      wide = slots > 1;
      still = slots >= n;                    // all the issues fit side by side: no sliding, no < >, no dragging (user)
      active = 0;                            // issue 1 starts whole: far left (wide) or in the middle (phones) (user)
      carousel.classList.toggle("is-spread", wide);
      carousel.classList.toggle("is-still", still);
      carousel.style.setProperty("--slots", slots);
      controls.hidden = n < 2 || still;
      items.forEach((item, j) => { where[j] = posOf(j); place(item, where[j], false); });
      restart();
    };
    carousel.classList.add("is-on");
    setup();
    // when the window changes enough that a different number of cards fits, lay them out again
    if ("ResizeObserver" in window) new ResizeObserver(() => { if (fit() !== slots) setup(); }).observe(carousel);

    carousel.querySelector(".bib-carousel__prev").addEventListener("click", () => { go(-1); restart(); });
    carousel.querySelector(".bib-carousel__next").addEventListener("click", () => { go(1); restart(); });

    // Any card you can see opens its issue straight away when clicked (user); not after a drag
    let startX = null, startY = 0, dx = 0, moved = false;
    items.forEach((item) => item.querySelector("a").addEventListener("click", (e) => { if (moved) e.preventDefault(); }));

    // Drag with a finger (or the mouse): the cards follow, then settle on the nearest card when let go (user)
    const stepPx = () => {                    // the distance between two neighbouring cards, measured
      const a = items[where.indexOf(0)], b = items[where.indexOf(1)];
      if (!a || !b) return 300;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return Math.abs((rb.left + rb.right) / 2 - (ra.left + ra.right) / 2) || 300;
    };
    let step = 300;
    list.addEventListener("pointerdown", (e) => {
      if (still || N < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
      startX = e.clientX; startY = e.clientY; dx = 0; moved = false; step = stepPx();
    });
    list.addEventListener("pointermove", (e) => {
      if (startX === null) return;
      const x = e.clientX - startX, y = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(y)) return;   // a tap, or scrolling the page up / down
        dragging = moved = true;
        carousel.classList.add("is-dragging");
        try { list.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      dx = Math.max(-1.4 * step, Math.min(1.4 * step, x));          // at most a card and a bit at a time
      list.style.setProperty("--drag", dx + "px");
    });
    const endDrag = () => {
      startX = null;
      if (!dragging) return;
      dragging = false;
      carousel.classList.remove("is-dragging");
      list.style.setProperty("--drag", "0px");
      let steps = Math.round(-dx / step);
      if (!steps && Math.abs(dx) > step * 0.15) steps = dx < 0 ? 1 : -1;   // a short flick still moves one card
      go(steps);
      restart();
    };
    list.addEventListener("pointerup", endDrag);
    list.addEventListener("pointercancel", endDrag);

    list.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hovered = true; });
    list.addEventListener("pointerleave", () => { hovered = false; });
    carousel.addEventListener("focusin", () => { focused = true; });
    carousel.addEventListener("focusout", (e) => { if (!carousel.contains(e.relatedTarget)) focused = false; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(carousel);
    }
  }

  /* ---- Contact form: send it without leaving the page ----
     Posts to Web3Forms in the background (it emails the message to Laurie), then shows
     the thank-you note in place of the form. Never opens another page: if sending fails, a short note appears under
     the button. (Without JavaScript the form still goes to thanks.html.) */
  const form = document.querySelector(".letter-form");
  const sent = document.querySelector(".letter-sent");
  const failed = document.querySelector(".letter-form__error");
  const missing = document.querySelector(".letter-form__missing");
  if (form && sent && window.fetch) {
    const button = form.querySelector("button[type=submit]");
    const fields = [...form.querySelectorAll("[required]")];
    // Our own check instead of the browser's "Please fill in this field" pop-ups
    form.noValidate = true;
    const check = () => {
      let ok = true;
      fields.forEach((field) => {
        const bad = !field.value.trim() || !field.checkValidity();
        field.setAttribute("aria-invalid", bad ? "true" : "false");
        if (bad) ok = false;
      });
      return ok;
    };
    // Once the note is showing, it goes away as soon as everything is filled in
    fields.forEach((field) => field.addEventListener("input", () => {
      if (missing && !missing.hidden && check()) missing.hidden = true;
    }));
    const slot = form.parentElement;
    const showSent = () => {
      slot.style.minHeight = form.offsetHeight + "px";   // keep the form's place, so nothing moves
      sent.style.minHeight = form.offsetHeight + "px";   // and the same size of box
      form.hidden = true;
      sent.hidden = false;
      sent.focus();
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (failed) failed.hidden = true;
      if (!check()) {
        if (missing) missing.hidden = false;
        form.querySelector('[aria-invalid="true"]').focus();
        return;
      }
      if (missing) missing.hidden = true;
      // Opened as a file on this computer: just preview the note (nothing is sent)
      if (location.protocol === "file:") { showSent(); return; }
      button.disabled = true;
      button.textContent = "Sending…";
      try {
        const res = await fetch(form.action, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        const reply = await res.json().catch(() => ({}));
        if (!res.ok || !reply.success) throw new Error(reply.message || String(res.status));
        showSent();
      } catch {
        button.disabled = false;
        button.textContent = "Send";
        if (failed) failed.hidden = false;
      }
    });
  }

  /* ---- Bibitte: get the newsletter by email (#signup) ----
     Sends the address to Web3Forms in the background (it emails it to Laurie), then shows the thank-you line
     in place of the form. A missing or malformed address, or a failed send, shows a short red note.
     On this computer (file or localhost) nothing is sent: the thank-you line just shows, for previewing. */
  const signup = document.querySelector(".bib-signup__form");
  const signedUp = document.querySelector(".bib-signup__sent");
  if (signup && signedUp && window.fetch) {
    const field = signup.querySelector('input[type="email"]');
    const button = signup.querySelector('button[type="submit"]');
    const note = signup.querySelector(".bib-signup__note");
    const label = [...button.childNodes].map((n) => n.cloneNode(true));   // keeps the small French line (user)
    const say = (text) => { note.textContent = text; note.hidden = !text; };
    const valid = () => field.value.trim() !== "" && field.checkValidity();
    signup.noValidate = true;   // our own short note instead of the browser's pop-up
    field.addEventListener("input", () => {
      if (!note.hidden && valid()) { say(""); field.setAttribute("aria-invalid", "false"); }
    });
    const showDone = () => { signup.hidden = true; signedUp.hidden = false; signedUp.focus(); };
    signup.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!valid()) {
        field.setAttribute("aria-invalid", "true");
        say(field.value.trim() ? "Please check your email address." : "Please enter your email address.");
        field.focus();
        return;
      }
      field.setAttribute("aria-invalid", "false");
      say("");
      if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) { showDone(); return; }
      button.disabled = true;
      button.textContent = "Sending…";
      try {
        const res = await fetch(signup.action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(signup) });
        const reply = await res.json().catch(() => ({}));
        if (!res.ok || !reply.success) throw new Error(reply.message || String(res.status));
        showDone();
      } catch {
        button.disabled = false;
        button.replaceChildren(...label.map((n) => n.cloneNode(true)));
        say("Sorry, that didn't go through. Please try again.");
      }
    });
  }

  /* ---- Email link: show and copy the address instead of opening a mail app ----
     A mailto: link fails for visitors with no mail app set up (Gmail in the browser,
     Windows asking "how do you want to open this?"). So clicking Email shows the address
     and copies it; the address shown is itself a mailto: link for those who have a mail app.
     Without JavaScript the Email link stays a plain mailto: link.
     The address fades away after 3 s (it waits while the mouse or keyboard is on it). */
  const email = document.querySelector(".contact-email");
  const copied = document.querySelector(".contact-copied");
  if (email && copied) {
    let timer;
    const hide = () => {
      copied.classList.add("is-fading");
      const done = () => { if (copied.classList.contains("is-fading")) { copied.hidden = true; copied.classList.remove("is-fading"); } };
      if (reduceMotion.matches) done();
      else setTimeout(done, 900);   // a little after the 0.8 s fade in the CSS
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(hide, 3000); };
    const wait = () => { clearTimeout(timer); copied.classList.remove("is-fading"); };
    copied.addEventListener("mouseenter", wait);
    copied.addEventListener("focusin", wait);
    copied.addEventListener("mouseleave", () => { if (!copied.contains(document.activeElement)) later(); });
    copied.addEventListener("focusout", (e) => { if (!copied.contains(e.relatedTarget) && !copied.matches(":hover")) later(); });
    email.addEventListener("click", (e) => {
      e.preventDefault();
      const address = email.getAttribute("href").replace(/^mailto:/, "");
      const link = document.createElement("a");
      link.href = email.getAttribute("href");
      link.textContent = address;
      const status = document.createElement("span");
      copied.replaceChildren(link, status);
      copied.classList.remove("is-fading");
      copied.hidden = false;
      later();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(address).then(() => { status.textContent = " · copied"; }, () => {});
      }
    });
  }

  /* ---- La bibitte à sucre: SIGN-IN / SUBSCRIBE PROTOTYPE ("Sign in" and "Subscribe" on the title screen, "Become a patron" in the pop-up) ----
     Opens the sign-in box. It is ONLY a prototype: nothing is ever sent or saved. Pressing "Sign in" checks
     that both fields are filled in, wipes the password at once, and says it was only a prototype.
     Close with ×, Esc or a click outside; "Get the newsletter" closes it and goes to the email box (#signup). */
  const login = document.getElementById("bib-login");
  const loginOpen = document.querySelectorAll(".bib-login-open");   // "Sign in", "Subscribe", and the pop-up's "Become a patron"
  if (login && loginOpen.length && typeof login.showModal === "function") {
    const form = login.querySelector(".bib-login__form");
    const email = login.querySelector("#login-email");
    const pass = login.querySelector("#login-password");
    const note = login.querySelector(".bib-login__note");
    const done = login.querySelector(".bib-login__done");
    const say = (text) => { note.textContent = text; note.hidden = !text; };
    const reset = () => {
      form.reset(); form.hidden = false; done.hidden = true; say("");
      email.removeAttribute("aria-invalid"); pass.removeAttribute("aria-invalid");
    };
    const setMode = (mode) => login.classList.toggle("is-subscribe", mode === "subscribe");   // which words show
    loginOpen.forEach((b) => b.addEventListener("click", (e) => {
      e.preventDefault();
      reset();
      setMode(b.dataset.login);                        // "subscribe" on the Subscribe button, nothing on "Sign in"
      pass.autocomplete = b.dataset.login === "subscribe" ? "new-password" : "off";
      document.querySelectorAll("dialog[open]").forEach((d) => { if (d !== login) d.close(); });   // e.g. the end-of-page pop-up's "Become a patron"
      login.showModal();
      email.focus();
    }));
    form.addEventListener("submit", (e) => {
      e.preventDefault();                              // never sent anywhere (prototype)
      const emailOk = email.value.trim() !== "" && email.checkValidity();
      const passOk = pass.value !== "";
      email.setAttribute("aria-invalid", String(!emailOk));
      pass.setAttribute("aria-invalid", String(!passOk));
      if (!emailOk || !passOk) {
        say(!emailOk ? "Please enter a valid email. / Veuillez entrer un courriel valide." : "Please enter a password. / Veuillez entrer un mot de passe.");
        (!emailOk ? email : pass).focus();
        return;
      }
      pass.value = "";                                 // wiped straight away, never kept
      form.reset();
      form.hidden = true;
      done.hidden = false;
      done.focus();
    });
    const close = () => { reset(); login.close(); };   // nothing typed stays behind
    login.querySelector(".bib-pop__close").addEventListener("click", close);
    login.querySelector(".bib-login__join").addEventListener("click", close);
    // "No account? Subscribe here" / "Already a patron? Sign in": switch to the other version, keeping the email
    login.querySelectorAll(".bib-login__switch").forEach((b) => b.addEventListener("click", () => {
      pass.value = ""; say(""); setMode(b.dataset.to); form.hidden = false; done.hidden = true;
      pass.autocomplete = b.dataset.to === "subscribe" ? "new-password" : "off";
      email.focus();
    }));
    login.addEventListener("cancel", (e) => { e.preventDefault(); close(); });   // Esc
    login.addEventListener("click", (e) => {                                      // a click on the dimmed page around it
      if (e.target !== login) return;                  // (Enter in a field makes a "click" at 0,0 on the button: not outside)
      const r = login.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
  }

  /* ---- La bibitte à sucre: subscribe pop-up when the reader reaches the end of the page ----
     Centred over the dimmed page. Shown every time the reader arrives at the bottom (user): after it is
     closed (×, "Maybe later", Esc, a click outside, or a button) it comes back only once they have
     scrolled up and reached the bottom again. Never on top of another open box (e.g. Subscribe). */
  const pop = document.getElementById("bib-pop");
  if (pop && typeof pop.showModal === "function") {
    let armed = true;                               // false while the reader stays at the bottom after a showing
    const close = () => { pop.close(); };
    const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
    const check = () => {
      if (!atBottom()) { armed = true; return; }    // left the bottom: show it again next time
      if (!armed || pop.open || document.querySelector("dialog[open]")) return;
      armed = false;
      pop.showModal();                              // centred, page dimmed behind; focus goes into it
      pop.focus();                                  // start on the card itself, not on the × button
    };
    pop.querySelector(".bib-pop__close").addEventListener("click", close);
    pop.querySelector(".bib-pop__later").addEventListener("click", close);
    pop.querySelectorAll(".bib-pop__btn, .bib-pop__free-link").forEach((b) => b.addEventListener("click", close));
    pop.addEventListener("cancel", (e) => { e.preventDefault(); close(); });   // Esc
    pop.addEventListener("click", (e) => {                                      // click on the dimmed page around it
      if (e.target !== pop) return;
      const r = pop.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
    window.addEventListener("scroll", check, { passive: true });
  }

  /* ---- La bibitte à sucre, Paid content: the videocast card ----
     Hover (or keyboard focus): plays the preview (the whole video, on the home page), with sound once the visitor has clicked anywhere on the page. Click: opens the full video in a player.
     The addresses come from data-preview / data-full / data-poster; while they are empty the card just
     says "Coming soon". On touch screens (no hover) a tap opens the full video straight away. */
  document.querySelectorAll(".bib-video").forEach((card) => {
    const open = card.querySelector(".bib-video__open");
    const preview = card.querySelector(".bib-video__preview");
    const player = document.getElementById("bib-player");
    const full = card.dataset.full, clip = card.dataset.preview, poster = card.dataset.poster;
    // data-embed (Paid content page, user 2026-12-10): the video lives on Google Drive; clicking opens Drive's own
    // player inside the same pop-up. No hover preview for these (an embedded player can't be played on hover).
    const embed = card.dataset.embed;
    if (poster) open.style.setProperty("background-image", "url(\"" + poster + "\")");
    if (embed && player) {
      card.classList.add("is-ready");
      open.addEventListener("click", () => {
        player.classList.add("is-embed");
        const frame = player.querySelector(".bib-player__frame");
        frame.src = embed;
        player.showModal();
      });
      return;
    }
    if (!full || !player) return;                                   // nothing to play yet
    card.classList.add("is-ready");
    const video = player.querySelector(".bib-player__video");
    const start = () => {
      if (!clip || reduceMotion.matches) return;
      if (!preview.src) preview.src = clip;
      card.classList.add("is-previewing");
      // The preview plays WITH sound (user), except on cards marked data-muted (the Instagram card, user). Browsers only
      // allow sound once the visitor has clicked or tapped somewhere on the page; before that, it plays silently instead.
      preview.muted = card.hasAttribute("data-muted");
      preview.play().catch(() => { preview.muted = true; preview.play().catch(() => {}); });
    };
    const stop = () => { card.classList.remove("is-previewing"); preview.pause(); preview.currentTime = 0; };
    // data-autoplay (home page, user): the preview plays by itself, in a loop, while the video is on screen, and pauses
    // when it leaves. It starts MUTED (user); the small round button (shown when hovering the video) turns the sound on
    // and off, and the choice is kept while the page is open.
    const auto = card.hasAttribute("data-autoplay") && clip && !reduceMotion.matches;
    const muteBtn = card.querySelector(".bib-video__mute");
    let userMuted = true, onScreen = false;
    const showMute = () => {
      if (!muteBtn) return;
      muteBtn.setAttribute("aria-pressed", preview.muted ? "true" : "false");
      muteBtn.setAttribute("aria-label", preview.muted ? "Unmute" : "Mute");
      card.classList.toggle("is-muted", preview.muted);
    };
    const autoPlay = () => {
      if (!preview.src) preview.src = clip;
      card.classList.add("is-previewing");
      preview.muted = userMuted;
      preview.play().then(showMute).catch(() => { preview.muted = true; showMute(); preview.play().catch(() => {}); });
    };
    if (auto) {
      if (muteBtn) {
        muteBtn.hidden = false;
        showMute();
        muteBtn.addEventListener("click", () => {
          userMuted = !preview.muted;
          preview.muted = userMuted;
          showMute();
          if (onScreen && preview.paused) preview.play().catch(() => {});
        });
      }
      new IntersectionObserver((entries) => {
        onScreen = entries[0].isIntersecting;
        if (onScreen && !(player && player.open)) autoPlay(); else preview.pause();
      }, { threshold: 0.5 }).observe(card);
      if (player) player.addEventListener("close", () => { if (onScreen) autoPlay(); });
    } else {
      open.addEventListener("mouseenter", start);
      open.addEventListener("focus", start);
      open.addEventListener("mouseleave", stop);
      open.addEventListener("blur", stop);
    }
    open.addEventListener("click", () => {
      if (auto) preview.pause(); else stop();
      player.classList.remove("is-embed");
      if (video.getAttribute("src") !== full) video.src = full;
      if (poster) video.poster = poster;
      player.showModal();
      video.play().catch(() => {});
    });
  });
  // The one player, shared by all the video cards: close with ×, Esc or a click outside (pauses the video)
  const player = document.getElementById("bib-player");
  if (player) {
    const video = player.querySelector(".bib-player__video");
    const frame = player.querySelector(".bib-player__frame");
    // Closing empties the Drive player too, so its video stops
    const closePlayer = () => { video.pause(); if (frame) frame.removeAttribute("src"); player.close(); };
    player.querySelector(".bib-player__close").addEventListener("click", closePlayer);
    player.addEventListener("cancel", (e) => { e.preventDefault(); closePlayer(); });   // Esc
    player.addEventListener("click", (e) => { if (e.target === player) closePlayer(); });
  }

  /* ---- The Weekly Temptation: the meaning box of a highlighted expression (.bib-term) never runs off the side
     of the screen: when it opens, it is nudged sideways just enough (--tip-shift). The box itself is shown by CSS. ---- */
  document.querySelectorAll(".bib-term").forEach((t) => {
    const tip = t.querySelector(".bib-term__tip");
    const place = () => {
      tip.style.setProperty("--tip-shift", "0px");
      const r = tip.getBoundingClientRect(), pad = 12;
      let shift = 0;
      if (r.left < pad) shift = pad - r.left;
      else if (r.right > window.innerWidth - pad) shift = window.innerWidth - pad - r.right;
      tip.style.setProperty("--tip-shift", shift + "px");
    };
    t.addEventListener("mouseenter", () => requestAnimationFrame(place));
    t.addEventListener("focus", () => requestAnimationFrame(place));
    t.addEventListener("keydown", (e) => { if (e.key === "Escape") t.blur(); });   // Esc closes it
  });

  /* ---- "Read in French" / "Read in English" (user): one button at the top of the Social media page
     and one at the top of the Paid content page, each switching its whole page (or a [data-lang-scope] around it). The French starts hidden;
     the button swaps it with the English inside its scope. ---- */
  document.querySelectorAll('.bib-langswitch').forEach(function (langBtn) {
    var scope = langBtn.closest('[data-lang-scope]') || document.body;
    var toFr = langBtn.querySelector('.bib-langswitch__to-fr');
    var toEn = langBtn.querySelector('.bib-langswitch__to-en');
    var setLang = function (fr) {
      scope.classList.toggle('bib-show-fr', fr);
      scope.classList.toggle('bib-show-en', !fr);
      langBtn.setAttribute('aria-pressed', fr ? 'true' : 'false');
      toFr.hidden = fr; toEn.hidden = !fr;
    };
    setLang(false);
    langBtn.hidden = false;
    langBtn.addEventListener('click', function () { setLang(!scope.classList.contains('bib-show-fr')); });
  });

  /* ---- Current year in the colophon ---- */
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
