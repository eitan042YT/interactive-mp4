// Interface languages. The programs are written in Hebrew; this layer shows them in the
// chosen language (English by default) by translating the interface text as it appears.
(function () {
  "use strict";
  const DATA = window.MP4INT_I18N;
  const RTL = { he: true, ar: true };
  let lang = "en";
  try { lang = localStorage.getItem("mp4int-lang") || (window.mp4intApp && window.mp4intApp.defaultLang) || "en"; } catch (e) { /* private mode */ }
  if (!DATA.names[lang]) lang = "en";
  const dict = DATA.dict[lang] || null;
  const patterns = dict ? DATA.patterns.map(function (p, i) { return [new RegExp(p, "g"), DATA.patternText[lang][i]]; }) : [];
  const HEBREW = /[֐-׿]/;

  // Hebrew interface text -> the chosen language (unknown text comes back unchanged)
  function T(text) {
    if (!dict || typeof text !== "string" || !HEBREW.test(text)) return text;
    const core = text.trim();
    if (Object.prototype.hasOwnProperty.call(dict, core)) return text.replace(core, dict[core]);
    let out = text;
    for (const p of patterns) out = out.replace(p[0], p[1]);
    return out;
  }
  window.T = T;
  window.MP4INT_LANG = lang;

  const ATTRS = ["title", "placeholder", "aria-label", "label"];
  function translateNode(node) {
    if (node.nodeType === 3) {
      const v = node.nodeValue;
      const t = T(v);
      if (t !== v) node.nodeValue = t;
      return;
    }
    if (node.nodeType !== 1) return;
    for (const a of ATTRS) {
      const v = node.getAttribute(a);
      if (v) { const t = T(v); if (t !== v) node.setAttribute(a, t); }
    }
    for (let c = node.firstChild; c; c = c.nextSibling) translateNode(c);
  }

  function languageMenu() {
    const select = document.createElement("select");
    select.id = "langSelect";
    select.className = "btn";
    select.title = "Language";
    select.style.cssText = "padding-inline:8px;cursor:pointer;max-width:120px";
    for (const code of Object.keys(DATA.names)) {
      const o = document.createElement("option");
      o.value = code;
      o.textContent = DATA.names[code];
      o.selected = code === lang;
      o.style.color = "#000";
      select.append(o);
    }
    select.addEventListener("change", function () {
      try { localStorage.setItem("mp4int-lang", select.value); } catch (e) { /* ignore */ }
      location.reload();
    });
    const anchor = document.getElementById("openBtn");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(select, anchor);
  }

  function start() {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL[lang] ? "rtl" : "ltr";
    languageMenu();
    if (!dict) return;
    translateNode(document.body);
    new MutationObserver(function (list) {
      for (const m of list) {
        if (m.type === "characterData") translateNode(m.target);
        else if (m.type === "attributes") translateNode(m.target);
        else m.addedNodes.forEach(translateNode);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    const ask = window.confirm;
    window.confirm = function (message) { return ask.call(window, T(message)); };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
