/* Interactive MP4 Maker: builds .mp4int files (a video plus questions, cards, design and sounds). */
(function () {
  "use strict";
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const el = MP4INT.el;
  const v = $("#v"), ov = $("#ov"), app = $("#app");

  const SAFE_FONTS = ["Segoe UI", "Arial", "Tahoma", "David", "Miriam", "Narkisim", "Gisha", "Times New Roman", "Georgia",
    "Verdana", "Trebuchet MS", "Courier New", "Impact", "Comic Sans MS"];
  const FRAME = 1 / 30;
  const SAMPLE = { id: "sample", type: "question", time: 0, text: "כך תיראה שאלה בסרטון", answers: [{ text: "תשובה ראשונה" }, { text: "תשובה שנייה" }, { text: "תשובה שלישית" }] };

  const APP = window.mp4intApp || null; // set when running as the desktop app
  let savedPath = null;      // desktop app: the .mp4int this project was opened from or saved to
  let P = fresh();           // the project: title, theme, feedback, interactions, fonts
  const A = new Map();       // asset id -> { blob, name, type, url }
  let videoBlob = null, videoName = "", videoType = "video/mp4", videoURL = null, fileHandle = null;
  let selId = null, dirty = false, engine = null, assetSeq = 1, idSeq = 1, localFonts = null, activeTab = "edit";

  const ctx = { get manifest() { return P; }, asset: asset };

  function fresh() {
    return {
      title: "",
      theme: Object.assign({}, MP4INT.DEFAULT_THEME),
      feedback: JSON.parse(JSON.stringify(MP4INT.DEFAULT_FEEDBACK)),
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
  function openSlides(list) {
    if (slides) slides.close();
    v.pause();
    slides = MP4INT.showPresentations($("#stage"), { list: list, asset: asset, onClose: function () { slides = null; } });
  }
  window.__slidesKey = function (key) { if (key === "Escape" && slides) slides.close(); };

  function renderSlides() {
    const t = $("#tab-pres");
    t.replaceChildren();
    t.append(el("h3", null, "מצגת בסוף הסרטון"));
    t.append(el("p", "hint", "הדביקו קישור שיתוף למצגת (Gamma, Google Slides, Canva, Prezi, PowerPoint ועוד). כשהסרטון נגמר המצגת עצמה נפתחת בתוך הנגן, עם הפונטים, האפקטים והמעברים שלה."));
    P.presentations.forEach(function (p, i) {
      const card = el("div", "anscard");
      const status = el("p", "hint");
      const check = function () {
        if (p.file) return void (status.textContent = "✓ PowerPoint  ·  " + (A.get(p.file) || {}).name);
        const link = MP4INT.presentationLink(p.url);
        status.textContent = !p.url.trim() ? "" : link ? "✓ " + link.service : "זה לא קישור תקין";
      };
      const url = textInput(p.url, function (x) { p.url = x; dirty = true; check(); }, "https://");
      url.dir = "ltr";
      if (!p.file) card.append(row("קישור", url));
      card.append(row("שם (לא חובה)", textInput(p.title, function (x) { p.title = x; dirty = true; })), status);
      const tools = el("div", "row");
      tools.append(button("▶ תצוגת המצגת", function () {
        if (!p.file && !MP4INT.presentationLink(p.url)) return toast("זה לא קישור תקין");
        openSlides([p]);
      }, "small"));
      if (i > 0) tools.append(button("למעלה", function () {
        P.presentations.splice(i - 1, 0, P.presentations.splice(i, 1)[0]);
        dirty = true;
        renderSlides();
      }, "small"));
      tools.append(button("מחיקה", function () { P.presentations.splice(i, 1); dirty = true; renderSlides(); }, "small"));
      card.append(tools);
      t.append(card);
      check();
    });
    t.append(button("+ הוספת קישור", function () {
      if (!videoBlob) return toast("קודם פותחים סרטון");
      P.presentations.push({ url: "", title: "" });
      renderSlides();
      const inputs = t.querySelectorAll(".anscard:last-of-type input");
      if (inputs[0]) inputs[0].focus();
    }, "primary"));
    t.append(" ", button("+ העלאת קובץ PowerPoint", async function () {
      if (!videoBlob) return toast("קודם פותחים סרטון");
      const f = await pickFile(".pptx,.ppsx");
      if (!f) return;
      if (!/\.(pptx|ppsx)$/i.test(f.name)) return toast("אפשר להעלות קובץ pptx או ppsx");
      // copied now, so the project does not depend on the original file any more
      const id = addAsset(new Blob([await f.arrayBuffer()], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }), f.name);
      P.presentations.push({ url: "", file: id, title: f.name.replace(/\.[^.]+$/, "") });
      dirty = true;
      renderSlides();
    }));
    t.append(el("p", "hint", "קובץ PowerPoint נשמר בתוך קובץ ה-mp4int ומוצג במצב מצגת ב-PowerPoint שבמחשב, עם כל האפקטים והמעברים, גם בלי אינטרנט."));
    t.append(el("p", "hint", "מצגת מקישור נטענת מהאתר שלה, ולכן צריך אינטרנט בזמן ההצגה. ודאו שהשיתוף שלה פתוח לכל מי שיש לו את הקישור."));
  }

  v.addEventListener("ended", function () {
    const list = MP4INT.presentationsOf(P);
    if (engine && list.length) openSlides(list);
  });

  // ---------------------------------------------------------------- interactions: list, timeline, editor

  function selectIt(id, seek) {
    selId = id;
    const it = sel();
    if (it && seek !== false && videoBlob) {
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
    if (!videoBlob) return toast("קודם פותחים סרטון");
    if (engine) return;
    const t = r2(v.currentTime);
    const it = type === "card"
      ? { id: "i" + idSeq++, type: "card", time: t, text: T("כותרת"), body: "", image: null, button: T("המשך") }
      : { id: "i" + idSeq++, type: "question", time: t, text: T("השאלה שלך?"), body: "", image: null,
        answers: [{ text: T("תשובה 1"), correct: true, action: "auto" }, { text: T("תשובה 2"), correct: false, action: "auto" }] };
    P.interactions.push(it);
    dirty = true;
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
    if (!videoBlob) return void box.append(el("p", "hint", "פתחו סרטון כדי להתחיל."));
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
    if (!it && videoBlob && activeTab === "theme" && v.paused) return MP4INT.renderInteraction(ov, SAMPLE, { ctx: ctx, preview: true });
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
    $("#tlfill").style.width = (d ? (v.currentTime / d) * 100 : 0) + "%";
  }
  function togglePlay() {
    if (!videoBlob || (engine && engine.isActive())) return;
    if (v.paused) v.play().catch(function () {}); else v.pause();
  }
  $("#play").addEventListener("click", togglePlay);
  document.querySelectorAll("#transport [data-step], #transport [data-frame]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!videoBlob || engine) return;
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
    $("#vinfo").textContent = v.videoWidth + "×" + v.videoHeight + "  ·  " + MP4INT.fmtTime(v.duration) + "  ·  " + (videoBlob.size / 1048576).toFixed(1) + " MB";
  });
  v.addEventListener("error", function () { if (v.getAttribute("src")) toast("הדפדפן לא מצליח לנגן את הסרטון הזה. הקובץ עדיין יישמר כמו שהוא."); });

  const tl = $("#tl");
  let scrubbing = false;
  function scrub(e) {
    if (!videoBlob || !isFinite(v.duration) || engine) return;
    const r = $("#tltrack").getBoundingClientRect();
    v.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * v.duration;
  }
  tl.addEventListener("pointerdown", function (e) { scrubbing = true; tl.setPointerCapture(e.pointerId); v.pause(); scrub(e); });
  tl.addEventListener("pointermove", function (e) { if (scrubbing) scrub(e); });
  tl.addEventListener("pointerup", function () { scrubbing = false; });
  tl.addEventListener("pointercancel", function () { scrubbing = false; });

  window.addEventListener("keydown", function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)) return;
    if (e.key === " ") { e.preventDefault(); togglePlay(); }
  });

  $("#addQ").addEventListener("click", function () { addInteraction("question"); });
  $("#addC").addEventListener("click", function () { addInteraction("card"); });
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
    if (!videoBlob) return toast("קודם פותחים סרטון");
    selId = null;
    renderList();
    renderTimeline();
    renderEditor();
    MP4INT.clear(ov);
    engine = MP4INT.createEngine({ video: v, root: ov, ctx: ctx, from: v.currentTime - 0.001 });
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
    clearAssets();
    savedPath = null;
    if (await MP4INT.isMp4int(file)) {
      const o = await MP4INT.open(file);
      const m = o.manifest;
      for (const id of Object.keys(o.assets)) o.assets[id] = await MP4INT.toBlob(o.assets[id]);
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
      videoBlob = o.video;
      videoType = (m.video && m.video.type) || "video/mp4";
      videoName = (m.video && m.video.name) || file.name.replace(/\.mp4int$/i, ".mp4");
      fileHandle = handle || null;
      await MP4INT.loadFonts(m, o.assets);
    } else {
      P = fresh();
      P.title = file.name.replace(/\.[^.]+$/, "");
      videoBlob = file;
      videoType = file.type || mimeFor(file.name, "video/mp4");
      videoName = file.name;
      fileHandle = null;
      idSeq = 1;
    }
    if (videoURL && videoURL.indexOf("blob:") === 0) URL.revokeObjectURL(videoURL);
    videoURL = videoBlob.path ? APP.fileURL(videoBlob.path)
      : URL.createObjectURL(videoBlob.type ? videoBlob : videoBlob.slice(0, videoBlob.size, videoType));
    v.src = videoURL;
    $("#drop").hidden = true;
    $("#title").value = P.title;
    selId = null;
    dirty = false;
    renderList();
    renderTimeline();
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
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    if (videoBlob && dirty && !confirm("יש שינויים שלא נשמרו. לפתוח קובץ אחר בכל זאת?")) return;
    loadFile(f).catch(function (err) { console.error(err); toast(err.message || "לא הצלחתי לפתוח את הקובץ"); });
  });

  // ---------------------------------------------------------------- save

  // The manifest and the assets that go into the file. Only assets that are really used are written.
  function buildParts() {
    const used = new Set();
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
      video: { name: videoName, type: videoType, duration: isFinite(v.duration) ? v.duration : 0, width: v.videoWidth, height: v.videoHeight },
      theme: P.theme,
      feedback: P.feedback,
      interactions: P.interactions.slice().sort(byTime),
      fonts: fonts,
      presentations: P.presentations.filter(function (p) { return p.file || p.url.trim(); }),
      assets: {},
    };
    const blobs = {};
    used.forEach(function (id) {
      const a = A.get(id);
      if (!a) return;
      manifest.assets[id] = { name: a.name, type: a.type };
      blobs[id] = a.blob;
    });
    return { manifest: manifest, blobs: blobs };
  }

  // The whole .mp4int as one Blob (browser mode).
  function buildFile() {
    const b = buildParts();
    return MP4INT.pack(videoBlob, b.manifest, b.blobs);
  }

  // Desktop app: the file is written by the app itself, straight from disk to disk, so even
  // a very large video is never loaded into memory. Saving over the open file is safe.
  async function saveInApp(saveAs, name) {
    let target = !saveAs && savedPath ? savedPath : await APP.pickSave(name);
    if (!target) return;
    if (!/\.mp4int$/i.test(target)) target += ".mp4int";
    const b = buildParts();
    const parts = [];
    for (const p of MP4INT.plan(videoBlob, b.manifest, b.blobs).parts) {
      if (p.path) parts.push({ path: p.path, start: p.start, length: p.size });
      else parts.push({ bytes: p instanceof Uint8Array ? p : new Uint8Array(await p.arrayBuffer()) });
    }
    const keep = selId;
    const time = v.currentTime;
    const source = videoBlob.path;
    v.removeAttribute("src"); // let go of the file, in case it is the one being replaced
    v.load();
    progress(0);
    try {
      await APP.save(target, parts);
      await loadPath(target);
      toast("נשמר: " + target);
    } catch (e) {
      console.error(e);
      toast("השמירה נכשלה: " + (e.message || e));
      if (source) await loadPath(source).catch(function () {});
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
    if (!videoBlob) return toast("קודם פותחים סרטון");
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
    project: function () { return P; },
    refresh: function () { changed(); renderEditor(); renderTheme(); renderFeedback(); },
  };
})();
