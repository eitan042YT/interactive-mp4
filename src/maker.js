/* Interactive MP4 Maker: builds .mp4int files (a video plus questions, cards, design and sounds). */
(function () {
  "use strict";
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const el = MP4INT.el;
  const v = MP4INT.createTimeline($("#v")), ov = $("#ov"), app = $("#app");

  const SAFE_FONTS = ["Segoe UI", "Arial", "Tahoma", "David", "Miriam", "Narkisim", "Gisha", "Times New Roman", "Georgia",
    "Verdana", "Trebuchet MS", "Courier New", "Impact", "Comic Sans MS"];
  const FRAME = 1 / 30;
  const SAMPLE = { id: "sample", type: "question", time: 0, text: "כך תיראה שאלה בסרטון", answers: [{ text: "תשובה ראשונה" }, { text: "תשובה שנייה" }, { text: "תשובה שלישית" }] };

  const APP = window.mp4intApp || null; // set when running as the desktop app
  let savedPath = null;      // desktop app: the .mp4int this project was opened from or saved to
  let P = fresh();           // the project: title, theme, feedback, interactions, fonts
  const A = new Map();       // asset id -> { blob, name, type, url }
  const S = new Map();       // the videos the clips are cut from (see "the video editor")
  let fileHandle = null, selClip = null, srcSeq = 1, clipSeq = 1;
  let selId = null, dirty = false, engine = null, assetSeq = 1, idSeq = 1, localFonts = null, activeTab = "edit";

  const ctx = { get manifest() { return P; }, asset: asset };

  function fresh() {
    return {
      title: "",
      theme: Object.assign({}, MP4INT.DEFAULT_THEME),
      feedback: JSON.parse(JSON.stringify(MP4INT.DEFAULT_FEEDBACK)),
      clips: [],
      interactions: [],
      fonts: [],
      presentations: [],
    };
  }

  // ---------------------------------------------------------------- small helpers

  const r2 = function (x) { return Math.round((Number(x) || 0) * 100) / 100; };
  const byTime = function (a, b) { return a.time - b.time; };
  const sel = function () { return P.interactions.find(function (it) { return it.id === selId; }) || null; };

  function toast(text) {
    const t = $("#toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.hidden = true; }, 3500);
  }

  function mimeFor(name, fallback) {
    const ext = (/\.([a-z0-9]+)$/i.exec(name || "") || [])[1];
    const map = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska",
      ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2",
      png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
      mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4" };
    return (ext && map[ext.toLowerCase()]) || fallback || "application/octet-stream";
  }

  function asset(id) {
    const a = A.get(id);
    if (!a) return null;
    if (!a.url) a.url = URL.createObjectURL(a.blob);
    return { url: a.url, type: a.type, name: a.name };
  }

  function addAsset(blob, name) {
    const id = "a" + assetSeq++;
    A.set(id, { blob: blob, name: name || id, type: blob.type || mimeFor(name) });
    return id;
  }

  function clearAssets() {
    A.forEach(function (a) { if (a.url) URL.revokeObjectURL(a.url); });
    A.clear();
    assetSeq = 1;
  }

  function pickFile(accept) {
    return new Promise(function (resolve) {
      document.querySelectorAll("input.picker").forEach(function (old) { old.remove(); });
      const i = el("input", "picker");
      i.type = "file";
      i.accept = accept;
      i.hidden = true;
      i.addEventListener("change", function () { resolve(i.files[0] || null); i.remove(); });
      document.body.append(i);
      i.click();
    });
  }

  function changed() {
    dirty = true;
    record(true);
    renderList();
    renderTimeline();
    renderPreview();
  }

  // ---------------------------------------------------------------- form controls

  function row(label) {
    const r = el("div", "row");
    const c = el("div", "ctl");
    for (let i = 1; i < arguments.length; i++) if (arguments[i]) c.append(arguments[i]);
    r.append(el("span", "lbl", label), c);
    return r;
  }
  function textInput(value, on, placeholder) {
    const i = el("input");
    i.type = "text";
    i.dir = "auto";
    i.value = value || "";
    if (placeholder) i.placeholder = placeholder;
    i.addEventListener("input", function () { on(i.value); });
    return i;
  }
  function areaInput(value, on, placeholder) {
    const i = el("textarea");
    i.dir = "auto";
    i.rows = 2;
    i.value = value || "";
    if (placeholder) i.placeholder = placeholder;
    i.addEventListener("input", function () { on(i.value); });
    return i;
  }
  function numInput(value, on, min, max, step) {
    const i = el("input");
    i.type = "number";
    i.min = min;
    i.max = max;
    i.step = step || 0.01;
    i.value = value;
    i.addEventListener("input", function () { const n = parseFloat(i.value); if (isFinite(n)) on(n); });
    return i;
  }
  function rangeInput(value, min, max, step, on, show) {
    const wrap = document.createDocumentFragment();
    const i = el("input");
    i.type = "range";
    i.min = min;
    i.max = max;
    i.step = step;
    i.value = value;
    const out = el("span", "val", show(value));
    i.addEventListener("input", function () { const n = parseFloat(i.value); out.textContent = show(n); on(n); });
    wrap.append(i, out);
    return wrap;
  }
  function colorInput(value, on) {
    const i = el("input");
    i.type = "color";
    i.value = /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
    i.addEventListener("input", function () { on(i.value); });
    return i;
  }
  function checkInput(value, on) {
    const i = el("input");
    i.type = "checkbox";
    i.checked = !!value;
    i.addEventListener("change", function () { on(i.checked); });
    return i;
  }
  function selectInput(options, value, on) {
    const s = el("select");
    options.forEach(function (o) {
      const op = el("option", null, o[1]);
      op.value = o[0];
      s.append(op);
    });
    s.value = value;
    s.addEventListener("change", function () { on(s.value); });
    return s;
  }
  function button(label, on, cls) {
    const b = el("button", "btn" + (cls ? " " + cls : ""), label);
    b.type = "button";
    b.addEventListener("click", on);
    return b;
  }
  const pct = function (x) { return Math.round(x * 100) + "%"; };

  // ---------------------------------------------------------------- fonts

  async function embedFont(family, blob, name) {
    if (P.fonts.some(function (f) { return f.family === family; })) return;
    const id = addAsset(blob.type ? blob : new Blob([blob], { type: mimeFor(name, "font/ttf") }), name);
    P.fonts.push({ family: family, asset: id });
    try {
      const face = new FontFace(family, await blob.arrayBuffer());
      await face.load();
      document.fonts.add(face);
    } catch (e) {
      toast("הפונט נשמר, אבל הדפדפן לא הצליח לטעון אותו");
    }
  }

  // A font picked from the computer is copied into the file, so the video looks the same on every computer.
  async function ensureFont(family) {
    if (P.fonts.some(function (f) { return f.family === family; })) return;
    if (!localFonts || !localFonts.has(family)) return;
    try {
      const blob = await localFonts.get(family).blob();
      await embedFont(family, blob, family + ".ttf");
    } catch (e) {
      console.warn(e);
    }
  }

  async function uploadFont() {
    const f = await pickFile(".ttf,.otf,.woff,.woff2");
    if (!f) return;
    const family = f.name.replace(/\.[^.]+$/, "");
    await embedFont(family, f, f.name);
    P.theme.font = family;
    changed();
    renderTheme();
    renderEditor();
  }

  async function loadLocalFonts() {
    if (!window.queryLocalFonts) return toast("הדפדפן הזה לא נותן גישה לפונטים שבמחשב. אפשר להעלות קובץ פונט במקום.");
    try {
      const list = await window.queryLocalFonts();
      localFonts = new Map();
      list.forEach(function (f) {
        if (!localFonts.has(f.family) || /^regular$/i.test(f.style)) localFonts.set(f.family, f);
      });
      toast("נטענו " + localFonts.size + " פונטים מהמחשב");
      renderTheme();
      renderEditor();
    } catch (e) {
      toast("לא ניתנה הרשאה לקרוא את הפונטים שבמחשב");
    }
  }

  function fontSelect(value, on) {
    const s = el("select");
    const seen = new Set();
    const group = function (label, names) {
      names = names.filter(function (n) { return !seen.has(n); });
      if (!names.length) return;
      const g = el("optgroup");
      g.label = label;
      names.forEach(function (n) {
        seen.add(n);
        const o = el("option", null, n);
        o.value = n;
        g.append(o);
      });
      s.append(g);
    };
    group("פונטים שבתוך הקובץ", P.fonts.map(function (f) { return f.family; }));
    group("פונטים נפוצים", SAFE_FONTS);
    if (localFonts) group("פונטים במחשב", Array.from(localFonts.keys()).sort());
    if (value && !seen.has(value)) group("נוכחי", [value]);
    s.value = value;
    s.addEventListener("change", async function () {
      await ensureFont(s.value);
      on(s.value);
    });
    return s;
  }

  // ---------------------------------------------------------------- design controls (theme, or one interaction)

  function styleControls(box, get, set) {
    const s = get();
    box.append(
      row("פונט", fontSelect(s.font, function (x) { set("font", x); })),
      row("גודל טקסט", rangeInput(s.textSize, 0.6, 2, 0.05, function (x) { set("textSize", x); }, pct)),
      row("צבע טקסט", colorInput(s.textColor, function (x) { set("textColor", x); }),
        (function () { const l = el("label"); l.append(checkInput(s.shadow, function (x) { set("shadow", x); }), " צל לטקסט"); return l; })()),
      row("יישור", selectInput([["center", "מרכז"], ["start", "לצד ההתחלה"], ["end", "לצד הסוף"]], s.align, function (x) { set("align", x); })),
      row("כיוון כתיבה", selectInput([["rtl", "מימין לשמאל (עברית)"], ["ltr", "משמאל לימין"]], s.dir, function (x) { set("dir", x); })),
      row("צבע הכרטיס", colorInput(s.cardColor, function (x) { set("cardColor", x); })),
      row("אטימות הכרטיס", rangeInput(s.cardOpacity, 0, 1, 0.02, function (x) { set("cardOpacity", x); }, pct)),
      row("פינות מעוגלות", rangeInput(s.radius, 0, 48, 1, function (x) { set("radius", x); }, String)),
      row("צבע כפתורים", colorInput(s.buttonColor, function (x) { set("buttonColor", x); })),
      row("טקסט בכפתורים", colorInput(s.buttonTextColor, function (x) { set("buttonTextColor", x); })),
      row("צבע מסגרת", colorInput(s.accentColor, function (x) { set("accentColor", x); })),
      row("החשכת הרקע", rangeInput(s.dim, 0, 1, 0.02, function (x) { set("dim", x); }, pct)),
      row("טשטוש הרקע", rangeInput(s.blur, 0, 20, 1, function (x) { set("blur", x); }, String))
    );
  }

  function renderTheme() {
    const t = $("#tab-theme");
    t.replaceChildren();
    t.append(el("h3", null, "עיצוב כללי לכל העצירות"));
    styleControls(t, function () { return MP4INT.styleFor(P); }, function (k, val) { P.theme[k] = val; changed(); });
    t.append(el("h3", null, "פונטים"));
    const tools = el("div", "row");
    tools.append(button("העלאת קובץ פונט", uploadFont), button("הפונטים שבמחשב", loadLocalFonts));
    t.append(tools);
    t.append(el("p", "hint", "פונט שמעלים או שבוחרים מרשימת \"פונטים במחשב\" נשמר בתוך קובץ ה-mp4int, ולכן הוא ייראה אותו דבר בכל מחשב. פונטים מרשימת \"פונטים נפוצים\" לא נשמרים בקובץ."));
    t.append(button("איפוס לעיצוב ברירת המחדל", function () {
      P.theme = Object.assign({}, MP4INT.DEFAULT_THEME);
      changed();
      renderTheme();
    }, "small"));
  }

  // ---------------------------------------------------------------- feedback tab

  function renderFeedback() {
    const t = $("#tab-fb");
    t.replaceChildren();
    [["correct", "כשעונים נכון"], ["wrong", "כשטועים"]].forEach(function (pair) {
      const kind = pair[0];
      const fb = P.feedback[kind];
      const custom = fb.sound && fb.sound !== "default" && fb.sound !== "none";
      t.append(el("h3", null, pair[1]));
      t.append(row("טקסט", textInput(fb.text, function (x) { fb.text = x; dirty = true; })));
      const soundInfo = el("span", "fileinfo", custom && A.get(fb.sound) ? A.get(fb.sound).name : "");
      t.append(row("צליל", selectInput([["default", "צליל ברירת המחדל"], ["none", "בלי צליל"], ["custom", "צליל משלי…"]],
        custom ? "custom" : fb.sound || "default", async function (mode) {
          if (mode === "custom") {
            const f = await pickFile("audio/*");
            if (f) fb.sound = addAsset(f, f.name);
          } else {
            fb.sound = mode;
          }
          dirty = true;
          renderFeedback();
        }), soundInfo));
      const mediaInfo = el("span", "fileinfo", fb.media && A.get(fb.media) ? A.get(fb.media).name : "סימן ברירת המחדל");
      t.append(row("תמונה או סרטון", button("בחירה", async function () {
        const f = await pickFile("image/*,video/*");
        if (!f) return;
        fb.media = addAsset(f, f.name);
        dirty = true;
        renderFeedback();
      }, "small"), fb.media ? button("הסרה", function () { fb.media = null; dirty = true; renderFeedback(); }, "small") : null, mediaInfo));
      t.append(row("משך (שניות)", numInput(fb.seconds, function (x) { fb.seconds = Math.min(10, Math.max(0.3, x)); dirty = true; }, 0.3, 10, 0.1)));
      t.append(row("", button("▶ תצוגה והשמעה", function () {
        if (engine) return;
        MP4INT.showFeedback(ov, kind, ctx).then(renderPreview);
      }, "small")));
    });
    t.append(el("p", "hint", "סרטון משוב מתנגן עד הסוף ואז ממשיכים. לתמונה ולסימן ברירת המחדל קובעים את המשך בשניות."));
  }

  // ---------------------------------------------------------------- presentations shown when the video ends

  let slides = null;
  function openSlides(list, done) {
    if (slides) slides.close();
    v.pause();
    slides = MP4INT.showPresentations($("#stage"), { list: list, asset: asset, last: !done, onClose: function () { slides = null; if (done) done(); } });
  }

  // a new presentation in the middle of the video, at the playhead; what it shows is chosen in the tab
  function addSlidesHere() {
    if (!hasVideo()) return toast("קודם פותחים סרטון");
    if (engine) return;
    v.pause();
    P.presentations.push({ url: "", title: "", time: r2(v.currentTime) });
    changed();
    renderSlides();
    showTab("pres");
    const cards = document.querySelectorAll("#tab-pres .anscard");
    const card = cards[cards.length - 1];
    card.scrollIntoView({ block: "nearest" });
    card.querySelector("input[type=text]").focus();
  }

  async function pickSlidesFile() {
    const f = await pickFile(".pptx,.ppsx");
    if (!f) return null;
    if (!/\.(pptx|ppsx)$/i.test(f.name)) return void toast("אפשר להעלות קובץ pptx או ppsx");
    // copied now, so the project does not depend on the original file any more
    const id = addAsset(new Blob([await f.arrayBuffer()], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }), f.name);
    return { id: id, title: f.name.replace(/\.[^.]+$/, "") };
  }
  window.__slidesKey = function (key) { if (key === "Escape" && slides) slides.close(); };

  function renderSlides() {
    const t = $("#tab-pres");
    t.replaceChildren();
    t.append(el("h3", null, "מצגות"));
    t.append(el("p", "hint", "הדביקו קישור שיתוף למצגת (Gamma, Google Slides, Canva, Prezi, PowerPoint ועוד). המצגת עצמה נפתחת בתוך הנגן, באמצע הסרטון או אחריו, עם הפונטים, האפקטים והמעברים שלה."));
    P.presentations.forEach(function (p, i) {
      const card = el("div", "anscard");
      const status = el("p", "hint");
      const check = function () {
        if (p.file) return void (status.textContent = "✓ PowerPoint  ·  " + (A.get(p.file) || {}).name);
        const link = MP4INT.presentationLink(p.url);
        status.textContent = !p.url.trim() ? "" : !link ? "זה לא קישור תקין" : p.web ? "✓ " + new URL(link.url).hostname.replace(/^www\./, "") : "✓ " + link.service;
      };
      const url = textInput(p.url, function (x) { p.url = x; dirty = true; check(); }, "https://");
      url.dir = "ltr";
      if (p.web) card.append(el("p", "hint", "דף אינטרנט"), row("קישור", url));
      else if (!p.file) card.append(row("קישור", url, button("או קובץ PowerPoint", async function () {
        const f = await pickSlidesFile();
        if (!f) return;
        p.file = f.id;
        p.url = "";
        p.title = p.title || f.title;
        changed();
        renderSlides();
      }, "small")));
      const middle = typeof p.time === "number";
      card.append(row("מתי להציג", selectInput([["end", "אחרי הסרטון"], ["middle", "באמצע הסרטון"]], middle ? "middle" : "end", function (x) {
        if (x === "middle") p.time = r2(v.currentTime); else delete p.time;
        changed();
        renderSlides();
      })));
      if (middle) card.append(timeRow("זמן ההצגה", p.time, function (t) { p.time = t; changed(); }));
      card.append(row("שם (לא חובה)", textInput(p.title, function (x) { p.title = x; dirty = true; })), status);
      const tools = el("div", "row");
      tools.append(button(p.web ? "▶ תצוגת הדף" : "▶ תצוגת המצגת", function () {
        if (!p.file && !MP4INT.presentationLink(p.url)) return toast("זה לא קישור תקין");
        openSlides([p]);
      }, "small"));
      if (i > 0) tools.append(button("למעלה", function () {
        P.presentations.splice(i - 1, 0, P.presentations.splice(i, 1)[0]);
        changed();
        renderSlides();
      }, "small"));
      tools.append(button("מחיקה", function () { P.presentations.splice(i, 1); changed(); renderSlides(); }, "small"));
      card.append(tools);
      t.append(card);
      check();
    });
    t.append(button("+ הוספת קישור", function () {
      if (!hasVideo()) return toast("קודם פותחים סרטון");
      P.presentations.push({ url: "", title: "" });
      changed();
      renderSlides();
      const inputs = t.querySelectorAll(".anscard:last-of-type input");
      if (inputs[0]) inputs[0].focus();
    }, "primary"));
    t.append(" ", button("+ הוספת דף אינטרנט", function () {
      if (!hasVideo()) return toast("קודם פותחים סרטון");
      P.presentations.push({ url: "", title: "", web: true });
      changed();
      renderSlides();
      const inputs = t.querySelectorAll(".anscard:last-of-type input");
      if (inputs[0]) inputs[0].focus();
    }));
    t.append(" ", button("+ העלאת קובץ PowerPoint", async function () {
      if (!hasVideo()) return toast("קודם פותחים סרטון");
      const f = await pickSlidesFile();
      if (!f) return;
      P.presentations.push({ url: "", file: f.id, title: f.title });
      changed();
      renderSlides();
    }));
    t.append(el("p", "hint", "קובץ PowerPoint נשמר בתוך קובץ ה-mp4int ומוצג במצב מצגת ב-PowerPoint שבמחשב, עם כל האפקטים והמעברים, גם בלי אינטרנט."));
    t.append(el("p", "hint", "דף אינטרנט הוא כל קישור שנפתח בדפדפן, למשל חידון Kahoot. הוא נפתח בתוך הנגן, באמצע הסרטון או אחריו, והסרטון ממשיך כשסוגרים אותו."));
    t.append(el("p", "hint", "דף אינטרנט שומר את הכניסה לחשבון במחשב הזה, כדי שלא תצטרכו להתחבר בכל פעם. הכפתור \"התנתקות ומחיקת החשבון\" שבסרגל מוחק אותה."));
    t.append(el("p", "hint", "מצגת מקישור נטענת מהאתר שלה, ולכן צריך אינטרנט בזמן ההצגה. ודאו שהשיתוף שלה פתוח לכל מי שיש לו את הקישור."));
  }

  v.addEventListener("ended", function () {
    const list = MP4INT.presentationsOf(P);
    if (engine && list.length) openSlides(list);
  });

  // ---------------------------------------------------------------- the video editor: sources and clips

  // S: source id -> { blob, name, type, url, duration, width, height }. P.clips: [{ id, src, in, out }].
  // Cutting only changes the list of clips. The videos themselves are never touched or re-encoded.
  const MIN_CLIP = 0.1;
  const hasVideo = function () { return P.clips.length > 0; };
  const clipLen = function (c) { return c.out == null ? 0 : c.out - c.in; };
  const clipById = function (id) { return P.clips.find(function (c) { return c.id === id; }) || null; };
  const copyClips = function () { return P.clips.map(function (c) { return Object.assign({}, c); }); };
  function clipStarts(list) {
    let t = 0;
    return list.map(function (c) { const s = t; t += clipLen(c); return s; });
  }
  function clipAt(t) {
    const starts = clipStarts(P.clips);
    let i = 0;
    while (i + 1 < P.clips.length && t >= starts[i + 1] - 0.0005) i++;
    return i;
  }

  function sourceURL(id) {
    const s = S.get(id);
    if (!s.url) {
      const b = s.blob;
      if (b.path) s.url = b.start === 0 ? APP.fileURL(b.path) : APP.rangeURL(b.path, b.start, b.size, s.type);
      else s.url = URL.createObjectURL(b.type ? b : b.slice(0, b.size, s.type));
    }
    return s.url;
  }

  function clearSources() {
    v.unload();
    thumbs.clear();
    S.forEach(function (s) { if (s.url && s.url.indexOf("blob:") === 0) URL.revokeObjectURL(s.url); });
    S.clear();
    srcSeq = 1;
  }

  // length and size of a video; null if this computer cannot play it
  function probe(url) {
    return new Promise(function (resolve) {
      const p = document.createElement("video");
      p.preload = "metadata";
      p.muted = true;
      let over = false;
      const end = function (ok) {
        if (over) return;
        over = true;
        const r = ok ? { duration: p.duration, width: p.videoWidth, height: p.videoHeight } : null;
        p.removeAttribute("src");
        p.load();
        resolve(r);
      };
      p.addEventListener("loadedmetadata", function () {
        if (isFinite(p.duration)) return end(true);
        // a recording without a length in its header: looking for its end reveals it
        p.addEventListener("durationchange", function () { if (isFinite(p.duration)) end(true); });
        p.currentTime = 1e10;
      });
      p.addEventListener("error", function () { end(false); });
      setTimeout(function () { end(false); }, 20000);
      p.src = url;
    });
  }

  async function addSource(blob, name, type, id) {
    if (!id) id = "s" + srcSeq++;
    const s = { blob: blob, name: name, type: type || mimeFor(name, "video/mp4"), url: null, duration: 0, width: 0, height: 0 };
    S.set(id, s);
    Object.assign(s, await probe(sourceURL(id)) || {});
    return id;
  }

  // small pictures from the videos, for the clips on the timeline
  const thumbs = (function () {
    const cache = new Map();
    const p = document.createElement("video");
    p.muted = true;
    p.preload = "auto";
    let queue = [], job = null, src = null;
    function next() {
      if (job || !queue.length) return;
      job = queue.shift();
      if (!S.has(job.src)) { job = null; return next(); }
      if (src !== job.src) {
        src = job.src;
        p.src = sourceURL(src);
        p.load();
      } else if (p.readyState >= 1) p.currentTime = job.time;
    }
    p.addEventListener("loadedmetadata", function () { if (job) p.currentTime = job.time; });
    p.addEventListener("seeked", function () {
      if (!job || p.seeking) return;
      const c = document.createElement("canvas");
      c.height = 45;
      c.width = Math.max(8, Math.round(45 * (p.videoWidth / p.videoHeight || 16 / 9)));
      c.getContext("2d").drawImage(p, 0, 0, c.width, c.height);
      cache.set(job.key, c);
      const done = job;
      job = null;
      done.cb(c);
      next();
    });
    p.addEventListener("error", function () { if (src !== null) { queue = []; job = null; } });
    return {
      reset: function () { queue = []; },
      get: function (id, time, cb) {
        const key = id + "@" + time.toFixed(1);
        if (cache.has(key)) return cb(cache.get(key));
        queue.push({ key: key, src: id, time: time, cb: cb });
        next();
      },
      clear: function () {
        queue = [];
        job = null;
        src = null;
        cache.clear();
        p.removeAttribute("src");
        p.load();
      },
    };
  })();

  // ---- undo

  const snapshot = function () { return JSON.stringify({ clips: P.clips, interactions: P.interactions, presentations: P.presentations }); };
  let undoList = [], redoList = [], last = null, lastTime = 0;
  function resetUndo() {
    undoList = [];
    redoList = [];
    last = snapshot();
    lastTime = 0;
    renderCutBar();
  }
  // call after a change; typing in one go becomes one step
  function record(together) {
    const now = snapshot();
    if (last === null || now === last) return;
    if (!together || Date.now() - lastTime > 900) undoList.push(last);
    if (undoList.length > 200) undoList.shift();
    redoList = [];
    last = now;
    lastTime = together ? Date.now() : 0;
    renderCutBar();
  }
  function travel(back) {
    if (engine || !hasVideo()) return;
    record(); // changes that were not written down yet
    const from = back ? undoList : redoList;
    if (!from.length) return;
    const clipsBefore = JSON.stringify(P.clips);
    const t = v.currentTime;
    (back ? redoList : undoList).push(last);
    last = from.pop();
    Object.assign(P, JSON.parse(last));
    lastTime = 0;
    dirty = true;
    if (!sel()) selId = null;
    if (!clipById(selClip)) selClip = null;
    if (JSON.stringify(P.clips) !== clipsBefore) v.update(P.clips, t);
    renderAll();
  }

  function renderAll() {
    showInfo();
    updateTime();
    renderList();
    renderTimeline();
    renderClips();
    renderEditor();
    renderSlides();
    renderCutBar();
    renderPreview();
  }

  // ---- changing the clips

  // Everything that has a time (questions, cards, presentations, "jump to" answers) stays on the
  // picture it was placed on: it moves together with its clip, and goes away with it.
  // change(list) gets a copy of the clips and returns the new list. A clip made out of another
  // one carries of: <the id it came from>. time(): where the playhead goes.
  function editClips(change, time) {
    if (engine || !hasVideo()) return false;
    record();
    const before = P.clips;
    const starts = clipStarts(before);
    const total = starts[starts.length - 1] + clipLen(before[before.length - 1]);
    const place = function (t) {
      let i = 0;
      while (i + 1 < before.length && t >= starts[i + 1] - 0.011) i++;
      const c = before[i];
      return { i: i, s: Math.max(c.in, Math.min(c.out, c.in + t - starts[i])), end: t >= total - 0.011 };
    };
    const after = change(copyClips());
    if (!after || !after.length) return false;
    const newStarts = clipStarts(after);
    const family = function (id) {
      return after.map(function (c, i) { return i; }).filter(function (i) { return after[i].id === id || after[i].of === id; });
    };
    // the new time, or null if that picture is no longer in the video
    const find = function (p) {
      for (const k of family(before[p.i].id)) {
        const c = after[k];
        if (p.s >= c.in - 0.011 && (p.s < c.out - 0.0005 || (p.end && p.s <= c.out + 0.0005))) return r2(newStarts[k] + Math.max(0, p.s - c.in));
      }
      return null;
    };
    // the closest place that is still there
    const near = function (p) {
      for (let i = p.i; i < before.length; i++) {
        const mine = family(before[i].id);
        for (const k of mine) {
          const c = after[k];
          if (i > p.i || p.s <= c.in) return r2(newStarts[k]);
          if (p.s >= c.out && k === mine[mine.length - 1]) return r2(newStarts[k] + clipLen(c));
        }
      }
      return r2(newStarts[after.length - 1] + clipLen(after[after.length - 1]));
    };
    let lost = 0;
    const move = function (it) {
      const t = find(place(it.time));
      if (t === null) { lost++; return false; }
      it.time = t;
      return true;
    };
    P.interactions = P.interactions.filter(move);
    P.presentations = P.presentations.filter(function (p) { return typeof p.time !== "number" || move(p); });
    P.interactions.forEach(function (it) {
      (it.answers || []).forEach(function (a) {
        if (typeof a.gotoTime !== "number") return;
        const p = place(a.gotoTime);
        const t = find(p);
        a.gotoTime = t === null ? near(p) : t;
      });
    });
    after.forEach(function (c) { delete c.of; });
    P.clips = after;
    if (!sel()) selId = null;
    if (!clipById(selClip)) selClip = null;
    dirty = true;
    record();
    v.update(P.clips, time());
    renderAll();
    if (lost) toast("העצירות והמצגות שהיו בחלק שנמחק נמחקו איתו. אפשר להחזיר עם ביטול (Ctrl+Z)");
    return true;
  }

  const startOf = function (id) {
    const i = P.clips.findIndex(function (c) { return c.id === id; });
    return i < 0 ? 0 : clipStarts(P.clips)[i];
  };
  // the selected clip, or the one under the playhead
  const currentClip = function () { return clipById(selClip) || P.clips[clipAt(v.currentTime)] || null; };

  // the clip under the playhead and the place in its video; null (with a message) at its very edge
  function cutPoint() {
    if (!hasVideo()) return void toast("קודם פותחים סרטון");
    const t = v.currentTime;
    const i = clipAt(t);
    const c = P.clips[i];
    const start = clipStarts(P.clips)[i];
    const at = c.in + t - start;
    if (at - c.in < MIN_CLIP || c.out - at < MIN_CLIP) return void toast("אי אפשר לחתוך ממש בקצה של קטע");
    return { i: i, t: t, at: at, start: start, id: c.id };
  }

  function splitHere() {
    const p = cutPoint();
    if (!p) return;
    const id = "c" + clipSeq++;
    selClip = id; // the part after the cut
    editClips(function (list) {
      list.splice(p.i + 1, 0, { id: id, of: p.id, src: list[p.i].src, in: p.at, out: list[p.i].out });
      list[p.i].out = p.at;
      return list;
    }, function () { return p.t; });
  }

  // removes the part of the clip before (side "in") or after (side "out") the playhead
  function trimHere(side) {
    const p = cutPoint();
    if (!p) return;
    selClip = p.id;
    editClips(function (list) { list[p.i][side] = p.at; return list; }, function () { return side === "in" ? p.start : Math.max(0, p.t - FRAME); });
  }

  function deleteClip() {
    const c = currentClip();
    if (!c) return toast("קודם פותחים סרטון");
    if (P.clips.length < 2) return toast("זה הקטע היחיד. כדי למחוק חלק ממנו קודם חותכים");
    const t = startOf(c.id);
    editClips(function (list) { return list.filter(function (x) { return x.id !== c.id; }); }, function () { return t; });
  }

  function moveClip(id, to) {
    const from = P.clips.findIndex(function (c) { return c.id === id; });
    if (from < 0 || to < 0 || to >= P.clips.length || to === from) return;
    editClips(function (list) { list.splice(to, 0, list.splice(from, 1)[0]); return list; }, function () { return startOf(id); });
  }
  function nudgeClip(by) {
    const c = currentClip();
    if (!c) return;
    selClip = c.id;
    moveClip(c.id, P.clips.indexOf(c) + by);
  }

  // adds videos after the selected clip (or at the end)
  async function addVideos(files) {
    if (engine) return;
    if (!hasVideo()) return files[0] && loadFile(files[0]);
    for (const f of files) {
      let blob = f;
      const path = f.path || (APP && APP.pathFor(f));
      if (path) blob = MP4INT.pathFile(path, await APP.stat(path), APP.read);
      if (await MP4INT.isMp4int(blob)) {
        toast("קובץ mp4int פותחים בכפתור הפתיחה, אי אפשר להוסיף אותו כקטע");
        continue;
      }
      const id = await addSource(blob, f.name, f.type || mimeFor(f.name, "video/mp4"));
      const s = S.get(id);
      if (!s.duration || !s.width) {
        S.delete(id);
        toast("אי אפשר לנגן את הקובץ הזה במחשב, ולכן הוא לא נוסף");
        continue;
      }
      const clip = { id: "c" + clipSeq++, src: id, in: 0, out: s.duration };
      const i = P.clips.findIndex(function (c) { return c.id === selClip; });
      editClips(function (list) { list.splice(i < 0 ? list.length : i + 1, 0, clip); return list; }, function () { return startOf(clip.id); });
      selClip = clip.id;
      renderClips();
      renderCutBar();
    }
  }

  // ---- the clips on the timeline

  let dragging = false;
  function renderClips() {
    const box = $("#clips");
    box.replaceChildren();
    thumbs.reset();
    const total = P.clips.reduce(function (n, c) { return n + clipLen(c); }, 0);
    if (!total) return;
    const width = box.clientWidth;
    P.clips.forEach(function (c) {
      const s = S.get(c.src);
      const b = el("div", "clip" + (c.id === selClip ? " sel" : ""));
      b.style.width = (clipLen(c) / total) * 100 + "%";
      b.title = s.name + "  " + MP4INT.fmtTime(clipLen(c), true);
      const strip = el("div", "strip");
      const w = Math.round(45 * (s.width / s.height || 16 / 9));
      const n = Math.max(1, Math.min(40, Math.ceil((clipLen(c) / total) * width / w)));
      for (let k = 0; k < n; k++) {
        const cell = el("span");
        cell.style.width = w + "px";
        strip.append(cell);
        thumbs.get(c.src, Math.max(0, Math.min(c.out - 0.05, c.in + (k + 0.5) * (clipLen(c) / n))), function (canvas) {
          const copy = document.createElement("canvas");
          copy.width = canvas.width;
          copy.height = canvas.height;
          copy.getContext("2d").drawImage(canvas, 0, 0);
          cell.replaceChildren(copy);
        });
      }
      const name = el("span", "clipname", s.name);
      name.dir = "auto";
      b.append(strip, name, el("i", "edge l"), el("i", "edge r"));
      b.addEventListener("pointerdown", function (e) { grabClip(e, c, b, total); });
      box.append(b);
    });
  }

  // press: select. Drag the middle: change the order. Drag an edge: make the clip shorter or longer.
  function grabClip(e, c, b, total) {
    if (engine || e.button || dragging) return;
    e.preventDefault();
    e.stopPropagation();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    const box = $("#clips");
    const rect = box.getBoundingClientRect();
    const perSecond = rect.width / total;
    const edge = e.target.classList.contains("edge") ? (e.target.classList.contains("l") ? "in" : "out") : null;
    const x0 = e.clientX;
    const i = P.clips.indexOf(c);
    const start = clipStarts(P.clips)[i];
    const max = Math.max(c.out, (S.get(c.src) || {}).duration || 0);
    let moved = false, value = edge ? c[edge] : 0, to = i, wait = 0;
    const line = el("div", "dropline");
    const edgeTime = function () { return edge === "in" ? start : start + Math.max(0, value - c.in - FRAME); };
    v.pause();
    b.setPointerCapture(e.pointerId);
    dragging = true;

    const onMove = function (ev) {
      const dx = ev.clientX - x0;
      if (!moved && Math.abs(dx) < 5) return;
      moved = true;
      if (edge) {
        value = edge === "in" ? Math.max(0, Math.min(c.out - MIN_CLIP, c.in + dx / perSecond)) : Math.max(c.in + MIN_CLIP, Math.min(max, c.out + dx / perSecond));
        b.style.flex = "none";
        b.style.width = (edge === "in" ? c.out - value : value - c.in) * perSecond + "px";
        if (edge === "in") b.style.marginLeft = Math.max(0, (value - c.in) * perSecond) + "px";
        if (wait) return;
        wait = requestAnimationFrame(function () { // the picture at the new edge
          wait = 0;
          const list = copyClips();
          list[i][edge] = value;
          v.update(list, edgeTime());
        });
        return;
      }
      b.classList.add("drag");
      b.style.transform = "translateX(" + dx + "px)";
      const x = ev.clientX - rect.left;
      const starts = clipStarts(P.clips);
      to = 0;
      P.clips.forEach(function (o, k) { if (k !== i && x > (starts[k] + clipLen(o) / 2) * perSecond) to++; });
      const others = P.clips.filter(function (o) { return o !== c; });
      const left = to === i ? start : to < others.length ? starts[P.clips.indexOf(others[to])] : total;
      line.style.left = left * perSecond + "px";
      box.append(line);
    };
    const onUp = function (ev) {
      b.removeEventListener("pointermove", onMove);
      b.removeEventListener("pointerup", onUp);
      b.removeEventListener("pointercancel", onUp);
      cancelAnimationFrame(wait);
      dragging = false;
      selClip = c.id;
      const ok = moved && ev.type !== "pointercancel";
      if (ok && edge && Math.abs(value - c[edge]) > 0.001) {
        return editClips(function (list) { list[i][edge] = value; return list; }, edgeTime);
      }
      if (ok && !edge && to !== i) return moveClip(c.id, to);
      if (moved && edge) v.update(P.clips, start);
      if (!moved) {
        selId = null;
        v.currentTime = Math.max(0, (x0 - rect.left) / perSecond);
        renderList();
        renderTimeline();
        renderEditor();
      }
      renderClips();
      renderCutBar();
    };
    b.addEventListener("pointermove", onMove);
    b.addEventListener("pointerup", onUp);
    b.addEventListener("pointercancel", onUp);
  }

  function renderCutBar() {
    ["cut", "trimIn", "trimOut", "addClip"].forEach(function (id) { $("#" + id).disabled = !hasVideo(); });
    const i = P.clips.findIndex(function (c) { return c.id === selClip; });
    $("#delClip").disabled = P.clips.length < 2;
    $("#clipL").disabled = P.clips.length < 2 || i === 0;
    $("#clipR").disabled = P.clips.length < 2 || i === P.clips.length - 1;
    $("#undo").disabled = !undoList.length;
    $("#redo").disabled = !redoList.length;
  }

  function showInfo() {
    if (!hasVideo()) return;
    let size = 0;
    new Set(P.clips.map(function (c) { return c.src; })).forEach(function (id) { size += S.get(id).blob.size; });
    $("#vinfo").textContent = v.videoWidth + "×" + v.videoHeight + "  ·  " + MP4INT.fmtTime(v.duration) + "  ·  " + (size / 1048576).toFixed(1) + " MB";
  }

  $("#cut").addEventListener("click", splitHere);
  $("#delClip").addEventListener("click", deleteClip);
  $("#trimIn").addEventListener("click", function () { trimHere("in"); });
  $("#trimOut").addEventListener("click", function () { trimHere("out"); });
  $("#clipL").addEventListener("click", function () { nudgeClip(-1); });
  $("#clipR").addEventListener("click", function () { nudgeClip(1); });
  $("#undo").addEventListener("click", function () { travel(true); });
  $("#redo").addEventListener("click", function () { travel(false); });
  $("#addClip").addEventListener("click", async function () {
    const f = await pickFile("video/*,.mp4,.webm,.mov,.mkv,.m4v");
    if (f) addVideos([f]).catch(function (e) { console.error(e); toast(e.message || "לא הצלחתי לפתוח את הקובץ"); });
  });
  $("#zoom").addEventListener("input", function () {
    const box = $("#tl");
    $("#tlin").style.width = parseFloat($("#zoom").value) * 100 + "%";
    // keep the playhead in view
    if (v.duration) box.scrollLeft = (v.currentTime / v.duration) * $("#tlin").clientWidth - box.clientWidth / 2;
    renderClips();
  });
  let resizeTimer = 0;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(renderClips, 300); });

  // ---------------------------------------------------------------- interactions: list, timeline, editor

  function selectIt(id, seek) {
    selId = id;
    const it = sel();
    if (it && seek !== false && hasVideo()) {
      v.pause();
      v.currentTime = Math.min(it.time, isFinite(v.duration) ? v.duration : it.time);
    }
    if (it) showTab("edit");
    renderList();
    renderTimeline();
    renderEditor();
    renderPreview();
  }

  function addInteraction(type) {
    if (!hasVideo()) return toast("קודם פותחים סרטון");
    if (engine) return;
    const t = r2(v.currentTime);
    const it = type === "card"
      ? { id: "i" + idSeq++, type: "card", time: t, text: T("כותרת"), body: "", image: null, button: T("המשך") }
      : { id: "i" + idSeq++, type: "question", time: t, text: T("השאלה שלך?"), body: "", image: null,
        answers: [{ text: T("תשובה 1"), correct: true, action: "auto" }, { text: T("תשובה 2"), correct: false, action: "auto" }] };
    P.interactions.push(it);
    dirty = true;
    record();
    selectIt(it.id, false);
    v.pause();
  }

  function renderList() {
    const box = $("#list");
    box.replaceChildren();
    P.interactions.slice().sort(byTime).forEach(function (it) {
      const b = el("button", "item" + (it.id === selId ? " sel" : ""));
      b.type = "button";
      const x = el("span", "x", it.text || "(בלי טקסט)");
      x.dir = "auto";
      b.append(el("span", "t", MP4INT.fmtTime(it.time, true)), el("span", "k" + (it.type === "card" ? " card" : ""), it.type === "card" ? "כרטיס" : "שאלה"), x);
      b.addEventListener("click", function () { selectIt(it.id); });
      box.append(b);
    });
  }

  function renderTimeline() {
    const marks = $("#tlmarks");
    marks.replaceChildren();
    const d = isFinite(v.duration) ? v.duration : 0;
    if (!d) return;
    P.interactions.forEach(function (it) {
      const m = el("button", "mark" + (it.type === "card" ? " card" : "") + (it.id === selId ? " sel" : ""), it.type === "card" ? "▣" : "?");
      m.type = "button";
      m.title = MP4INT.fmtTime(it.time, true) + "  " + (it.text || "");
      m.style.left = Math.min(100, (it.time / d) * 100) + "%";
      m.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      m.addEventListener("click", function (e) { e.stopPropagation(); selectIt(it.id); });
      marks.append(m);
    });
    P.presentations.forEach(function (p) {
      if (typeof p.time !== "number") return;
      const m = el("button", "mark pres", "▶");
      m.type = "button";
      m.title = MP4INT.fmtTime(p.time, true) + "  " + T("מצגת") + (p.title ? ": " + p.title : "");
      m.style.left = Math.min(100, (p.time / d) * 100) + "%";
      m.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      m.addEventListener("click", function (e) {
        e.stopPropagation();
        if (engine) return;
        v.pause();
        v.currentTime = p.time;
        showTab("pres");
        const card = document.querySelectorAll("#tab-pres .anscard")[P.presentations.indexOf(p)];
        if (card) card.scrollIntoView({ block: "nearest" });
      });
      marks.append(m);
    });
  }

  function timeRow(label, value, on) {
    const n = numInput(value, function (x) { on(Math.max(0, r2(x))); }, 0, 99999, 0.01);
    return row(label, n, button("הזמן שבנגן", function () {
      const t = r2(v.currentTime);
      n.value = t;
      on(t);
    }, "small"));
  }

  function renderEditor() {
    const box = $("#editor");
    box.replaceChildren();
    if (!hasVideo()) return void box.append(el("p", "hint", "פתחו סרטון כדי להתחיל."));
    const it = sel();
    if (!it) {
      box.append(el("p", "hint", "עצרו את הסרטון במקום שבו רוצים שאלה, ולחצו על \"+ שאלה כאן\". אפשר להוסיף גם כרטיס עם תמונה וטקסט. לחיצה על עצירה ברשימה או על העיגול בציר הזמן פותחת אותה לעריכה."));
      return;
    }
    const isCard = it.type === "card";

    const head = el("div", "edhead");
    head.append(el("b", null, isCard ? "כרטיס" : "שאלה"),
      button("שכפול", function () {
        const copy = JSON.parse(JSON.stringify(it));
        copy.id = "i" + idSeq++;
        copy.time = r2(v.currentTime);
        P.interactions.push(copy);
        dirty = true;
        selectIt(copy.id, false);
      }, "small"),
      button("מחיקה", function () {
        P.interactions = P.interactions.filter(function (x) { return x !== it; });
        selId = null;
        changed();
        renderEditor();
      }, "small danger"));
    box.append(head);

    box.append(timeRow("זמן העצירה", it.time, function (t) { it.time = t; changed(); }));
    box.append(row(isCard ? "כותרת" : "השאלה", areaInput(it.text, function (x) { it.text = x; changed(); })));
    box.append(row("טקסט נוסף", areaInput(it.body, function (x) { it.body = x; changed(); }, "לא חובה")));

    const img = it.image && A.get(it.image);
    box.append(row("תמונה", button(img ? "החלפה" : "בחירת תמונה", async function () {
      const f = await pickFile("image/*");
      if (!f) return;
      it.image = addAsset(f, f.name);
      changed();
      renderEditor();
    }, "small"), img ? button("הסרה", function () { it.image = null; changed(); renderEditor(); }, "small") : null,
    el("span", "fileinfo", img ? img.name : "")));
    if (img) {
      box.append(row("מיקום התמונה", selectInput([["top", "מעל הטקסט"], ["background", "רקע הכרטיס (כותבים עליה)"], ["full", "מסך מלא מאחורי הכרטיס"]],
        MP4INT.styleFor(P, it).imageMode, function (m) { (it.style = it.style || {}).imageMode = m; changed(); })));
    }

    if (isCard) {
      box.append(row("טקסט הכפתור", textInput(it.button, function (x) { it.button = x; changed(); })));
    } else {
      box.append(el("h3", null, "תשובות"));
      it.answers.forEach(function (a, i) {
        const card = el("div", "ans" + (a.correct ? " ok" : ""));
        const l1 = el("div", "line");
        const t = textInput(a.text, function (x) { a.text = x; changed(); }, "תשובה");
        t.style.flex = "1";
        t.style.width = "auto";
        l1.append(el("span", "n", String(i + 1)), t, button("✕", function () {
          it.answers.splice(i, 1);
          changed();
          renderEditor();
        }, "small danger"));
        const l2 = el("div", "line");
        const lab = el("label");
        lab.append(checkInput(a.correct, function (c) { a.correct = c; card.classList.toggle("ok", c); changed(); }), "תשובה נכונה");
        l2.append(lab, selectInput([["auto", "אחרי הבחירה: אוטומטי"], ["continue", "ממשיכים בסרטון"], ["retry", "מנסים שוב"], ["goto", "קופצים לקטע אחר…"]],
          a.action || "auto", function (m) {
            a.action = m;
            if (m === "goto" && !isFinite(a.gotoTime)) a.gotoTime = 0;
            changed();
            renderEditor();
          }));
        card.append(l1, l2);
        if (a.action === "goto") {
          const l3 = timeRow("קפיצה לזמן", a.gotoTime, function (x) { a.gotoTime = x; dirty = true; });
          l3.classList.add("line");
          card.append(l3);
        }
        box.append(card);
      });
      box.append(button("+ תשובה", function () {
        it.answers.push({ text: T("תשובה " + (it.answers.length + 1)), correct: false, action: "auto" });
        changed();
        renderEditor();
      }, "small"));
      box.append(el("p", "hint", "\"אוטומטי\": תשובה נכונה ממשיכה בסרטון, ותשובה שגויה נותנת לנסות שוב. \"קופצים לקטע אחר\" שולח לזמן שתבחרו, למשל חזרה להסבר. כדי לבחור זמן, דלגו בסרטון למקום הרצוי ולחצו \"הזמן שבנגן\"."));
    }

    const det = el("details");
    det.append(el("summary", null, "עיצוב מיוחד לעצירה הזו"));
    styleControls(det, function () { return MP4INT.styleFor(P, it); }, function (k, val) { (it.style = it.style || {})[k] = val; changed(); });
    det.append(button("חזרה לעיצוב הכללי", function () {
      const mode = it.style && it.style.imageMode;
      it.style = mode ? { imageMode: mode } : undefined;
      changed();
      renderEditor();
    }, "small"));
    box.append(det);
  }

  function renderPreview() {
    if (engine) return;
    const it = sel();
    if (it && v.paused && Math.abs(v.currentTime - it.time) < 0.3) return MP4INT.renderInteraction(ov, it, { ctx: ctx, preview: true });
    if (!it && hasVideo() && activeTab === "theme" && v.paused) return MP4INT.renderInteraction(ov, SAMPLE, { ctx: ctx, preview: true });
    MP4INT.clear(ov);
  }

  // ---------------------------------------------------------------- tabs, transport, timeline

  function showTab(name) {
    activeTab = name;
    document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === name); });
    ["edit", "theme", "fb", "pres"].forEach(function (t) { $("#tab-" + t).hidden = t !== name; });
    renderPreview();
  }
  document.querySelectorAll("#tabs button").forEach(function (b) {
    b.addEventListener("click", function () { showTab(b.dataset.tab); });
  });

  function updateTime() {
    const d = isFinite(v.duration) ? v.duration : 0;
    $("#time").textContent = MP4INT.fmtTime(v.currentTime, true) + " / " + MP4INT.fmtTime(d);
    $("#tlfill").style.width = $("#tlhead").style.left = (d ? (v.currentTime / d) * 100 : 0) + "%";
  }
  function togglePlay() {
    if (!hasVideo() || (engine && engine.isActive())) return;
    if (v.paused) v.play().catch(function () {}); else v.pause();
  }
  $("#play").addEventListener("click", togglePlay);
  document.querySelectorAll("#transport [data-step], #transport [data-frame]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!hasVideo() || engine) return;
      v.pause();
      const delta = b.dataset.step ? parseFloat(b.dataset.step) : parseFloat(b.dataset.frame) * FRAME;
      v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
    });
  });
  v.addEventListener("timeupdate", updateTime);
  v.addEventListener("seeked", function () { updateTime(); renderPreview(); });
  v.addEventListener("play", function () { $("#play").innerHTML = "&#10074;&#10074;"; renderPreview(); });
  v.addEventListener("pause", function () { $("#play").innerHTML = "&#9654;"; renderPreview(); });
  v.addEventListener("loadedmetadata", function () {
    updateTime();
    renderTimeline();
    renderClips();
    showInfo();
  });
  v.addEventListener("error", function () { toast("הדפדפן לא מצליח לנגן את הסרטון הזה. הקובץ עדיין יישמר כמו שהוא."); });

  const tl = $("#tlin");
  let scrubbing = false;
  function scrub(e) {
    if (!hasVideo() || !isFinite(v.duration) || engine) return;
    const r = $("#tltrack").getBoundingClientRect();
    v.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * v.duration;
  }
  tl.addEventListener("pointerdown", function (e) { scrubbing = true; tl.setPointerCapture(e.pointerId); v.pause(); scrub(e); });
  tl.addEventListener("pointermove", function (e) { if (scrubbing) scrub(e); });
  tl.addEventListener("pointerup", function () { scrubbing = false; });
  tl.addEventListener("pointercancel", function () { scrubbing = false; });

  window.addEventListener("keydown", function (e) {
    const tag = e.target && e.target.tagName;
    if (/^(TEXTAREA|SELECT)$/.test(tag) || (tag === "INPUT" && !/^(range|checkbox|color)$/.test(e.target.type))) return;
    if (slides || dragging || !$("#progress").hidden) return;
    if (e.ctrlKey || e.metaKey) { // by the place of the key, so it works with a Hebrew keyboard too
      if (e.altKey) return;
      if (e.code === "KeyZ") { e.preventDefault(); travel(!e.shiftKey); }
      else if (e.code === "KeyY") { e.preventDefault(); travel(false); }
      return;
    }
    if (e.key === " ") {
      if (/^(BUTTON|INPUT|SUMMARY)$/.test(tag)) return;
      e.preventDefault();
      togglePlay();
    } else if (engine || e.repeat || !hasVideo()) return;
    else if (e.code === "KeyS") { e.preventDefault(); splitHere(); }
    else if (e.key === "Delete" && clipById(selClip)) { e.preventDefault(); deleteClip(); }
  });

  $("#addQ").addEventListener("click", function () { addInteraction("question"); });
  $("#addC").addEventListener("click", function () { addInteraction("card"); });
  $("#addP").addEventListener("click", addSlidesHere);
  $("#title").addEventListener("input", function () { P.title = $("#title").value; dirty = true; });

  // ---------------------------------------------------------------- test mode (the same engine the Player uses)

  function stopTest() {
    if (slides) slides.close();
    if (!engine) return;
    engine.destroy();
    engine = null;
    v.pause();
    app.classList.remove("testing");
    $("#testBtn").innerHTML = "&#9654; בדיקה";
    $("#testBtn").classList.remove("on");
    renderPreview();
  }
  function toggleTest() {
    if (engine) return stopTest();
    if (!hasVideo()) return toast("קודם פותחים סרטון");
    selId = null;
    renderList();
    renderTimeline();
    renderEditor();
    MP4INT.clear(ov);
    engine = MP4INT.createEngine({ video: v, root: ov, ctx: ctx, from: v.currentTime - 0.001, openSlides: function (p, done) { openSlides([p], done); } });
    app.classList.add("testing");
    $("#testBtn").innerHTML = "&#9632; חזרה לעריכה";
    $("#testBtn").classList.add("on");
    v.play().catch(function () {});
  }
  $("#testBtn").addEventListener("click", toggleTest);

  // ---------------------------------------------------------------- open

  async function loadPath(path) {
    return loadFile(MP4INT.pathFile(path, await APP.stat(path), APP.read));
  }

  async function loadFile(file, handle) {
    if (APP && !file.path) {
      const p = APP.pathFor(file);
      if (p) return loadPath(p);
    }
    stopTest();
    clearSources();
    clearAssets();
    savedPath = null;
    selClip = null;
    clipSeq = 1;
    if (await MP4INT.isMp4int(file)) {
      const o = await MP4INT.open(file);
      const m = o.manifest;
      const clips = MP4INT.clipsOf(m);
      const videos = new Set(clips.map(function (c) { return c.src; }).filter(Boolean));
      for (const id of Object.keys(o.assets)) if (!videos.has(id)) o.assets[id] = await MP4INT.toBlob(o.assets[id]);
      savedPath = file.path || null;
      P = fresh();
      P.title = m.title || "";
      P.theme = Object.assign({}, MP4INT.DEFAULT_THEME, m.theme || {});
      P.feedback.correct = MP4INT.feedbackFor(m, "correct");
      P.feedback.wrong = MP4INT.feedbackFor(m, "wrong");
      P.interactions = m.interactions || [];
      P.fonts = m.fonts || [];
      P.presentations = m.presentations || [];
      Object.keys(o.assets).forEach(function (id) {
        if (videos.has(id)) return;
        const info = (m.assets || {})[id] || {};
        A.set(id, { blob: o.assets[id], name: info.name || id, type: info.type || o.assets[id].type });
        const n = parseInt(id.slice(1), 10);
        if (isFinite(n)) assetSeq = Math.max(assetSeq, n + 1);
      });
      idSeq = 1;
      P.interactions.forEach(function (it) {
        const n = parseInt(String(it.id).slice(1), 10);
        if (isFinite(n)) idSeq = Math.max(idSeq, n + 1);
      });
      videos.forEach(function (id) {
        const n = parseInt(id.slice(1), 10);
        if (isFinite(n)) srcSeq = Math.max(srcSeq, n + 1);
      });
      const main = await addSource(o.video, (m.video && m.video.name) || file.name.replace(/\.mp4int$/i, ".mp4"), (m.video && m.video.type) || "video/mp4");
      for (const id of videos) {
        const info = (m.assets || {})[id] || {};
        await addSource(o.assets[id], info.name || id, info.type, id);
      }
      P.clips = clips.map(function (c) {
        return { id: "c" + clipSeq++, src: c.src || main, in: c.in, out: c.out == null ? S.get(main).duration || null : c.out };
      });
      fileHandle = handle || null;
      await MP4INT.loadFonts(m, o.assets);
    } else {
      P = fresh();
      P.title = file.name.replace(/\.[^.]+$/, "");
      const main = await addSource(file, file.name, file.type || mimeFor(file.name, "video/mp4"));
      P.clips = [{ id: "c" + clipSeq++, src: main, in: 0, out: S.get(main).duration || null }];
      fileHandle = null;
      idSeq = 1;
    }
    v.open(P.clips, sourceURL);
    $("#drop").hidden = true;
    $("#title").value = P.title;
    selId = null;
    dirty = false;
    resetUndo();
    renderList();
    renderTimeline();
    renderClips();
    renderEditor();
    renderTheme();
    renderFeedback();
    renderSlides();
    renderPreview();
  }

  function pickVideo() {
    if (dirty && !confirm("יש שינויים שלא נשמרו. לפתוח קובץ אחר בכל זאת?")) return;
    $("#file").value = "";
    $("#file").click();
  }
  $("#openBtn").addEventListener("click", pickVideo);
  $("#drop").addEventListener("click", pickVideo);
  $("#file").addEventListener("change", function () {
    const f = $("#file").files[0];
    if (f) loadFile(f).catch(function (e) { console.error(e); toast(e.message || "לא הצלחתי לפתוח את הקובץ"); });
  });
  window.addEventListener("dragover", function (e) { e.preventDefault(); $("#drop").classList.add("over"); });
  window.addEventListener("dragleave", function () { $("#drop").classList.remove("over"); });
  window.addEventListener("drop", function (e) {
    e.preventDefault();
    $("#drop").classList.remove("over");
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    const f = files[0];
    if (!f) return;
    // a video dropped on an open project is added to it
    if (hasVideo() && !/\.mp4int$/i.test(f.name)) {
      addVideos(files).catch(function (err) { console.error(err); toast(err.message || "לא הצלחתי לפתוח את הקובץ"); });
      return;
    }
    if (hasVideo() && dirty && !confirm("יש שינויים שלא נשמרו. לפתוח קובץ אחר בכל זאת?")) return;
    loadFile(f).catch(function (err) { console.error(err); toast(err.message || "לא הצלחתי לפתוח את הקובץ"); });
  });

  // ---------------------------------------------------------------- save

  // The manifest and the assets that go into the file. Only assets that are really used are written.
  function buildParts() {
    const used = new Set();
    // the first clip's video comes first in the file, so renamed to .mp4 it still plays
    const mainId = P.clips[0].src;
    const main = S.get(mainId);
    const whole = P.clips.length === 1 && P.clips[0].in === 0 && (P.clips[0].out == null || P.clips[0].out >= main.duration - 0.001);
    P.interactions.forEach(function (it) { if (it.image) used.add(it.image); });
    ["correct", "wrong"].forEach(function (k) {
      const fb = P.feedback[k];
      if (fb.media) used.add(fb.media);
      if (fb.sound && fb.sound !== "default" && fb.sound !== "none") used.add(fb.sound);
    });
    P.presentations.forEach(function (p) { if (p.file) used.add(p.file); });
    const families = new Set([MP4INT.styleFor(P).font]);
    P.interactions.forEach(function (it) { if (it.style && it.style.font) families.add(it.style.font); });
    const fonts = P.fonts.filter(function (f) { return families.has(f.family); });
    fonts.forEach(function (f) { used.add(f.asset); });

    const manifest = {
      title: P.title,
      video: { name: main.name, type: main.type, duration: main.duration, width: main.width, height: main.height },
      theme: P.theme,
      feedback: P.feedback,
      interactions: P.interactions.slice().sort(byTime),
      fonts: fonts,
      presentations: P.presentations.filter(function (p) { return p.file || p.url.trim(); }),
      assets: {},
    };
    const blobs = {};
    if (!whole) {
      manifest.clips = P.clips.map(function (c) { return { src: c.src === mainId ? "" : c.src, in: c.in, out: c.out }; });
      P.clips.forEach(function (c) {
        const s = S.get(c.src);
        if (c.src === mainId || blobs[c.src]) return;
        manifest.assets[c.src] = { name: s.name, type: s.type };
        blobs[c.src] = s.blob;
      });
    }
    used.forEach(function (id) {
      const a = A.get(id);
      if (!a) return;
      manifest.assets[id] = { name: a.name, type: a.type };
      blobs[id] = a.blob;
    });
    return { video: main.blob, manifest: manifest, blobs: blobs };
  }

  // The whole .mp4int as one Blob (browser mode).
  function buildFile() {
    const b = buildParts();
    return MP4INT.pack(b.video, b.manifest, b.blobs);
  }

  // Desktop app: the file is written by the app itself, straight from disk to disk, so even
  // a very large video is never loaded into memory. Saving over the open file is safe.
  async function saveInApp(saveAs, name) {
    let target = !saveAs && savedPath ? savedPath : await APP.pickSave(name);
    if (!target) return;
    if (!/\.mp4int$/i.test(target)) target += ".mp4int";
    const b = buildParts();
    const parts = [];
    for (const p of MP4INT.plan(b.video, b.manifest, b.blobs).parts) {
      if (p.path) parts.push({ path: p.path, start: p.start, length: p.size });
      else parts.push({ bytes: p instanceof Uint8Array ? p : new Uint8Array(await p.arrayBuffer()) });
    }
    const keep = selId;
    const time = v.currentTime;
    v.unload(); // let go of the files, in case one of them is being replaced
    thumbs.clear();
    progress(0);
    let written = false;
    try {
      await APP.save(target, parts);
      written = true;
      await loadPath(target);
      toast("נשמר: " + target);
    } catch (e) {
      console.error(e);
      toast("השמירה נכשלה: " + (e.message || e));
      if (!written) { // nothing is lost: the project is still here as it was
        v.open(P.clips, sourceURL);
        renderClips();
      }
    }
    progress(null);
    if (keep && P.interactions.some(function (it) { return it.id === keep; })) selectIt(keep, false);
    v.currentTime = time;
  }

  function progress(fraction, text) {
    const p = $("#progress");
    if (fraction == null) return void (p.hidden = true);
    p.hidden = false;
    $("#progbar").style.width = Math.round(fraction * 100) + "%";
    $("#progtext").textContent = text || "שומר… " + Math.round(fraction * 100) + "%";
  }

  async function save(saveAs) {
    if (!hasVideo()) return toast("קודם פותחים סרטון");
    stopTest();
    if (P.presentations.some(function (p) { return !p.file && p.url.trim() && !MP4INT.presentationLink(p.url); }) && !confirm("יש קישור למצגת שאינו תקין ולכן לא יוצג. לשמור בכל זאת?")) return;
    const noCorrect = P.interactions.filter(function (it) { return it.type !== "card" && !(it.answers || []).some(function (a) { return a.correct; }); });
    if (noCorrect.length && !confirm("יש " + noCorrect.length + " שאלות שלא סומנה בהן תשובה נכונה. לשמור בכל זאת?")) return;
    const name = (P.title || "video").replace(/[\\/:*?"<>|]/g, "_") + ".mp4int";
    if (APP) return saveInApp(saveAs, name);
    const blob = buildFile();

    if (window.showSaveFilePicker) {
      try {
        if (saveAs || !fileHandle) {
          fileHandle = await window.showSaveFilePicker({
            suggestedName: name,
            types: [{ description: "Interactive MP4", accept: { "application/octet-stream": [".mp4int"] } }],
          });
        }
        progress(0);
        const out = await fileHandle.createWritable();
        let done = 0;
        await blob.stream().pipeThrough(new TransformStream({
          transform: function (chunk, controller) {
            done += chunk.byteLength;
            progress(done / blob.size);
            controller.enqueue(chunk);
          },
        })).pipeTo(out);
        // from now on work from the new file, in case the old one was just replaced
        const keep = selId;
        const handle = fileHandle;
        await loadFile(await handle.getFile(), handle);
        progress(null);
        if (keep) selectIt(keep, false);
        toast("נשמר: " + handle.name);
        return;
      } catch (e) {
        progress(null);
        if (e && e.name === "AbortError") return;
        console.error(e);
        toast("השמירה הישירה נכשלה, מוריד את הקובץ במקום");
      }
    }
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 120000);
    dirty = false;
    toast("הקובץ ירד לתיקיית ההורדות: " + name);
  }
  $("#saveBtn").addEventListener("click", function () { save(false); });
  $("#saveAsBtn").addEventListener("click", function () { save(true); });

  window.addEventListener("beforeunload", function (e) {
    if (dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  renderEditor();
  renderTheme();
  renderFeedback();
  renderSlides();
  renderCutBar();

  if (APP) {
    APP.onProgress(function (f) { progress(f); });
    APP.onOpenPath(function (p) { loadPath(p).catch(function (e) { toast(e.message || String(e)); }); });
    if (APP.startPath) loadPath(APP.startPath).catch(function (e) { toast(e.message || String(e)); });
  }

  window.__maker = {
    loadFile: loadFile,
    loadPath: loadPath,
    buildFile: buildFile,
    addAsset: addAsset,

    addInteraction: addInteraction,
    select: selectIt,
    addVideos: addVideos,
    video: v,
    project: function () { return P; },
    refresh: function () { changed(); renderEditor(); renderTheme(); renderFeedback(); },
  };
})();
