/* Midway Construction & Dirtwork: site behavior. No libraries. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---- mobile menu ---- */
  var menuBtn = $(".menu-btn");
  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      var open = document.body.classList.toggle("menu-open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    $$(".nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        document.body.classList.remove("menu-open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("menu-open")) {
        document.body.classList.remove("menu-open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.focus();
      }
    });
  }

  /* ---- grade rod + hazard progress ---- */
  var rod = $(".rod"), receiver = rod && $(".receiver", rod), reading = rod && $(".reading", rod);
  var prog = $(".hazard-progress");
  var stages = $$("[data-stage]");
  var ticking = false, hideTimer;
  function onScroll() {
    var doc = document.documentElement;
    var max = Math.max(1, doc.scrollHeight - window.innerHeight);
    var p = Math.min(1, Math.max(0, window.scrollY / max));
    if (prog) prog.style.transform = "scaleX(" + p + ")";
    if (rod && receiver) {
      var h = rod.clientHeight - receiver.offsetHeight;
      receiver.style.top = (p * h) + "px";
      if (reading) {
        reading.style.top = (p * h + 12) + "px";
        var cur = null, mid = window.innerHeight * 0.45;
        stages.forEach(function (s) { if (s.getBoundingClientRect().top < mid) cur = s; });
        if (cur) reading.textContent = cur.getAttribute("data-stage");
        rod.classList.add("show-reading");
        clearTimeout(hideTimer);
        hideTimer = setTimeout(function () { rod.classList.remove("show-reading"); }, 1400);
      }
    }
    ticking = false;
  }
  if (rod || prog) {
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    if (rod) rod.classList.remove("show-reading");
  }

  /* ---- reveal on scroll ---- */
  var revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---- cross-section: only the slider builds the drawing; page scroll leaves it alone ---- */
  var xsec = $(".xsec");
  if (xsec) {
    var svg = $(".xsvg", xsec);
    var tabs = $$(".xs-stops button", xsec);
    var panel = $(".panel", xsec);
    var bar = $(".xs-bar", xsec), rail = $(".xs-rail", xsec);
    var fill = $(".xs-fill", xsec), thumb = $(".xs-thumb", xsec);
    var pImg = $("img", panel), pTitle = $("h3", panel), pText = $("p", panel), pLink = $("a", panel);
    var N = tabs.length, current = -1, pos = 0, anim = null;
    var lyrs = [];
    $$(".lyr", svg).forEach(function (l) { lyrs[parseInt(l.getAttribute("data-step"), 10)] = l; });
    var srcs = tabs.map(function (t) { return t.getAttribute("data-img").replace(/\.jpg$/, ".webp"); });
    var preloaded = false;
    function preload() {
      if (preloaded) return; preloaded = true;
      srcs.forEach(function (s) { var im = new Image(); im.decoding = "async"; im.src = s; });
    }
    function setStep(i) {
      if (i === current) return;
      current = i;
      var t = tabs[i];
      tabs.forEach(function (b, k) {
        b.setAttribute("aria-selected", k === i ? "true" : "false");
        b.tabIndex = k === i ? 0 : -1;
        b.classList.toggle("done", k < i);
      });
      lyrs.forEach(function (l, k) { l.classList.toggle("on", k === i); });
      pImg.src = srcs[i];
      pImg.alt = t.getAttribute("data-alt");
      pTitle.textContent = t.getAttribute("data-title");
      pText.textContent = t.getAttribute("data-text");
      pLink.href = t.getAttribute("data-href");
      pLink.textContent = t.getAttribute("data-link");
    }
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    /* p runs 0 to 1 along the slider */
    function render(p) {
      pos = p;
      var u = p * (N - 1);
      fill.style.transform = "scaleX(" + p + ")";
      thumb.style.left = (p * 100) + "%";
      lyrs.forEach(function (l, k) {
        /* each layer rises in on the way to its stop, then holds */
        var lp = k === 0 ? 1 : clamp((u - k + 0.8) / 0.6);
        l.style.opacity = lp;
        l.style.transform = reduce ? "" : "translateY(" + ((1 - lp) * 34).toFixed(1) + "px)";
        l.style.visibility = lp > 0 ? "visible" : "hidden";
      });
      setStep(Math.min(N - 1, Math.round(u)));
    }
    function stopAnim() { if (anim) { cancelAnimationFrame(anim); anim = null; } }
    /* glide the slider to a point, used by the step buttons and after a drag lets go */
    function glide(to) {
      stopAnim();
      var from = pos;
      if (reduce || Math.abs(to - from) < 0.001) { render(to); return; }
      var t0 = null, dur = 260 + Math.abs(to - from) * 700;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        render(from + (to - from) * e);
        anim = k < 1 ? requestAnimationFrame(step) : null;
      }
      anim = requestAnimationFrame(step);
    }
    function used() { if (!bar.classList.contains("used")) bar.classList.add("used"); }
    function goTo(i) { used(); glide(i / (N - 1)); }
    render(0);
    tabs.forEach(function (b, i) {
      b.addEventListener("click", function () { goTo(i); });
      b.addEventListener("keydown", function (e) {
        var n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = Math.min(N - 1, i + 1);
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = Math.max(0, i - 1);
        if (e.key === "Home") n = 0;
        if (e.key === "End") n = N - 1;
        if (n !== null) { e.preventDefault(); goTo(n); tabs[n].focus(); }
      });
    });
    lyrs.forEach(function (l, k) { l.addEventListener("click", function () { goTo(k); }); });
    /* drag the handle or press the rail; letting go settles on the nearest step */
    var dragging = false;
    function dragTo(x) {
      var r = rail.getBoundingClientRect();
      render(clamp((x - r.left) / r.width));
    }
    rail.addEventListener("pointerdown", function (e) {
      stopAnim(); used(); preload();
      dragging = true; bar.classList.add("dragging");
      try { rail.setPointerCapture(e.pointerId); } catch (err) {}
      dragTo(e.clientX); e.preventDefault();
    });
    rail.addEventListener("pointermove", function (e) { if (dragging) dragTo(e.clientX); });
    function endDrag() {
      if (!dragging) return;
      dragging = false; bar.classList.remove("dragging");
      glide(Math.round(pos * (N - 1)) / (N - 1));
    }
    rail.addEventListener("pointerup", endDrag);
    rail.addEventListener("pointercancel", endDrag);
    rail.addEventListener("lostpointercapture", endDrag);
    if ("IntersectionObserver" in window) {
      var po = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { preload(); po.disconnect(); }
      }, { rootMargin: "800px 0px" });
      po.observe(xsec);
    } else { preload(); }
  }

  /* ---- "how many outfits" work order ---- */
  var wo = $(".work-order");
  if (wo) {
    var boxes = $$("input[type=checkbox]", wo);
    var themNum = $(".meter.them .num"), themList = $(".meter.them ul"), usNum = $(".meter.us .num");
    var sendLink = $(".send-list");
    var shown = 0;
    function animateNum(el, to) {
      var from = parseInt(el.textContent, 10) || 0;
      if (reduce || from === to) { el.textContent = to; return; }
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var k = Math.min(1, (ts - start) / 450);
        el.textContent = Math.round(from + (to - from) * k);
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    function update() {
      var picked = boxes.filter(function (b) { return b.checked; });
      var trades = {};
      picked.forEach(function (b) { b.getAttribute("data-trades").split("|").forEach(function (t) { trades[t] = 1; }); });
      var names = Object.keys(trades);
      animateNum(themNum, names.length);
      themList.innerHTML = names.length ? names.map(function (n) { return "<li>" + n + "</li>"; }).join("") : "<li>Tick a job to see who you'd be calling.</li>";
      animateNum(usNum, picked.length ? 1 : 0);
      shown = picked.length;
      var needs = picked.map(function (b) { return b.value; }).join(",");
      sendLink.href = "/contact" + (needs ? "?needs=" + encodeURIComponent(needs) : "") + "#estimate";
      sendLink.querySelector("span").textContent = picked.length ? "Send this list to Pete" : "Get a free estimate";
    }
    boxes.forEach(function (b) { b.addEventListener("change", update); });
    update();
  }

  /* ---- job ticket strip: drag + arrows ---- */
  $$(".strip").forEach(function (strip) {
    var down = false, sx = 0, sl = 0, moved = false;
    strip.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse") return;
      down = true; moved = false; sx = e.clientX; sl = strip.scrollLeft;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (Math.abs(dx) > 5) { moved = true; strip.classList.add("dragging"); }
      strip.scrollLeft = sl - dx;
    });
    window.addEventListener("pointerup", function () { down = false; setTimeout(function () { strip.classList.remove("dragging"); }, 0); });
    var sec = strip.closest("section");
    var prev = sec && $(".strip-prev", sec), next = sec && $(".strip-next", sec);
    function by(d) { var card = $(".ticket", strip); var w = card ? card.offsetWidth + 26 : 360; strip.scrollBy({ left: d * w, behavior: reduce ? "auto" : "smooth" }); }
    if (prev) prev.addEventListener("click", function () { by(-1); });
    if (next) next.addEventListener("click", function () { by(1); });
  });

  /* ---- before / after slider ---- */
  $$(".ba").forEach(function (ba) {
    var r = $("input[type=range]", ba);
    function set() { ba.style.setProperty("--pos", r.value + "%"); }
    r.addEventListener("input", set);
    set();
    if (!reduce && "IntersectionObserver" in window) {
      var done = false;
      var bo = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting && !done) {
          done = true;
          var t0 = null;
          (function sweep(ts) {
            if (!t0) t0 = ts;
            var k = (ts - t0) / 1600;
            if (k >= 1) { r.value = 50; set(); return; }
            r.value = 50 + Math.sin(k * Math.PI * 2) * 30; set();
            requestAnimationFrame(sweep);
          })(performance.now());
          bo.disconnect();
        }
      }, { threshold: 0.6 });
      bo.observe(ba);
    }
  });

  /* ---- reviews rotator ---- */
  var revSec = $(".reviews-sec");
  if (revSec) {
    var revs = $$(".rev", revSec), dots = $$(".rev-nav button", revSec), ri = 0, rt = null, manual = false;
    var stage = $(".rev-stage", revSec);
    function showRev(i, back) {
      if (stage) stage.classList.toggle("back", !!back);
      ri = i;
      revs.forEach(function (r, k) { r.classList.toggle("on", k === i); r.setAttribute("aria-hidden", k === i ? "false" : "true"); });
      dots.forEach(function (d, k) {
        d.classList.remove("on", "done");
        if (k < i) d.classList.add("done");
        d.setAttribute("aria-current", k === i ? "true" : "false");
      });
      var d = dots[i]; void d.offsetWidth; d.classList.add("on");
      clearTimeout(rt);
      if (!reduce && !manual) rt = setTimeout(function () { showRev((ri + 1) % revs.length); }, 7000);
    }
    /* once someone taps or swipes, they drive it and the timer stops */
    function takeOver() { manual = true; clearTimeout(rt); revSec.classList.add("manual"); }
    dots.forEach(function (d, k) { d.addEventListener("click", function () { takeOver(); showRev(k, k < ri); }); });
    /* swipe left or right on the review to move between them */
    if (stage && revs.length > 1) {
      var sx = 0, sy = 0, dx = 0, down = false, swiping = false, pid = null;
      stage.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        down = true; swiping = false; sx = e.clientX; sy = e.clientY; dx = 0; pid = e.pointerId;
      });
      stage.addEventListener("pointermove", function (e) {
        if (!down || e.pointerId !== pid) return;
        dx = e.clientX - sx;
        var dy = e.clientY - sy;
        if (!swiping) {
          if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
          swiping = true; takeOver(); stage.classList.add("dragging");
          try { stage.setPointerCapture(pid); } catch (err) {}
        }
        e.preventDefault();
        var cur = revs[ri];
        cur.style.transform = "translateX(" + dx + "px)";
        cur.style.opacity = Math.max(0.35, 1 - Math.abs(dx) / 400);
      });
      function endSwipe() {
        if (!down) return;
        down = false;
        if (!swiping) return;
        swiping = false; stage.classList.remove("dragging");
        var cur = revs[ri];
        cur.style.transform = ""; cur.style.opacity = "";
        var n = revs.length;
        if (dx <= -50) showRev((ri + 1) % n, false);
        else if (dx >= 50) showRev((ri - 1 + n) % n, true);
      }
      stage.addEventListener("pointerup", endSwipe);
      stage.addEventListener("pointercancel", endSwipe);
      stage.addEventListener("lostpointercapture", endSwipe);
    }
    /* long reviews: clamped, Read more opens the full text and stops the rotation while it is open */
    $$(".rev-more", revSec).forEach(function (b) {
      var fig = b.closest(".rev"), q = $("blockquote", fig);
      b.addEventListener("click", function () {
        var open = !fig.classList.contains("open");
        fig.classList.toggle("open", open);
        b.setAttribute("aria-expanded", open ? "true" : "false");
        b.textContent = open ? "Show less" : "Read more";
        clearTimeout(rt);
        if (open) revSec.classList.add("paused"); else { revSec.classList.remove("paused"); showRev(ri); }
      });
    });
    revSec.addEventListener("mouseenter", function () { revSec.classList.add("paused"); clearTimeout(rt); });
    revSec.addEventListener("mouseleave", function () { if (manual || $(".rev.open", revSec)) return; revSec.classList.remove("paused"); showRev(ri); });
    showRev(0);
  }

  /* ---- jump bar on services ---- */
  var jump = $(".jump");
  if (jump && "IntersectionObserver" in window) {
    var links = $$("a", jump);
    var jo = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (a) {
            var on = a.getAttribute("href") === "#" + e.target.id;
            a.classList.toggle("on", on);
            if (on && a.scrollIntoView) { var ul = a.closest("ul"); ul.scrollTo({ left: a.offsetLeft - 20, behavior: reduce ? "auto" : "smooth" }); }
          });
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    $$(".svc[id]").forEach(function (s) { jo.observe(s); });
  }
  /* on a single service page, keep its tab in view in the bar */
  var jcur = jump && $("a.on", jump);
  if (jcur) { var jul = jcur.closest("ul"); jul.scrollLeft = Math.max(0, jcur.offsetLeft - 20); }

  /* ---- gallery filters + lightbox ---- */
  var gal = $(".gallery");
  if (gal) {
    var items = $$(".g", gal);
    $$(".filters button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$(".filters button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        var f = b.getAttribute("data-filter");
        items.forEach(function (it) { it.classList.toggle("hide", f !== "all" && it.getAttribute("data-cat").indexOf(f) === -1); });
      });
    });
    var lb = $(".lightbox"), lbImg = $("img", lb), lbCap = $("p", lb), li = 0, lastFocus = null;
    function visible() { return items.filter(function (it) { return !it.classList.contains("hide"); }); }
    function openLb(it) {
      var vis = visible(); li = vis.indexOf(it);
      var im = $("img", it);
      lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
      lbCap.textContent = it.getAttribute("data-caption") || "";
      lastFocus = document.activeElement;
      lb.classList.add("open"); $(".lb-close", lb).focus();
    }
    function step(d) { var vis = visible(); li = (li + d + vis.length) % vis.length; openLb(vis[li]); }
    function closeLb() { lb.classList.remove("open"); if (lastFocus) lastFocus.focus(); }
    items.forEach(function (it) { it.addEventListener("click", function () { openLb(it); }); });
    $(".lb-close", lb).addEventListener("click", closeLb);
    $(".lb-prev", lb).addEventListener("click", function () { step(-1); });
    $(".lb-next", lb).addEventListener("click", function () { step(1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") closeLb();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    });
  }

  /* ---- estimate form: emails Pete through FormSubmit ----
     FormSubmit delivers nothing until Pete clicks the one-time "Activate Form" link it emails him,
     and it answers success:"false" until then. While that is pending (or if FormSubmit is down or slow)
     the request goes out through /estimate.php instead, so no request is lost.
     Once Pete has activated it: drop sendBackup() and estimate.php, and point the form's action at FormSubmit. */
  var form = $("#estimate-form");
  if (form) {
    var note = $(".notice", form.parentNode), sendBtn = $('button[type="submit"]', form), btnText = sendBtn ? sendBtn.textContent : "";
    var tField = form.querySelector('input[name="t"]'), loadedAt = Date.now();
    var say = function (ok, msg) {
      note.className = "notice show " + (ok ? "ok" : "err");
      note.innerHTML = "";
      note.appendChild(document.createTextNode(msg + " "));
      if (!ok) { var a = document.createElement("a"); a.href = "tel:+13072540578"; a.textContent = "Call or text 307-254-0578"; note.appendChild(a); }
      note.focus();
    };
    var FORMSUBMIT = "https://formsubmit.co/ajax/pete.midway@gmail.com", WAIT_MS = 12000;
    /* No more than 5 sends per visitor per hour */
    var tooMany = function () {
      try {
        var now = Date.now(), hits = JSON.parse(localStorage.getItem("mcdEstimate") || "[]").filter(function (t) { return t > now - 3600000; });
        if (hits.length >= 5) return true;
        hits.push(now); localStorage.setItem("mcdEstimate", JSON.stringify(hits));
      } catch (e) { /* storage blocked, skip the limit */ }
      return false;
    };
    var sendFormSubmit = function () {
      var val = function (n) { return form.elements[n].value.trim(); }, d = new FormData();
      var needs = $$('input[name="needs[]"]:checked', form).map(function (c) { return c.parentNode.textContent.trim(); });
      d.append("Name", val("name"));
      d.append("Phone", val("phone"));
      d.append("Email", val("email") || "(none given)");
      d.append("Needs", needs.join(", ") || "(none ticked)");
      d.append("Where", val("where") || "(not given)");
      d.append("When", val("when") || "(not given)");
      d.append("Job", val("message") || "(nothing written)");
      if (val("email")) d.append("_replyto", val("email"));
      d.append("_subject", "Estimate request: " + val("name"));
      d.append("_template", "table");
      d.append("_captcha", "false");
      var ctrl = window.AbortController ? new AbortController() : null;
      return new Promise(function (done, fail) {
        var timer = setTimeout(function () { fail(new Error("slow")); if (ctrl) ctrl.abort(); }, WAIT_MS);
        fetch(FORMSUBMIT, { method: "POST", body: d, headers: { Accept: "application/json" }, signal: ctrl ? ctrl.signal : undefined })
          .then(function (r) { return r.json(); })
          .then(function (j) { if (String(j.success) !== "true") throw new Error("not active"); done(); })
          .catch(fail)
          .then(function () { clearTimeout(timer); });
      });
    };
    var sendBackup = function () {
      return fetch("/estimate.php", { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (d) { if (!d.ok) { var err = new Error("backup"); err.shown = d.message || "Sorry, that didn't go through."; throw err; } });
    };
    try {
      var params = new URLSearchParams(location.search), q = params.get("needs");
      if (q) q.split(",").forEach(function (v) { var c = form.querySelector('input[name="needs[]"][value="' + v.replace(/[^a-z-]/g, "") + '"]'); if (c) c.checked = true; });
      if (params.get("sent")) say(true, "Thanks, it's on its way to Pete. He'll get back to you soon.");
      else if (params.get("error")) say(false, "Sorry, that didn't go through.");
    } catch (e) { /* old browser, skip prefill */ }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.elements.name, phone = form.elements.phone;
      if (!name.value.trim() || !phone.value.trim()) { say(false, "Please add your name and phone number."); (name.value.trim() ? phone : name).focus(); return; }
      var elapsed = Date.now() - loadedAt;
      if (tField) tField.value = elapsed;
      if (!window.fetch || !window.FormData || !window.Promise) { form.submit(); return; }
      var thanks = function () { form.reset(); loadedAt = Date.now(); say(true, "Thanks, it's on its way to Pete. He'll get back to you soon."); };
      if (form.elements.company.value || elapsed < 3000) { thanks(); return; } /* a bot: pretend it worked */
      if (!/\d{3}.*\d{4}/.test(phone.value)) { say(false, "Please check the phone number."); return; }
      if (!form.elements.email.validity.valid) { say(false, "Please check the email address, or leave it blank."); return; }
      if (tooMany()) { say(false, "Too many requests."); return; }
      sendBtn.disabled = true; sendBtn.textContent = "Sending...";
      sendFormSubmit().catch(sendBackup)
        .then(thanks)
        .catch(function (err) { say(false, err.shown || "Sorry, that didn't go through. Check your connection."); })
        .then(function () { sendBtn.disabled = false; sendBtn.textContent = btnText; });
    });
  }

  /* ---- year ---- */
  $$(".yr").forEach(function (y) { y.textContent = new Date().getFullYear(); });
})();
