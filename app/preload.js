// The bridge between the page and the computer's files. Only what the two programs need.
const { contextBridge, ipcRenderer, webUtils } = require("electron");
const fs = require("fs");
const { pathToFileURL } = require("url");

const arg = (name) => {
  const a = process.argv.find((x) => x.startsWith("--mp4int-" + name + "="));
  return a ? a.slice(name.length + 10) : "";
};

contextBridge.exposeInMainWorld("mp4intApp", {
  mode: arg("mode"),
  defaultLang: arg("lang") || null,
  startPath: decodeURIComponent(arg("start")) || null,
  // the real path of a file the user picked or dropped
  pathFor: (file) => {
    try { return webUtils.getPathForFile(file) || null; } catch (e) { return null; }
  },
  stat: async (path) => (await fs.promises.stat(path)).size,
  read: async (path, start, length) => {
    const handle = await fs.promises.open(path, "r");
    try {
      const buffer = new Uint8Array(length);
      let got = 0;
      while (got < length) {
        const r = await handle.read(buffer, got, length - got, start + got);
        if (!r.bytesRead) break;
        got += r.bytesRead;
      }
      return buffer.buffer.slice(0, got);
    } finally {
      await handle.close();
    }
  },
  fileURL: (path) => pathToFileURL(path).href,
  // the address of a video that sits inside another file (a clip in a .mp4int)
  rangeURL: (path, start, length, type) => "mp4int://clip/?" + new URLSearchParams({ path, start, length, type: type || "video/mp4" }),
  pickSave: (defaultName) => ipcRenderer.invoke("pick-save", defaultName),
  save: (target, parts) => ipcRenderer.invoke("save", target, parts),
  showFile: (name, bytes) => ipcRenderer.invoke("show-file", name, bytes),
  webSignOut: () => ipcRenderer.invoke("web-sign-out"),
  onProgress: (callback) => ipcRenderer.on("save-progress", (e, fraction) => callback(fraction)),
  onOpenPath: (callback) => ipcRenderer.on("open-path", (e, path) => callback(path)),
});
