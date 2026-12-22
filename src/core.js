/*
  MP4INT — Interactive MP4. Shared by the Maker, the Player and the command-line packer.

  File layout of a .mp4int file:

    [ the original video file, byte for byte ]
    [ one MP4 "uuid" box with a 64-bit size:
        00 00 00 01 | "uuid" | u64 box size | "MP4INTERACTIVE01"
        asset files (images, fonts, sounds, feedback clips), one after another
        manifest (UTF-8 JSON)
        footer, 32 bytes:  u64 manifest offset | u64 manifest length | u64 video length | "MP4INT01" ]

  All numbers are big-endian. The video is never re-encoded, so its quality is exactly the
  quality of the file that was put in. Because the extra data sits in a standard MP4 box
  after the video, a .mp4int renamed to .mp4 still plays as an ordinary video.
*/
(function (global) {
  "use strict";

  const MAGIC = "MP4INT01";
  const BOX_UUID = "MP4INTERACTIVE01";
  const FOOTER_SIZE = 32;
  const HEADER_SIZE = 32;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const DEFAULT_THEME = {
    font: "Segoe UI",
    textSize: 1,
    textColor: "#ffffff",
    cardColor: "#131a44",
    cardOpacity: 0.92,
    buttonColor: "#2b3c9c",
    buttonTextColor: "#ffffff",
    accentColor: "#e2b646",
    dim: 0.6,
    blur: 6,
    radius: 18,
    align: "center",
    dir: "rtl",
    imageMode: "top",
    shadow: true,
  };

  const DEFAULT_FEEDBACK = {
    correct: { text: "נכון!", sound: "default", media: null, seconds: 1.3 },
    wrong: { text: "לא נכון", sound: "default", media: null, seconds: 1.3 },
  };

  // ------------------------------------------------------------------ container

  function u64(n) {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setBigUint64(0, BigInt(n));
    return b;
  }

  // videoBlob: the video as it is. manifest: the project. assetBlobs: { id: Blob }.
  // Returns { parts, size }: the pieces of the .mp4int file in order. The video and the assets
  // are passed through untouched; the header, manifest and footer are byte arrays.
  function plan(videoBlob, manifest, assetBlobs) {
    const m = JSON.parse(JSON.stringify(manifest));
    m.format = "mp4int";
    m.version = 1;
    m.video = Object.assign({}, m.video, { size: videoBlob.size });
    const declared = m.assets || {};
    m.assets = {};
    const parts = [videoBlob, null];
    let offset = videoBlob.size + HEADER_SIZE;
    for (const id of Object.keys(assetBlobs || {})) {
      const b = assetBlobs[id];
      const info = declared[id] || {};
      m.assets[id] = { name: info.name || id, type: info.type || b.type || "application/octet-stream", offset: offset, size: b.size };
      parts.push(b);
      offset += b.size;
    }
    const manifestBytes = enc.encode(JSON.stringify(m));
    const manifestOffset = offset;
    const total = manifestOffset + manifestBytes.length + FOOTER_SIZE;

    const header = new Uint8Array(HEADER_SIZE);
    const hv = new DataView(header.buffer);
    hv.setUint32(0, 1); // size 1 = "the real size is in the next 64-bit field"
    header.set(enc.encode("uuid"), 4);
    hv.setBigUint64(8, BigInt(total - videoBlob.size));
    header.set(enc.encode(BOX_UUID), 16);
    parts[1] = header;

    const footer = new Uint8Array(FOOTER_SIZE);
    footer.set(u64(manifestOffset), 0);
    footer.set(u64(manifestBytes.length), 8);
    footer.set(u64(videoBlob.size), 16);
    footer.set(enc.encode(MAGIC), 24);
    parts.push(manifestBytes, footer);
    return { parts: parts, size: total };
  }

  // The whole .mp4int file as one Blob (nothing is copied into memory).
  function pack(videoBlob, manifest, assetBlobs) {
    return new Blob(plan(videoBlob, manifest, assetBlobs).parts, { type: "application/octet-stream" });
  }

  // A file on disk that is read by path (used by the desktop apps). It behaves like a
  // File for open(): it has a size and slice(), and a slice has arrayBuffer().
  // read(path, start, length) must return a Promise of an ArrayBuffer.
  function pathFile(path, size, read) {
    const make = function (start, end, type) {
      return {
        path: path,
        start: start,
        end: end,
        size: end - start,
        type: type || "",
        name: String(path).split(/[\\/]/).pop(),
        slice: function (a, b, t) { return make(start + (a || 0), b == null ? end : start + b, t); },
        arrayBuffer: function () { return read(path, start, end - start); },
      };
    };
    return make(0, size, "");
  }

  async function toBlob(x) {
    if (typeof Blob !== "undefined" && x instanceof Blob) return x;
    return new Blob([await x.arrayBuffer()], { type: x.type || "" });
  }

  async function readFooter(file) {
    if (!file || file.size < HEADER_SIZE + FOOTER_SIZE) return null;
    const buf = new Uint8Array(await file.slice(file.size - FOOTER_SIZE).arrayBuffer());
    if (dec.decode(buf.subarray(24)) !== MAGIC) return null;
    const dv = new DataView(buf.buffer);
    return {
      manifestOffset: Number(dv.getBigUint64(0)),
      manifestLength: Number(dv.getBigUint64(8)),
      videoLength: Number(dv.getBigUint64(16)),
    };
  }

  async function isMp4int(file) {
    try {
      return !!(await readFooter(file));
    } catch (e) {
      return false;
    }
  }

  // Returns { manifest, video: Blob, assets: { id: Blob } }. The blobs are views into the
  // file on disk, so even a very large video is not loaded into memory.
  async function open(file) {
    const f = await readFooter(file);
    if (!f) throw new Error("זה לא קובץ mp4int תקין");
    if (f.manifestOffset + f.manifestLength + FOOTER_SIZE > file.size || f.videoLength > f.manifestOffset) {
      throw new Error("קובץ ה-mp4int פגום");
    }
    const text = dec.decode(await file.slice(f.manifestOffset, f.manifestOffset + f.manifestLength).arrayBuffer());
    const manifest = JSON.parse(text);
    const videoType = (manifest.video && manifest.video.type) || "video/mp4";
    const video = file.slice(0, f.videoLength, videoType);
    const assets = {};
    for (const id of Object.keys(manifest.assets || {})) {
      const a = manifest.assets[id];
      assets[id] = file.slice(a.offset, a.offset + a.size, a.type);
    }
    return { manifest: manifest, video: video, assets: assets };
  }

  // ------------------------------------------------------------------ small helpers

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fmtTime(t, frac) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    const whole = Math.floor(s);
    let out = m + ":" + String(whole).padStart(2, "0");
    if (frac) out += "." + String(Math.floor((s - whole) * 100)).padStart(2, "0");
    return out;
  }

  function rgba(hex, a) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex || "");
    if (!m) return hex || "transparent";
    return "rgba(" + parseInt(m[1], 16) + "," + parseInt(m[2], 16) + "," + parseInt(m[3], 16) + "," + a + ")";
  }

  function fontStack(f) {
    return '"' + String(f || "Segoe UI").replace(/"/g, "") + '", "Segoe UI", Arial, sans-serif';
  }

  function styleFor(manifest, it) {
    return Object.assign({}, DEFAULT_THEME, (manifest && manifest.theme) || {}, (it && it.style) || {});
  }

  async function loadFonts(manifest, assets) {
    for (const f of (manifest && manifest.fonts) || []) {
      const blob = assets[f.asset];
      if (!blob) continue;
      try {
        const face = new FontFace(f.family, await blob.arrayBuffer());
        await face.load();
        document.fonts.add(face);
      } catch (e) {
        console.warn("font failed to load:", f.family, e);
      }
    }
  }

  // ------------------------------------------------------------------ overlay

  const CSS = `
.mi-root{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:var(--mi-fs,20px);overflow:hidden;pointer-events:auto!important;user-select:none;line-height:1.3}
.mi-dim{position:absolute;inset:0}
.mi-vid{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.mi-off{opacity:0;pointer-events:none}
.mi-full{position:absolute;inset:0;background-size:cover;background-position:center}
.mi-card{position:relative;width:44em;max-width:84%;max-height:90%;box-sizing:border-box;display:flex;animation:mi-pop .3s cubic-bezier(.2,1.25,.4,1);background-size:cover;background-position:center;box-shadow:0 1em 3em rgba(0,0,0,.55);overflow:hidden}
.mi-fill{position:absolute;inset:0}
.mi-body{position:relative;flex:1;min-width:0;overflow:auto;padding:1.5em 1.7em;display:flex;flex-direction:column;gap:.9em}
.mi-img{max-width:100%;max-height:11em;min-height:0;object-fit:contain;align-self:center;border-radius:.5em}
.mi-q{font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere}
.mi-sub{white-space:pre-wrap;overflow-wrap:anywhere;opacity:.92}
.mi-answers{display:grid;gap:.6em;grid-template-columns:1fr}
.mi-answers.mi-two{grid-template-columns:1fr 1fr}
.mi-ans{font:inherit;font-weight:700;font-size:1.05em;padding:.7em 1em;border-radius:.6em;border:.13em solid transparent;cursor:pointer;text-align:inherit;display:flex;gap:.6em;align-items:baseline;transition:transform .12s,filter .12s;overflow-wrap:anywhere}
.mi-ans:hover:not(:disabled){transform:translateY(-.1em);filter:brightness(1.18)}
.mi-ans:active:not(:disabled){transform:translateY(0)}
.mi-ans:disabled{opacity:.33;cursor:default;text-decoration:line-through}
.mi-num{opacity:.65;font-size:.85em;flex:none}
.mi-anstext{flex:1}
.mi-go{align-self:center;justify-content:center;min-width:9em}
.mi-fb{position:absolute;inset:0;display:flex;flex-direction:column;gap:.7em;align-items:center;justify-content:center;background:rgba(0,0,0,.62);animation:mi-fade .15s ease-out;z-index:3}
.mi-fbicon{width:8.5em;height:8.5em;animation:mi-pop .35s cubic-bezier(.2,1.5,.4,1)}
.mi-fbmedia{max-width:72%;max-height:62%;border-radius:.6em;animation:mi-pop .3s cubic-bezier(.2,1.25,.4,1)}
.mi-fbtext{font-size:2.3em;font-weight:700;color:#fff;text-shadow:0 .06em .3em rgba(0,0,0,.7)}
.mi-preview .mi-ans{cursor:default}
.mi-pres{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;background:#000;animation:mi-fade .5s ease-out;pointer-events:auto}
.mi-presbar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 12px;background:#11152e;color:#e8eaf6;font:14px "Segoe UI",Arial,sans-serif;z-index:2}
.mi-prestitle{flex:1;min-width:60px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mi-presbtn{font:inherit;font-weight:600;color:#e8eaf6;background:#232a52;border:1px solid #3a4480;border-radius:7px;padding:4px 10px;cursor:pointer}
.mi-presbtn:hover:not(:disabled){filter:brightness(1.25)}
.mi-presbtn:disabled{opacity:.4;cursor:default}
.mi-presarea{position:relative;flex:1;min-height:0}
.mi-presview{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
.mi-pres:focus,.mi-fin:focus{outline:none}
.mi-load{position:absolute;inset:0;z-index:5;background:#12151d;isolation:isolate;display:grid;place-items:center;container-type:size;overflow:hidden;transition:opacity .45s}
.mi-load.mi-gone{opacity:0;pointer-events:none}
.mi-load video{grid-area:1/1;width:min(94cqw,94cqh);height:min(94cqw,94cqh);mix-blend-mode:lighten;transition:opacity .25s}
.mi-loadnote{grid-area:1/1;z-index:1;max-width:80%;text-align:center;color:#e8eaf6;font:20px "Segoe UI",Arial,sans-serif}
.mi-loadnote.mi-low{align-self:end;padding-bottom:26px;font-size:16px}
.mi-fin{position:absolute;inset:0;z-index:6;background:#000;color:#fff;display:grid;place-items:center;text-align:center;font:18px "Segoe UI",Arial,sans-serif;animation:mi-fade .35s ease-out}
.mi-fin h2{margin:0 0 26px;font-size:38px;font-weight:600}
.mi-fin p{margin:22px 0 0;color:#9aa3cf;font-size:16px}
.mi-finbtns{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.mi-fin .mi-presbtn,.mi-loadnote .mi-presbtn{font-size:17px;padding:9px 20px}
:fullscreen .mi-presbar{position:absolute;top:0;left:0;right:0;transform:translateY(calc(-100% + 6px));opacity:0;transition:transform .2s,opacity .2s}
:fullscreen .mi-presbar:hover,:fullscreen .mi-presbar:focus-within{transform:none;opacity:1}
@keyframes mi-pop{from{transform:scale(.82);opacity:0}to{transform:none;opacity:1}}
@keyframes mi-fade{from{opacity:0}to{opacity:1}}
`;

  const ICONS = {
    correct:
      '<svg class="mi-fbicon" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#1fa955"/><path d="M28 52l15 15 30-33" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    wrong:
      '<svg class="mi-fbicon" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#d93a3a"/><path d="M33 33l34 34M67 33L33 67" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/></svg>',
  };

  function ensureStyles() {
    if (document.getElementById("mi-styles")) return;
    const s = document.createElement("style");
    s.id = "mi-styles";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // Text and buttons scale with the size of the video area, so the overlay stays sharp
  // and in proportion at any resolution, from a small window up to 8K full screen.
  function fitRoot(root) {
    ensureStyles();
    const apply = function () {
      root.style.setProperty("--mi-fs", Math.max(9, root.clientHeight / 27) + "px");
      if (root._miRefit) root._miRefit();
    };
    apply();
    if (!root._miObserver && typeof ResizeObserver !== "undefined") {
      root._miObserver = new ResizeObserver(apply);
      root._miObserver.observe(root);
    }
  }

  function clear(root) {
    root.replaceChildren();
    root._miRefit = null;
    root.classList.remove("mi-root", "mi-preview");
  }

  // o: { ctx: { manifest, asset(id) -> {url,type} }, tried: Set, onAnswer(i), onContinue(), preview }
  function renderInteraction(root, it, o) {
    fitRoot(root);
    const st = styleFor(o.ctx.manifest, it);
    root.replaceChildren();
    root.classList.add("mi-root");
    root.classList.toggle("mi-preview", !!o.preview);
    root.dir = st.dir || "rtl";
    root.style.fontFamily = fontStack(st.font);

    const dim = el("div", "mi-dim");
    dim.style.background = rgba("#000000", st.dim);
    if (st.blur > 0) dim.style.backdropFilter = "blur(" + st.blur * 0.05 + "em)";
    root.append(dim);

    const image = it.image ? o.ctx.asset(it.image) : null;
    if (image && st.imageMode === "full") {
      const full = el("div", "mi-full");
      full.style.backgroundImage = 'url("' + image.url + '")';
      root.append(full);
    }

    const card = el("div", "mi-card");
    card.style.color = st.textColor;
    card.style.borderRadius = st.radius / 16 + "em";
    card.style.textAlign = st.align;
    if (image && st.imageMode === "background") card.style.backgroundImage = 'url("' + image.url + '")';
    const fill = el("div", "mi-fill");
    fill.style.background = st.cardColor;
    fill.style.opacity = st.cardOpacity;
    const body = el("div", "mi-body");
    card.append(fill, body);

    if (image && st.imageMode === "top") {
      const img = el("img", "mi-img");
      img.src = image.url;
      img.alt = "";
      body.append(img);
    }
    const shadow = st.shadow ? "0 .06em .28em rgba(0,0,0,.7)" : "none";
    if (it.text) {
      const q = el("div", "mi-q", it.text);
      q.dir = "auto";
      q.style.fontSize = 1.5 * st.textSize + "em";
      q.style.textShadow = shadow;
      body.append(q);
    }
    if (it.body) {
      const sub = el("div", "mi-sub", it.body);
      sub.dir = "auto";
      sub.style.fontSize = 1.02 * st.textSize + "em";
      sub.style.textShadow = shadow;
      body.append(sub);
    }

    const styleButton = function (b) {
      b.style.background = st.buttonColor;
      b.style.color = st.buttonTextColor;
      b.style.borderColor = rgba(st.accentColor, 0.85);
      b.style.fontSize = 1.05 * st.textSize + "em";
    };

    if (it.type === "card") {
      const b = el("button", "mi-ans mi-go", it.button || "המשך");
      b.type = "button";
      styleButton(b);
      if (!o.preview) b.addEventListener("click", function () { o.onContinue(); });
      body.append(b);
    } else {
      const answers = it.answers || [];
      const list = el("div", "mi-answers");
      const longest = answers.reduce(function (n, a) { return Math.max(n, (a.text || "").length); }, 0);
      if (answers.length >= 4 && answers.length % 2 === 0 && longest <= 22) list.classList.add("mi-two");
      answers.forEach(function (a, i) {
        const b = el("button", "mi-ans");
        b.type = "button";
        styleButton(b);
        const t = el("span", "mi-anstext", a.text || "");
        t.dir = "auto";
        b.append(el("span", "mi-num", String(i + 1)), t);
        if (o.tried && o.tried.has(i)) b.disabled = true;
        if (!o.preview) b.addEventListener("click", function () { o.onAnswer(i); });
        list.append(b);
      });
      body.append(list);
    }
    root.append(card);

    // If the content is taller than the screen allows, the whole card shrinks until it fits,
    // so nothing is ever cut off or needs scrolling.
    root._miRefit = function () {
      let scale = 1;
      card.style.fontSize = "1em";
      while (scale > 0.5 && body.scrollHeight > body.clientHeight + 1) {
        scale -= 0.05;
        card.style.fontSize = scale + "em";
      }
    };
    root._miRefit();
  }

  // ------------------------------------------------------------------ feedback and sounds

  let audioCtx = null;
  function tones(seq) {
    try {
      audioCtx = audioCtx || new (global.AudioContext || global.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t0 = audioCtx.currentTime + 0.01;
      seq.forEach(function (n) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = n[3];
        osc.frequency.setValueAtTime(n[0], t0 + n[1]);
        gain.gain.setValueAtTime(0.0001, t0 + n[1]);
        gain.gain.exponentialRampToValueAtTime(n[4], t0 + n[1] + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t0 + n[1]);
        osc.stop(t0 + n[1] + n[2] + 0.05);
      });
    } catch (e) {
      /* no audio device: the sound is simply skipped */
    }
  }

  const DEFAULT_SOUNDS = {
    // [frequency, start, length, wave, volume]
    correct: [[659.3, 0, 0.2, "triangle", 0.32], [880, 0.11, 0.2, "triangle", 0.32], [1318.5, 0.22, 0.45, "triangle", 0.32]],
    wrong: [[196, 0, 0.24, "sawtooth", 0.2], [146.8, 0.2, 0.42, "sawtooth", 0.2]],
  };

  function playSound(sound, kind, ctx) {
    if (sound === "none") return;
    if (!sound || sound === "default") {
      tones(DEFAULT_SOUNDS[kind] || DEFAULT_SOUNDS.correct);
      return;
    }
    const a = ctx.asset(sound);
    if (!a) return;
    const audio = new Audio(a.url);
    audio.play().catch(function () {});
  }

  function feedbackFor(manifest, kind) {
    return Object.assign({}, DEFAULT_FEEDBACK[kind], ((manifest && manifest.feedback) || {})[kind] || {});
  }

  // Shows "correct" / "wrong" over the video and resolves when it is over.
  function showFeedback(root, kind, ctx) {
    fitRoot(root);
    root.classList.add("mi-root");
    const fb = feedbackFor(ctx.manifest, kind);
    const st = styleFor(ctx.manifest);
    return new Promise(function (resolve) {
      const layer = el("div", "mi-fb");
      layer.style.fontFamily = fontStack(st.font);
      const media = fb.media ? ctx.asset(fb.media) : null;
      let clip = null;
      if (media && /^video\//.test(media.type)) {
        clip = el("video", "mi-fbmedia");
        clip.src = media.url;
        clip.playsInline = true;
        layer.append(clip);
      } else if (media) {
        const im = el("img", "mi-fbmedia");
        im.src = media.url;
        im.alt = "";
        layer.append(im);
      } else {
        layer.insertAdjacentHTML("beforeend", ICONS[kind] || ICONS.correct);
      }
      if (fb.text) {
        const t = el("div", "mi-fbtext", fb.text);
        t.dir = "auto";
        layer.append(t);
      }
      root.append(layer);
      playSound(fb.sound, kind, ctx);
      let over = false;
      const end = function () {
        if (over) return;
        over = true;
        layer.remove();
        resolve();
      };
      const seconds = Math.max(0.3, Number(fb.seconds) || 1.3) * 1000;
      if (clip) {
        clip.addEventListener("ended", end);
        clip.addEventListener("error", end);
        setTimeout(end, 30000);
        clip.play().catch(function () { setTimeout(end, seconds); });
      } else {
        setTimeout(end, seconds);
      }
    });
  }

  // ------------------------------------------------------------------ live presentations

  // Turns what the user pasted (a share link, an embed link or a whole <iframe> code) into
  // the address that shows the presentation itself. Returns { url, service } or null.
  // The presentation stays on its own site, so its fonts, effects and transitions are the real ones.
  function presentationLink(text) {
    let s = String(text || "").trim();
    const frame = /<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i.exec(s);
    if (frame) s = frame[1].replace(/&amp;/g, "&");
    if (!s || /\s/.test(s)) return null;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
    let u;
    try { u = new URL(s); } catch (e) { return null; }
    if (u.protocol === "http:") u.protocol = "https:";
    if (u.protocol !== "https:" || u.hostname.indexOf(".") < 0 || u.username || u.password) return null;
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    const is = function (h) { return host === h || host.slice(-h.length - 1) === "." + h; };
    let m;
    if (is("gamma.app")) {
      m = /^\/(?:docs|embed|public)\/(?:.*-)?([a-z0-9]+)\/?$/i.exec(u.pathname);
      // in the desktop app: present mode, one slide at a time (a web page may only embed the deck)
      const address = global.mp4intApp ? "https://gamma.app/docs/" + (m && m[1]) + "?mode=present" : "https://gamma.app/embed/" + (m && m[1]);
      return { url: m ? address : u.href, service: "Gamma" };
    }
    if (host === "docs.google.com" && /^\/presentation\//.test(u.pathname)) {
      m = /^\/presentation\/(?:u\/\d+\/)?d\/(e\/)?([\w-]+)/.exec(u.pathname);
      return { url: m ? "https://docs.google.com/presentation/d/" + (m[1] || "") + m[2] + "/embed?start=false&loop=false" : u.href, service: "Google Slides" };
    }
    if (is("canva.com")) {
      m = /^\/design\/([\w-]+)\/([\w-]+)\/(?:view|edit|watch)/.exec(u.pathname);
      return { url: m ? "https://www.canva.com/design/" + m[1] + "/" + m[2] + "/view?embed" : u.href, service: "Canva" };
    }
    if (is("prezi.com")) {
      m = /^\/(?:p|view)\/(?:embed\/)?([\w-]+)/.exec(u.pathname);
      return { url: m ? "https://prezi.com/" + (/^\/view/.test(u.pathname) ? "view/" + m[1] + "/embed" : "p/embed/" + m[1] + "/") : u.href, service: "Prezi" };
    }
    if (is("figma.com") && !/^\/embed/.test(u.pathname) && host !== "embed.figma.com") {
      return { url: "https://www.figma.com/embed?embed_host=share&url=" + encodeURIComponent(u.href), service: "Figma" };
    }
    if (is("1drv.ms") || is("onedrive.live.com") || is("sharepoint.com") || is("officeapps.live.com")) return { url: u.href, service: "PowerPoint" };
    return { url: u.href, service: host };
  }

  // A presentation with a "time" is shown in the middle of the video, at that time; the others after it.
  function validPresentations(manifest) {
    return ((manifest && manifest.presentations) || []).filter(function (p) { return p && (p.file || presentationLink(p.url)); });
  }
  const inMiddle = function (p) { return typeof p.time === "number" && isFinite(p.time); };
  function presentationsOf(manifest) {
    return validPresentations(manifest).filter(function (p) { return !inMiddle(p); });
  }
  function middlePresentations(manifest) {
    return validPresentations(manifest).filter(inMiddle);
  }

  // Runs inside the page of a presentation (desktop app) and notices its end: the viewer asks for the
  // next slide and nothing happens any more. Google Slides also says "slide 5 of 5", which is checked.
  const WATCH_END = "(" + function () {
    if (window.__miEnd) return;
    const s = window.__miEnd = { end: false, key: "" };
    let changes = 0, newest = location.href, moved = false, click = null;
    const seen = new Set([newest]);
    new MutationObserver(function (l) { changes += l.length; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    const counter = function () {
      const e = document.querySelector(".punch-viewer-svgpage-a11yelement[aria-label]");
      const m = e && /(\d+)\D+(\d+)/.exec(e.getAttribute("aria-label"));
      return m ? { at: Number(m[1]), of: Number(m[2]) } : null;
    };
    const rtl = function () { return getComputedStyle(document.body || document.documentElement).direction === "rtl"; };
    const ask = function (key, point) {
      const url = location.href, before = changes, c0 = counter();
      setTimeout(function () {
        const changed = location.href !== url || changes - before > 10;
        if (!seen.has(location.href)) { seen.add(location.href); newest = location.href; }
        if (changed) {
          moved = true;
          if (point) click = point;
          return;
        }
        const c = counter();
        if (c ? c.at !== c.of || c0.at !== c.at : location.href !== newest) return;
        // a click counts only where clicks have been moving the slides
        if (point && !c && (!moved || !click || Math.abs(click.x - point.x) > innerWidth / 5 || Math.abs(click.y - point.y) > innerHeight / 5)) return;
        s.key = key;
        s.end = true;
      }, 1000);
    };
    addEventListener("keydown", function (e) {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      const next = [" ", "Enter", "PageDown", "ArrowDown", rtl() ? "ArrowLeft" : "ArrowRight"];
      if (next.indexOf(e.key) >= 0) ask(e.key, null);
    }, true);
    addEventListener("click", function (e) { if (e.isTrusted) ask("", { x: e.clientX, y: e.clientY }); }, true);
  } + ")()";

  // Shows the presentations over the whole video area: the loading animation (in a loop until the
  // presentation is really ready), the check mark, the presentation, and at its end "end of presentation".
  // A presentation is a link ({ url }) or a PowerPoint file inside the .mp4int ({ file: asset id }).
  // o: { list, index, asset(id), last, onClose(), onFullscreen() }   returns { close(), key(name) }
  // last: nothing is left of the video after these presentations
  function showPresentations(root, o) {
    ensureStyles();
    const list = o.list;
    const media = global.MP4INT_MEDIA || {};
    let at = Math.max(0, Math.min(o.index || 0, list.length - 1));
    const inApp = !!global.mp4intApp; // the desktop app shows the site in a <webview>
    let closed = false;
    let turn = 0;        // grows with every start, so that whatever belongs to an earlier one stops
    let view = null, cover = null, fin = null, replay = null, watch = 0;
    const layer = el("div", "mi-pres");
    const bar = el("div", "mi-presbar");
    const area = el("div", "mi-presarea");
    const title = el("span", "mi-prestitle");
    title.dir = "auto";
    const tool = function (text, on) {
      const b = el("button", "mi-presbtn", text);
      b.type = "button";
      b.addEventListener("click", on);
      return b;
    };
    const back = tool("המצגת הקודמת", function () { go(at - 1); });
    const next = tool("המצגת הבאה", function () { go(at + 1); });
    bar.append(title);
    if (list.length > 1) bar.append(back, next);
    const browser = function () { global.open(presentationLink(list[at].url).url, "_blank", "noopener"); };
    const outside = tool("פתיחה בדפדפן", browser);
    bar.append(tool("טעינה מחדש", function () { go(at); }), outside);
    if (o.onFullscreen) bar.append(tool("מסך מלא", o.onFullscreen));
    // web pages keep their sign-in on this computer; this removes it
    const signOut = tool("התנתקות ומחיקת החשבון", async function () {
      if (!global.confirm("להתנתק ולמחוק מהמחשב את החשבונות שנשמרו לדפי אינטרנט?")) return;
      await global.mp4intApp.webSignOut();
      go(at);
    });
    signOut.hidden = true;
    bar.append(signOut);
    const shut = tool("סגירת המצגת", close);
    bar.append(shut);
    layer.append(bar, area);
    layer.tabIndex = -1;
    root.append(layer);
    const wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

    // ---- the loading screen
    function openCover() {
      if (cover) cover.remove();
      cover = el("div", "mi-load");
      const clip = function (src, loop) {
        const c = document.createElement("video");
        c.muted = true;
        c.playsInline = true;
        c.loop = loop;
        c.preload = "auto";
        if (src) c.src = src;
        cover.append(c);
        return c;
      };
      cover.loader = clip(media.loader, true);
      cover.check = clip(media.success, false);
      cover.check.style.opacity = 0;
      cover.loader.play().catch(function () {});
      layer.append(cover);
      layer.focus({ preventScroll: true });
    }
    // text (and buttons) on the loading screen, instead of the animation when something is wrong
    function say(text, buttons, keepAnimation) {
      if (!cover) openCover();
      cover.querySelectorAll(".mi-loadnote").forEach(function (n) { n.remove(); });
      if (!keepAnimation) { cover.loader.style.opacity = 0; cover.check.style.opacity = 0; }
      const n = el("div", "mi-loadnote" + (keepAnimation ? " mi-low" : ""));
      if (text) n.append(el("p", null, text));
      const r = el("div", "mi-finbtns");
      buttons.forEach(function (b) { r.append(b); });
      n.append(r);
      cover.append(n);
    }
    // the check mark, then the loading screen fades away
    async function ready(mine, keep) {
      const c = cover;
      c.querySelectorAll(".mi-loadnote").forEach(function (n) { n.remove(); });
      const over = new Promise(function (r) { c.check.addEventListener("ended", r); });
      await Promise.race([c.check.play().catch(function () {}), wait(1500)]);
      c.loader.style.opacity = 0;
      c.check.style.opacity = 1;
      await Promise.race([over, wait(media.success ? 3000 : 0)]);
      await wait(350);
      if (closed || mine !== turn) return false;
      c.loader.pause();
      if (keep) return true;
      cover = null;
      c.classList.add("mi-gone");
      setTimeout(function () { c.remove(); }, 500);
      return true;
    }

    // ---- the end of a presentation, as in PowerPoint
    function finish(key) {
      if (closed || fin) return;
      const more = at < list.length - 1;
      const forward = function () { if (more) go(at + 1); else close(); };
      const again = function () {
        fin.remove();
        fin = null;
        if (replay) return replay();
        if (view) view.focus();
      };
      const backKey = key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft"; // right-to-left decks go back with the right arrow
      fin = el("div", "mi-fin");
      const inner = el("div");
      const row = el("div", "mi-finbtns");
      row.append(tool("חזרה למצגת", again), tool(more ? "למצגת הבאה" : o.last ? "סיום" : "להמשיך בסרטון", forward));
      inner.append(el("h2", null, "סוף המצגת"), row, el("p", null, "רווח להמשך · חץ אחורה לחזרה למצגת"));
      fin.append(inner);
      fin.tabIndex = -1;
      const since = Date.now();
      fin.onkey = function (e) {
        if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || Date.now() - since < 250) return;
        const name = e.key;
        if (name === " " || name === "Enter") {
          e.preventDefault();
          e.stopImmediatePropagation();
          forward();
        } else if (name === backKey || name === "ArrowUp" || name === "PageUp" || name === "Backspace") {
          e.preventDefault();
          e.stopImmediatePropagation();
          again();
        }
      };
      layer.append(fin);
      if (view && view.blur) view.blur();
      fin.focus({ preventScroll: true });
    }
    function onKey(e) { if (fin) fin.onkey(e); }
    global.addEventListener("keydown", onKey, true);

    // ---- showing
    function go(i) {
      at = Math.max(0, Math.min(i, list.length - 1));
      const mine = ++turn;
      clearInterval(watch);
      if (fin) { fin.remove(); fin = null; }
      view = null;
      replay = null;
      const file = list[at].file ? o.asset(list[at].file) : null;
      const link = list[at].file ? { service: "PowerPoint" } : presentationLink(list[at].url);
      outside.hidden = !link.url;
      // a web page (a quiz site, a game...) has no "last slide": the viewer closes it
      shut.textContent = list[at].web ? "סגירה והמשך" : "סגירת המצגת";
      signOut.hidden = !(inApp && list[at].web && global.mp4intApp.webSignOut);
      title.textContent = (list[at].title || link.service) + (list.length > 1 ? "  ·  " + (at + 1) + "/" + list.length : "");
      back.disabled = at === 0;
      next.disabled = at === list.length - 1;
      area.replaceChildren();
      openCover();
      if (list[at].file) showFile(file, mine);
      else showLink(link, mine);
    }

    async function showLink(link, mine) {
      const started = Date.now();
      const live = function () { return !closed && mine === turn; };
      const web = !!list[at].web;
      const buttons = function () { return [tool("טעינה מחדש", function () { go(at); }), tool("פתיחה בדפדפן", browser), tool(web ? "סגירה והמשך" : "סגירת המצגת", close)]; };
      const v = view = el(inApp ? "webview" : "iframe", "mi-presview");
      let dom = 0, failed = false;
      if (inApp) {
        // a web page keeps its sign-in between runs (a quiz site needs an account); a presentation keeps nothing
        v.setAttribute("partition", web ? "persist:web" : "slides");
        if (web) v.setAttribute("allowpopups", "");
        v.addEventListener("dom-ready", function () {
          if (!dom) dom = Date.now();
          if (!web) v.executeJavaScript(WATCH_END).catch(function () {});
        });
        v.addEventListener("did-fail-load", function (e) {
          if (!live() || !e.isMainFrame || e.errorCode === -3) return; // -3: replaced by another page
          failed = true;
          v.remove();
          say(web ? "אי אפשר לטעון את הדף. בדקו שיש חיבור לאינטרנט ולחצו \"טעינה מחדש\"." : "אי אפשר לטעון את המצגת. בדקו שיש חיבור לאינטרנט ולחצו \"טעינה מחדש\".", buttons());
        });
      } else {
        v.allow = "autoplay; fullscreen; encrypted-media";
        v.allowFullscreen = true;
        v.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-forms allow-presentation");
        v.addEventListener("load", function () { dom = dom || Date.now(); });
      }
      v.setAttribute("src", link.url);
      area.replaceChildren(v);

      // ready: the page has been quiet for a moment (a page that never gets quiet is shown after 12 s)
      let quiet = 0, slow = false;
      while (live() && !failed) {
        await wait(100);
        const now = Date.now();
        if (dom && inApp && v.isLoading()) quiet = 0;
        else if (dom && !quiet) quiet = now;
        if (now - started > 1200 && dom && ((quiet && now - quiet > 900) || now - dom > 12000)) break;
        if (!slow && now - started > 15000) {
          slow = true;
          say("הטעינה לוקחת יותר זמן מהרגיל", buttons(), true);
        }
      }
      if (!live() || failed || !(await ready(mine))) return;
      v.focus();
      if (!inApp || web) return; // a web page cannot see inside another site: there the viewer closes it
      watch = setInterval(async function () {
        if (fin || !live()) return;
        try {
          const key = await v.executeJavaScript("window.__miEnd&&__miEnd.end?(__miEnd.end=false,__miEnd.key||'click'):''");
          if (key && live()) finish(key);
        } catch (e) { /* the page is changing */ }
      }, 200);
    }

    // A PowerPoint file runs as a slide show in PowerPoint itself, so every effect is the real one.
    async function showFile(file, mine) {
      const live = function () { return !closed && mine === turn; };
      const shut = function () { return tool("סגירת המצגת", close); };
      if (!file) return say("קובץ המצגת חסר", [shut()]);
      if (!inApp) {
        return say("הדפדפן לא יכול להציג קובץ PowerPoint. אפשר להוריד אותו, או לפתוח את הסרטון בתוכנת Interactive MP4 Player.", [tool("הורדת המצגת", function () {
          const a = el("a");
          a.href = file.url;
          a.download = file.name;
          a.click();
        }), shut()]);
      }
      const again = function () { go(at); };
      replay = again;
      try {
        const bytes = new Uint8Array(await (await fetch(file.url)).arrayBuffer());
        await wait(1500);
        if (!live() || !(await ready(mine, true))) return;
        // the slide show covers this window; when the viewer is back here, it is over
        let away = false, timer = 0;
        const left = function () { away = true; clearTimeout(timer); };
        const returned = function () {
          if (!away) return;
          timer = setTimeout(function () { // PowerPoint may hand the focus over for a moment while it starts
            if (document.hasFocus() && live()) { stop(); finish(""); }
          }, 700);
        };
        const stop = function () {
          clearTimeout(timer);
          global.removeEventListener("blur", left);
          global.removeEventListener("focus", returned);
        };
        global.addEventListener("blur", left);
        global.addEventListener("focus", returned);
        const how = await global.mp4intApp.showFile(file.name, bytes);
        if (!live()) return stop();
        if (how === "macros" || how === "none") stop();
        if (how === "macros") say("המצגת מכילה מאקרו ולכן לא נפתחה", [shut()]);
        else if (how === "none") say("לא נמצאה במחשב תוכנה שמציגה PowerPoint", [shut()]);
        else say("המצגת נפתחה ב-PowerPoint. בסיום חזרו לכאן.", [tool("הצגה שוב", function () { stop(); again(); }), tool("סיום המצגת", function () { stop(); finish(""); })]);
      } catch (e) {
        console.error(e);
        if (live()) say("לא הצלחתי לפתוח את המצגת", [tool("הצגה שוב", again), shut()]);
      }
    }

    function close() {
      if (closed) return;
      closed = true;
      clearInterval(watch);
      global.removeEventListener("keydown", onKey, true);
      layer.remove();
      if (o.onClose) o.onClose();
    }
    go(at);
    return { close: close };
  }

  // ------------------------------------------------------------------ the video as a list of clips

  // manifest.clips: [{ src, in, out }], played one after another. src: "" is the video at the start
  // of the file, anything else is the id of an asset that is a video; in / out are seconds in it.
  // Cutting never touches the video files themselves. Without "clips" the whole video is one clip.
  function clipsOf(manifest) {
    const list = ((manifest && manifest.clips) || []).filter(function (c) {
      return c && isFinite(c.in) && isFinite(c.out) && c.in >= 0 && c.out > c.in && (!c.src || (manifest.assets || {})[c.src]);
    }).map(function (c) { return { src: c.src || "", in: Number(c.in), out: Number(c.out) }; });
    return list.length ? list : [{ src: "", in: 0, out: null }]; // out null: until the end of the video
  }

  // Plays the clips as if they were one video. The result is used like a <video> element
  // (currentTime, duration, play(), the same events), with times on the joined timeline.
  // Two elements take turns: while one plays, the other already waits on the first frame of the next clip.
  function createTimeline(first) {
    ensureStyles();
    const second = first.cloneNode(false);
    second.removeAttribute("id");
    first.after(second);
    const bus = new EventTarget();
    const emit = function (name) { bus.dispatchEvent(new Event(name)); };
    const none = function () {};
    const slots = [first, second].map(function (e) { return { el: e, src: null, target: NaN, ready: false, cb: null }; });
    let act = slots[0], other = slots[1];
    let clips = [], starts = [], total = NaN, at = 0;
    let want = false;    // should be playing
    let moving = null;   // { time } while looking for a place
    let finished = false, opened = false, urlOf = null;

    function show() {
      act.el.classList.remove("mi-off");
      other.el.classList.add("mi-off");
    }
    slots.forEach(function (s) { s.el.classList.add("mi-vid"); });
    show();

    function layout() {
      starts = [];
      total = 0;
      clips.forEach(function (c) { starts.push(total); total += c.out == null ? NaN : c.out - c.in; });
      if (!clips.length) total = NaN;
    }
    const end = function (i) { return clips[i].out == null ? Infinity : clips[i].out; };
    // clip i runs straight into the next one (a split without anything removed): nothing to switch
    const joined = function (i) { return clips[i + 1] && clips[i].src === clips[i + 1].src && Math.abs(clips[i].out - clips[i + 1].in) < 0.002; };
    function find(t) {
      let i = 0;
      while (i + 1 < clips.length && t >= starts[i + 1] - 0.0005) i++;
      return i;
    }

    // brings an element to a place in a source; cb runs when its picture is there
    function aim(slot, src, time, cb) {
      slot.ready = false;
      slot.cb = cb;
      slot.target = time;
      if (slot.src !== src) {
        slot.src = src;
        slot.el.src = urlOf(src);
        slot.el.load();
      } else if (slot.el.readyState >= 1) slot.el.currentTime = time;
    }
    function swap() {
      const old = act;
      act = other;
      other = old;
      act.target = NaN;
      other.target = NaN;
      old.el.pause();
      show();
    }
    function prepare() {
      let i = at;
      while (joined(i)) i++;
      const next = clips[i + 1];
      if (!next || (other.src === next.src && other.target === next.in)) return;
      other.el.pause();
      aim(other, next.src, next.in, null);
    }
    function run() {
      return act.el.play().catch(function (e) {
        if (e.name === "AbortError") return;
        want = false;
        emit("pause");
        throw e;
      });
    }
    // quiet: the clips follow each other, the viewer did not move
    function seek(t, quiet) {
      if (!clips.length) return;
      t = Math.max(0, Math.min(Number(t) || 0, isFinite(total) ? total : Infinity));
      at = find(t);
      finished = false;
      moving = { time: t };
      const c = clips[at];
      const slot = act.src === c.src || act.src === null ? act : other;
      act.cb = other.cb = null; // an earlier search that is still on its way no longer counts
      if (slot !== act) act.el.pause();
      if (!quiet) emit("seeking");
      aim(slot, c.src, c.in + (t - starts[at]), function () {
        if (slot !== act) swap();
        act.target = NaN;
        moving = null;
        if (want) run().catch(none);
        prepare();
        emit("timeupdate");
        if (!quiet) emit("seeked");
      });
    }
    function tick() {
      if (!want || moving || !clips.length) return;
      if (act.el.currentTime < end(at) - 0.004 && !act.el.ended) return;
      if (at === clips.length - 1) {
        want = false;
        finished = true;
        act.el.pause();
        emit("timeupdate");
        emit("pause");
        emit("ended");
        return;
      }
      const same = joined(at);
      at++;
      if (same) return;
      const c = clips[at];
      if (other.ready && other.src === c.src && other.target === c.in) {
        swap();
        run().catch(none);
        prepare();
      } else seek(starts[at], true);
    }
    (function loop() { requestAnimationFrame(loop); tick(); })();

    slots.forEach(function (slot) {
      const e = slot.el;
      e.addEventListener("loadedmetadata", function () {
        if (slot.src === null) return;
        clips.forEach(function (c) { if (c.out == null && c.src === slot.src) c.out = e.duration; });
        layout();
        e.currentTime = isNaN(slot.target) ? 0 : slot.target;
        if (!opened) {
          opened = true;
          emit("loadedmetadata");
        }
      });
      e.addEventListener("seeked", function () {
        if (e.seeking || slot.src === null) return;
        slot.ready = true;
        const cb = slot.cb;
        slot.cb = null;
        if (cb) cb();
      });
      e.addEventListener("timeupdate", function () {
        if (slot !== act || moving) return;
        tick();
        emit("timeupdate");
      });
      e.addEventListener("pause", function () { // paused from outside (media keys, for example)
        if (slot !== act || moving || !want || !e.paused || e.ended) return;
        want = false;
        emit("pause");
      });
      e.addEventListener("error", function () {
        if (slot.src === null || (slot !== act && !slot.cb)) return;
        moving = null;
        if (want) { want = false; emit("pause"); }
        emit("error");
      });
      ["click", "dblclick"].forEach(function (n) { e.addEventListener(n, function () { emit(n); }); });
    });

    function unload() {
      want = false;
      finished = false;
      moving = null;
      clips = [];
      layout();
      slots.forEach(function (s) {
        s.src = null;
        s.cb = null;
        s.ready = false;
        s.target = NaN;
        s.el.pause();
        s.el.removeAttribute("src");
        s.el.load();
      });
    }

    return {
      // url(src) gives the address of a source
      open: function (list, url) {
        unload();
        urlOf = url;
        opened = false;
        at = 0;
        clips = list.map(function (c) { return Object.assign({}, c); });
        layout();
        seek(0, true);
      },
      // the clips changed (the Maker): carry on from this time
      update: function (list, time) {
        this.pause();
        clips = list.map(function (c) { return Object.assign({}, c); });
        layout();
        other.target = NaN;
        seek(time);
      },
      unload: unload,
      play: function () {
        if (!clips.length) return Promise.resolve();
        if (finished || (isFinite(total) && this.currentTime >= total - 0.01)) seek(0);
        if (!want) {
          want = true;
          emit("play");
        }
        return moving ? Promise.resolve() : run();
      },
      pause: function () {
        act.el.pause();
        if (!want) return;
        want = false;
        emit("pause");
      },
      get currentTime() {
        if (!clips.length) return 0;
        if (moving) return moving.time;
        if (finished && isFinite(total)) return total;
        return starts[at] + Math.max(0, Math.min(act.el.currentTime - clips[at].in, end(at) - clips[at].in));
      },
      set currentTime(t) { seek(t); },
      get duration() { return total; },
      get paused() { return !want; },
      get seeking() { return !!moving; },
      get readyState() { return moving ? 1 : act.el.readyState; },
      get videoWidth() { return act.el.videoWidth; },
      get videoHeight() { return act.el.videoHeight; },
      get volume() { return first.volume; },
      set volume(x) { first.volume = second.volume = x; emit("volumechange"); },
      get muted() { return first.muted; },
      set muted(x) { first.muted = second.muted = x; emit("volumechange"); },
      addEventListener: bus.addEventListener.bind(bus),
      removeEventListener: bus.removeEventListener.bind(bus),
    };
  }

  // ------------------------------------------------------------------ playback engine

  // Watches the video, stops it at every interaction, shows it and carries out the answer.
  // o: { video, root, ctx: { manifest, asset(id) }, onState({active}), from, openSlides(presentation, done) }
  // "from": start watching from this time (the Maker tests from the middle of the video).
  function createEngine(o) {
    const video = o.video;
    const root = o.root;
    const ctx = o.ctx;
    let prev = isFinite(o.from) ? o.from : -1; // interactions with a time in (prev, now] are due
    let active = null;
    let queue = [];
    let tried = new Set();
    let busy = false;
    let dead = false;
    let raf = 0;
    let jumpPrev = null;
    const asked = new Set();
    const firstTry = new Set();
    // finished interactions: going back in the video does not ask them again,
    // until the file is opened again or watched again from the end screen
    const done = new Set();

    function sorted() {
      return ((ctx.manifest && ctx.manifest.interactions) || []).concat(o.openSlides ? middlePresentations(ctx.manifest) : [])
        .sort(function (a, b) { return a.time - b.time; });
    }
    const isSlides = function (it) { return ((ctx.manifest && ctx.manifest.presentations) || []).indexOf(it) >= 0; };
    // a stop placed on the very end of the video comes just before it, while the video still runs
    const due = function (it) { return isFinite(video.duration) ? Math.min(it.time, Math.max(0, video.duration - 0.1)) : it.time; };
    function notify() {
      if (o.onState) o.onState({ active: active });
    }
    function play() {
      const p = video.play();
      if (p && p.catch) p.catch(function () {});
    }

    function frame() {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      if (active || video.paused || video.seeking || video.readyState < 2) return;
      const now = video.currentTime;
      if (now < prev) {
        prev = now;
        return;
      }
      const hits = sorted().filter(function (it) { return due(it) > prev && due(it) <= now && !done.has(it); });
      prev = now;
      if (hits.length) {
        queue = hits;
        fire();
      }
    }

    function fire() {
      active = queue[0];
      tried = new Set();
      busy = false;
      video.pause();
      // show exactly the frame the interaction was placed on
      if (Math.abs(video.currentTime - due(active)) > 0.04) {
        try { video.currentTime = due(active); } catch (e) {}
      }
      notify();
      if (isSlides(active)) {
        const it = active;
        clear(root);
        o.openSlides(it, function () { if (!dead && active === it) finish("continue"); });
        return;
      }
      show();
    }

    function show() {
      renderInteraction(root, active, {
        ctx: ctx,
        tried: tried,
        onAnswer: answer,
        onContinue: function () { if (!busy) finish("continue"); },
      });
    }

    async function answer(i) {
      const it = active;
      const a = it && it.answers && it.answers[i];
      if (!a || busy || tried.has(i)) return;
      busy = true;
      const ok = !!a.correct;
      if (!asked.has(it.id)) {
        asked.add(it.id);
        if (ok) firstTry.add(it.id);
      }
      await showFeedback(root, ok ? "correct" : "wrong", ctx);
      busy = false;
      if (dead || active !== it) return;
      let action = a.action && a.action !== "auto" ? a.action : ok ? "continue" : "retry";
      if (action === "goto" && !isFinite(a.gotoTime)) action = "continue";
      if (action === "retry") {
        tried.add(i);
        if (tried.size >= it.answers.length) return finish("continue");
        return show();
      }
      finish(action, a.gotoTime);
    }

    function finish(action, t) {
      clear(root);
      const finished = queue.shift();
      // an answer that sends the viewer back leaves the question open, to be asked again
      if (finished && action !== "goto") done.add(finished);
      if (action === "goto") {
        t = Math.max(0, Math.min(Number(t) || 0, isFinite(video.duration) ? video.duration : Infinity));
        queue = [];
        active = null;
        jumpPrev = t - 0.0005; // so an interaction placed exactly on the target still fires
        prev = jumpPrev;
        notify();
        video.currentTime = t;
        play();
        return;
      }
      if (queue.length) return fire();
      active = null;
      notify();
      play();
    }

    function onSeeked() {
      if (jumpPrev != null) {
        prev = jumpPrev;
        jumpPrev = null;
      } else if (!active) {
        prev = video.currentTime; // the viewer moved: only what comes later is due
      }
    }

    function onKey(e) {
      if (!active || busy || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (isSlides(active)) return;
      if (active.type === "card") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          finish("continue");
        }
        return;
      }
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= (active.answers || []).length) {
        e.preventDefault();
        answer(n - 1);
      }
    }

    video.addEventListener("seeked", onSeeked);
    global.addEventListener("keydown", onKey, true);
    raf = requestAnimationFrame(frame);

    return {
      isActive: function () { return !!active; },
      score: function () {
        const questions = ((ctx.manifest && ctx.manifest.interactions) || []).filter(function (it) { return it.type !== "card"; });
        return { total: questions.length, answered: asked.size, firstTry: firstTry.size };
      },
      restart: function () {
        clear(root);
        active = null;
        queue = [];
        asked.clear();
        firstTry.clear();
        done.clear();
        jumpPrev = -1;
        prev = -1;
        notify();
      },
      destroy: function () {
        dead = true;
        cancelAnimationFrame(raf);
        video.removeEventListener("seeked", onSeeked);
        global.removeEventListener("keydown", onKey, true);
        clear(root);
        active = null;
        notify();
      },
    };
  }

  const api = {
    MAGIC: MAGIC,
    DEFAULT_THEME: DEFAULT_THEME,
    DEFAULT_FEEDBACK: DEFAULT_FEEDBACK,
    plan: plan,
    pack: pack,
    pathFile: pathFile,
    toBlob: toBlob,
    open: open,
    isMp4int: isMp4int,
    el: typeof document !== "undefined" ? el : null,
    fmtTime: fmtTime,
    styleFor: styleFor,
    feedbackFor: feedbackFor,
    loadFonts: loadFonts,
    clear: clear,
    renderInteraction: renderInteraction,
    showFeedback: showFeedback,
    playSound: playSound,
    createEngine: createEngine,
    presentationLink: presentationLink,
    presentationsOf: presentationsOf,
    middlePresentations: middlePresentations,
    clipsOf: clipsOf,
    createTimeline: createTimeline,
    showPresentations: showPresentations,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.MP4INT = api;
})(typeof window !== "undefined" ? window : globalThis);
