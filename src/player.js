/* Interactive MP4 Player: opens a .mp4int file and plays it with its questions. */
(function () {
  "use strict";
  const $ = function (s) { return document.querySelector(s); };
  const v = MP4INT.createTimeline($("#v")), ov = $("#ov"), box = $("#box"), stage = $("#stage"), bar = $("#bar");
  const drop = $("#drop"), fileInput = $("#file"), endBox = $("#end"), errBox = $("#err"), bigplay = $("#bigplay");

  const APP = window.mp4intApp || null; // set when running as the desktop app
  let cur = null;      // { manifest, assets }
  let engine = null;
  let slides = null;   // the presentation that is open
  let videoURL = null;
  const urls = new Map();

  function asset(id) {
    if (!cur || !cur.assets[id]) return null;
    if (!urls.has(id)) urls.set(id, URL.createObjectURL(cur.assets[id]));
    const info = (cur.manifest.assets || {})[id] || {};
    return { url: urls.get(id), type: cur.assets[id].type || info.type || "", name: info.name || id };
  }

  function showError(text) {
    errBox.textContent = text;
    errBox.hidden = false;
    clearTimeout(showError.t);
    showError.t = setTimeout(function () { errBox.hidden = true; }, 6000);
  }

  function reset() {
    if (slides) { const s = slides; slides = null; s.close(); }
    if (engine) engine.destroy();
    engine = null;
    v.unload();
    if (videoURL && videoURL.indexOf("blob:") === 0) URL.revokeObjectURL(videoURL);
    urls.forEach(function (u) { URL.revokeObjectURL(u); });
    urls.clear();
    videoURL = null;
    cur = null;
    endBox.hidden = true;
    bigplay.hidden = true;
    $("#marks").replaceChildren();
    $("#info").textContent = "";
  }

  // In the desktop app files are read straight from disk by their path.
  async function openPath(path) {
    return openFile(MP4INT.pathFile(path, await APP.stat(path), APP.read));
  }

  async function openFile(file) {
    if (APP && !file.path) {
      const p = APP.pathFor(file);
      if (p) return openPath(p);
    }
    reset();
    let video = file;
    try {
      if (await MP4INT.isMp4int(file)) {
        cur = await MP4INT.open(file);
        video = cur.video;
        const clipSources = MP4INT.clipsOf(cur.manifest).map(function (c) { return c.src; });
        for (const id of Object.keys(cur.assets)) {
          // the other videos are played straight from their place in the file
          if (!(cur.assets[id].path && clipSources.includes(id))) cur.assets[id] = await MP4INT.toBlob(cur.assets[id]);
        }
        await MP4INT.loadFonts(cur.manifest, cur.assets);
      } else {
        // an ordinary video: it simply plays, without questions
        cur = { manifest: { title: file.name, interactions: [] }, assets: {} };
      }
    } catch (e) {
      console.error(e);
      drop.hidden = false;
      showError(e.message || "לא הצלחתי לפתוח את הקובץ");
      return;
    }
    drop.hidden = true;
    videoURL = file.path ? APP.fileURL(file.path) : URL.createObjectURL(video);
    v.open(MP4INT.clipsOf(cur.manifest), function (src) {
      if (!src) return videoURL;
      const a = cur.assets[src];
      return a.path ? APP.rangeURL(a.path, a.start, a.size, a.type) : asset(src).url;
    });
    engine = MP4INT.createEngine({
      video: v,
      root: ov,
      ctx: { manifest: cur.manifest, asset: asset },
      onState: function (s) { bar.classList.toggle("locked", !!s.active); },
      openSlides: function (p, done) { openSlides([p], done); },
    });
    document.title = (cur.manifest.title || file.name) + " – Interactive MP4 Player";
    // the video waits on its first frame: Space (or the big button) starts it
    bigplay.hidden = false;
  }

  // ---------------------------------------------------------------- controls

  function togglePlay() {
    if (!cur || slides || (engine && engine.isActive())) return;
    if (!endBox.hidden) return replay();
    if (v.paused) v.play().catch(function () {}); else v.pause();
  }

  function replay() {
    endBox.hidden = true;
    if (engine) engine.restart();
    v.currentTime = 0;
    v.play().catch(function () {});
  }

  function updateTime() {
    const d = isFinite(v.duration) ? v.duration : 0;
    $("#time").textContent = MP4INT.fmtTime(v.currentTime) + " / " + MP4INT.fmtTime(d);
    $("#seekfill").style.width = (d ? (v.currentTime / d) * 100 : 0) + "%";
  }

  function drawMarks() {
    const marks = $("#marks");
    marks.replaceChildren();
    if (!cur || !isFinite(v.duration) || !v.duration) return;
    const pres = MP4INT.middlePresentations(cur.manifest);
    (cur.manifest.interactions || []).concat(pres).forEach(function (it) {
      const m = MP4INT.el("div", "mark" + (it.type === "card" ? " card" : pres.includes(it) ? " pres" : ""));
      m.style.left = Math.min(100, (it.time / v.duration) * 100) + "%";
      marks.append(m);
    });
  }

  v.addEventListener("loadedmetadata", function () {
    drawMarks();
    updateTime();
    const title = (cur && cur.manifest.title) || "";
    const count = cur ? (cur.manifest.interactions || []).length + MP4INT.middlePresentations(cur.manifest).length : 0;
    $("#info").textContent = [title, v.videoWidth + "×" + v.videoHeight, T(count ? count + " עצירות" : "סרטון רגיל")].filter(Boolean).join("  ·  ");
  });
  v.addEventListener("timeupdate", updateTime);
  v.addEventListener("seeked", updateTime);
  v.addEventListener("play", function () { $("#play").innerHTML = "&#10074;&#10074;"; bigplay.hidden = true; endBox.hidden = true; });
  v.addEventListener("pause", function () { $("#play").innerHTML = "&#9654;"; });
  v.addEventListener("error", function () { showError("הדפדפן לא מצליח לנגן את הווידאו שבקובץ (ייתכן שהקידוד שלו לא נתמך במחשב הזה)"); });
  v.addEventListener("ended", function () {
    if (!cur) return;
    showEnd();
    if (MP4INT.presentationsOf(cur.manifest).length) openSlides();
  });

  // without a list: the ones that come after the video
  function openSlides(only, done) {
    if (slides || !cur) return;
    box.classList.add("slides");
    const mine = MP4INT.showPresentations(stage, {
      list: only || MP4INT.presentationsOf(cur.manifest),
      asset: asset,
      last: !only,
      onFullscreen: toggleFullscreen,
      onClose: function () { box.classList.remove("slides"); if (slides === mine) slides = null; if (done) done(); },
    });
    slides = mine;
  }

  function showEnd() {
    const s = engine ? engine.score() : { total: 0 };
    const inner = MP4INT.el("div", "endin");
    inner.append(MP4INT.el("h2", null, "הסרטון הסתיים"));
    if (s.total) inner.append(MP4INT.el("p", null, "עניתם נכון בניסיון הראשון על " + s.firstTry + " מתוך " + s.total + " שאלות"));
    const again = MP4INT.el("button", "btn", "צפייה חוזרת");
    again.type = "button";
    again.addEventListener("click", replay);
    inner.append(again);
    if (MP4INT.presentationsOf(cur.manifest).length) {
      const show = MP4INT.el("button", "btn", "פתיחת המצגת");
      show.type = "button";
      show.style.marginInlineStart = "10px";
      show.addEventListener("click", function () { openSlides(); });
      inner.append(show);
    }
    endBox.replaceChildren(inner);
    endBox.hidden = false;
  }

  $("#play").addEventListener("click", togglePlay);
  bigplay.addEventListener("click", togglePlay);
  v.addEventListener("click", togglePlay);

  // seek bar
  const seek = $("#seek");
  let dragging = false;
  function seekTo(e) {
    if (!cur || !isFinite(v.duration) || (engine && engine.isActive())) return;
    const r = $("#seektrack").getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    v.currentTime = x * v.duration;
    endBox.hidden = true;
  }
  seek.addEventListener("pointerdown", function (e) { dragging = true; seek.setPointerCapture(e.pointerId); seekTo(e); });
  seek.addEventListener("pointermove", function (e) { if (dragging) seekTo(e); });
  seek.addEventListener("pointerup", function () { dragging = false; });
  seek.addEventListener("pointercancel", function () { dragging = false; });

  // volume
  const vol = $("#vol");
  vol.addEventListener("input", function () { v.volume = parseFloat(vol.value); v.muted = v.volume === 0; });
  $("#mute").addEventListener("click", function () { v.muted = !v.muted; });
  v.addEventListener("volumechange", function () { $("#mute").style.opacity = v.muted || v.volume === 0 ? 0.4 : 1; });

  // full screen, with the bar hiding itself after a moment
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (box.requestFullscreen) box.requestFullscreen().catch(function () {});
  }
  $("#fs").addEventListener("click", toggleFullscreen);
  v.addEventListener("dblclick", toggleFullscreen);
  let idleTimer = 0;
  function wake() {
    box.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (document.fullscreenElement && !v.paused) box.classList.add("idle");
    }, 2500);
  }
  box.addEventListener("pointermove", wake);
  box.addEventListener("pointerdown", wake);

  // keys while a presentation is open; the desktop app also passes on the ones pressed inside it
  function slidesKey(key) {
    if (key === "F11") toggleFullscreen();
    else if (key === "Escape") {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (slides) slides.close();
    }
  }
  window.__slidesKey = slidesKey;

  window.addEventListener("keydown", function (e) {
    if (e.key === "F11") { e.preventDefault(); if (!e.repeat) toggleFullscreen(); return; }
    if (slides) { slidesKey(e.key); return; } // the other keys belong to the presentation
    if (!cur || e.ctrlKey || e.altKey || e.metaKey) return;
    if (engine && engine.isActive()) return; // the question handles its own keys
    if (e.key === " " || e.key === "k") { e.preventDefault(); togglePlay(); }
    else if (e.key === "ArrowRight") v.currentTime = Math.min(v.duration || 0, v.currentTime + 5);
    else if (e.key === "ArrowLeft") v.currentTime = Math.max(0, v.currentTime - 5);
    else if (e.key === "f" || e.key === "F") toggleFullscreen();
    else if (e.key === "m" || e.key === "M") v.muted = !v.muted;
    wake();
  });

  // ---------------------------------------------------------------- opening files

  function pick() { fileInput.value = ""; fileInput.click(); }
  $("#openBtn").addEventListener("click", pick);
  drop.addEventListener("click", pick);
  fileInput.addEventListener("change", function () { if (fileInput.files[0]) openFile(fileInput.files[0]); });
  window.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("over"); });
  window.addEventListener("dragleave", function () { drop.classList.remove("over"); });
  window.addEventListener("drop", function (e) {
    e.preventDefault();
    drop.classList.remove("over");
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) openFile(f);
  });

  window.__player = { openFile: openFile, openPath: openPath, video: v };
  if (APP) {
    APP.onOpenPath(openPath);
    if (APP.startPath) openPath(APP.startPath);
  }
})();
