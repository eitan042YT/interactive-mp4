// Desktop shell for Interactive MP4 Maker and Interactive MP4 Player.
// One runtime, two programs: the mode comes from the name of the .exe that was started
// ("Interactive MP4 Maker.exe" / "Interactive MP4 Player.exe") or from --maker / --player.
const { app, BrowserWindow, dialog, ipcMain, protocol, session, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const exeName = path.basename(process.execPath).toLowerCase();
const MODE = process.argv.includes("--maker") || (exeName.includes("maker") && !process.argv.includes("--player")) ? "maker" : "player";
const TITLE = MODE === "maker" ? "Interactive MP4 Maker" : "Interactive MP4 Player";

app.setName(TITLE);
app.setAppUserModelId("InteractiveMP4." + MODE); // its own button on the taskbar
// keep the two programs' settings apart, so they can run side by side
app.setPath("userData", path.join(app.getPath("appData"), "Interactive MP4", MODE));
// a video opened by double-clicking a file should start playing right away
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

// mp4int://clip/?path&start&length plays a video that sits inside a .mp4int file, without copying
// it out. Only the program's own window can use it: presentations run in another session.
protocol.registerSchemesAsPrivileged([{ scheme: "mp4int", privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

async function serveClip(request) {
  const q = new URL(request.url).searchParams;
  const start = Number(q.get("start")), length = Number(q.get("length"));
  if (!q.get("path") || !(start >= 0) || !(length > 0)) return new Response(null, { status: 400 });
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  let from = 0, to = length - 1;
  if (m && m[1]) {
    from = Number(m[1]);
    if (m[2]) to = Math.min(to, Number(m[2]));
  } else if (m && m[2]) from = Math.max(0, length - Number(m[2]));
  if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + length } });
  let handle;
  try { handle = await fs.promises.open(q.get("path"), "r"); } catch (e) { return new Response(null, { status: 404 }); }
  let at = from;
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const chunk = new Uint8Array(Math.min(1 << 20, to - at + 1));
        const n = chunk.length ? (await handle.read(chunk, 0, chunk.length, start + at)).bytesRead : 0;
        if (n) {
          at += n;
          controller.enqueue(chunk.subarray(0, n));
        }
        if (!n || at > to) {
          await handle.close();
          controller.close();
        }
      } catch (e) {
        handle.close().catch(() => {});
        controller.error(e);
      }
    },
    cancel() { return handle.close().catch(() => {}); },
  }, { highWaterMark: 1 });
  const headers = { "Content-Type": q.get("type"), "Accept-Ranges": "bytes", "Content-Length": String(to - from + 1) };
  if (m) headers["Content-Range"] = "bytes " + from + "-" + to + "/" + length;
  return new Response(body, { status: m ? 206 : 200, headers });
}

// the file to open, when the program was started with one ("Open with", double-click)
function fileArg(argv) {
  for (const a of argv.slice(1)) {
    if (a.startsWith("-")) continue;
    try {
      if (fs.statSync(a).isFile() && !/\.(exe|js|asar)$/i.test(a)) return path.resolve(a);
    } catch (e) { /* not a file */ }
  }
  return null;
}

let win = null;
// this computer's default interface language: one line (he, en, ar, es, fr, ru) in
// <appData>/Interactive MP4/language.txt; without the file the programs start in English
function defaultLang() {
  try { return fs.readFileSync(path.join(app.getPath("appData"), "Interactive MP4", "language.txt"), "utf8").trim().slice(0, 5); } catch (e) { return ""; }
}
const he = () => defaultLang() === "he" || app.getLocale().toLowerCase().startsWith("he");

// macOS hands over a double-clicked file with an event, not on the command line
let macFile = null;
app.on("open-file", (e, file) => {
  e.preventDefault();
  macFile = file;
  if (win && !win.webContents.isLoading()) win.webContents.send("open-path", file);
});

function createWindow() {
  win = new BrowserWindow({
    width: MODE === "maker" ? 1440 : 1280,
    height: MODE === "maker" ? 880 : 780,
    minWidth: 820,
    minHeight: 520,
    title: TITLE,
    backgroundColor: "#0a0c1a",
    icon: path.join(__dirname, MODE + (process.platform === "win32" ? ".ico" : ".png")),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true, // live presentations after the video (see the guards below)
      sandbox: false, // the preload reads video files from disk
      additionalArguments: ["--mp4int-mode=" + MODE, "--mp4int-lang=" + defaultLang(), "--mp4int-start=" + encodeURIComponent(macFile || fileArg(process.argv) || "")],
    },
  });
  win.setMenu(null);
  win.once("ready-to-show", () => win.show());
  win.loadFile(path.join(__dirname, MODE + ".html"));
  // nothing in these programs needs to open web pages inside the window
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F12") win.webContents.toggleDevTools();
  });
  // A presentation is a web page from a link in the file, so it gets no access to the computer:
  // only https, its own storage, no preload, no permissions.
  win.webContents.on("will-attach-webview", (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false;
    prefs.nodeIntegrationInSubFrames = false;
    prefs.contextIsolation = true;
    prefs.sandbox = true;
    prefs.webSecurity = true;
    if (!/^https:\/\//i.test(params.src || "")) e.preventDefault();
  });
  win.webContents.on("did-attach-webview", (e, guest) => {
    const isWeb = guest.session === session.fromPartition("persist:web");
    guest.setWindowOpenHandler(({ url }) => {
      // a web page may open a sign-in window ("continue with Google"): it stays in the same session,
      // with the same limits as the page itself. Anything else opens in the real browser.
      if (isWeb && /^https:\/\//i.test(url)) {
        return { action: "allow", overrideBrowserWindowOptions: { parent: win, width: 520, height: 700, autoHideMenuBar: true, title: TITLE,
          webPreferences: { partition: "persist:web", sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } } };
      }
      if (/^https?:/i.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });
    guest.on("did-create-window", (child) => {
      child.setMenu(null);
      child.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      child.webContents.on("will-navigate", (ev, url) => { if (!/^https:\/\//i.test(url)) ev.preventDefault(); });
    });
    guest.on("will-navigate", (ev, url) => { if (!/^https:\/\//i.test(url)) ev.preventDefault(); });
    // F11 and Esc work while the presentation has the keyboard
    guest.on("before-input-event", (ev, input) => {
      if (input.type !== "keyDown" || input.isAutoRepeat || (input.key !== "F11" && input.key !== "Escape")) return;
      ev.preventDefault();
      if (win) win.webContents.executeJavaScript("window.__slidesKey && window.__slidesKey(" + JSON.stringify(input.key) + ")", true).catch(() => {});
    });
  });
  // the Maker asks before closing with unsaved changes
  win.webContents.on("will-prevent-unload", (e) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: "question",
      buttons: he() ? ["לצאת בלי לשמור", "ביטול"] : ["Leave without saving", "Cancel"],
      defaultId: 1,
      cancelId: 1,
      title: TITLE,
      message: he() ? "יש שינויים שלא נשמרו" : "There are unsaved changes",
      detail: he() ? "אם תצאו עכשיו, השינויים האחרונים יאבדו." : "If you leave now, your latest changes will be lost.",
    });
    if (choice === 0) e.preventDefault(); // let the window close
  });
  win.on("closed", () => { win = null; });
}

app.whenReady().then(() => {
  // "fonts on this computer" in the Maker, and full screen in the Player
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
    callback(["local-fonts", "fullscreen", "media"].includes(permission));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission) => ["local-fonts", "fullscreen", "media"].includes(permission));
  const slides = session.fromPartition("slides"); // the presentations' own session, not kept on disk
  slides.setPermissionRequestHandler((wc, permission, callback) => callback(false));
  slides.setPermissionCheckHandler(() => false);
  // web pages (a quiz site...): the sign-in is kept on this computer; still no access to the computer.
  // Sign-in pages refuse programs they do not know, so the page sees an ordinary Chrome.
  const web = session.fromPartition("persist:web");
  web.setPermissionRequestHandler((wc, permission, callback) => callback(permission === "fullscreen"));
  web.setPermissionCheckHandler((wc, permission) => permission === "fullscreen");
  web.setUserAgent(web.getUserAgent().replace(/\s(?!Chrome\/|Safari\/|AppleWebKit\/)[\w.-]+\/[\w.]+/g, ""));
  session.defaultSession.protocol.handle("mp4int", serveClip);
  createWindow();
});
app.on("window-all-closed", () => app.quit());

// ---------------------------------------------------------------- file services for the window

ipcMain.handle("pick-save", async (event, defaultName) => {
  const r = await dialog.showSaveDialog(win, {
    title: he() ? "שמירת סרטון אינטראקטיבי" : "Save interactive video",
    defaultPath: path.join(app.getPath("videos"), defaultName || "video.mp4int"),
    filters: [{ name: "Interactive MP4", extensions: ["mp4int"] }],
  });
  return r.canceled ? null : r.filePath;
});

// Runs a PowerPoint file from the .mp4int as a slide show. Only .pptx / .ppsx without macros.
// Returns "show" (slide show), "open" (opened in another program), "none" or "macros".
const SLIDES_DIR = path.join(app.getPath("temp"), "interactive-mp4-slides");
fs.rm(SLIDES_DIR, { recursive: true, force: true }, () => {}); // copies left from earlier runs

function findPowerPoint() {
  if (process.platform !== "win32") return null;
  for (const base of [process.env.ProgramW6432, process.env.ProgramFiles, process.env["ProgramFiles(x86)"]]) {
    for (const dir of ["root\\Office16", "Office16", "root\\Office15", "Office15", "Office14"]) {
      const exe = base && path.join(base, "Microsoft Office", dir, "POWERPNT.EXE");
      if (exe && fs.existsSync(exe)) return exe;
    }
  }
  return null;
}

// starts a program without waiting for it to close; false if it could not start
function launch(exe, args) {
  return new Promise((resolve) => {
    const child = spawn(exe, args, { detached: true, stdio: "ignore" });
    child.once("error", () => resolve(false));
    child.once("spawn", () => { child.unref(); resolve(true); });
  });
}

// Forgets every sign-in kept for web pages (cookies, storage, cache): the accounts are removed from this computer.
ipcMain.handle("web-sign-out", async () => {
  const web = session.fromPartition("persist:web");
  await web.clearStorageData();
  await web.clearCache();
  return true;
});

ipcMain.handle("show-file", async (event, name, bytes) => {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ext = path.extname(String(name)).toLowerCase();
  if (![".pptx", ".ppsx"].includes(ext) || data.length < 4 || data.readUInt32BE(0) !== 0x504b0304) throw new Error("not a PowerPoint file");
  if (data.includes("vbaProject.bin")) return "macros";
  await fs.promises.mkdir(SLIDES_DIR, { recursive: true });
  const dir = await fs.promises.mkdtemp(path.join(SLIDES_DIR, "s"));
  const base = path.basename(String(name), path.extname(String(name))).replace(/[^\p{L}\p{N} _-]/gu, "_").slice(0, 80) || "slides";
  const file = path.join(dir, base + ext);
  await fs.promises.writeFile(file, data);
  const powerpoint = findPowerPoint();
  if (powerpoint && await launch(powerpoint, ["/S", file])) return "show";
  if (process.platform === "linux" && await launch("soffice", ["--show", file])) return "show";
  return (await shell.openPath(file)) ? "none" : "open";
});

// Writes the .mp4int from its parts. A part is either bytes or a range of a file on disk,
// so the video goes from disk to disk without ever being loaded into memory and without
// being re-encoded. The file is written under a temporary name and renamed at the end,
// which makes saving over the file that is currently open safe.
ipcMain.handle("save", async (event, target, parts) => {
  const tmp = target + ".saving";
  const total = parts.reduce((n, p) => n + (p.bytes ? p.bytes.length : p.length), 0);
  let done = 0;
  let last = 0;
  const out = fs.createWriteStream(tmp);
  const write = (chunk) => new Promise((resolve, reject) => out.write(chunk, (e) => (e ? reject(e) : resolve())));
  const tick = (n) => {
    done += n;
    if (Date.now() - last > 60) {
      last = Date.now();
      if (!event.sender.isDestroyed()) event.sender.send("save-progress", total ? done / total : 1);
    }
  };
  try {
    for (const p of parts) {
      if (p.bytes) {
        await write(Buffer.from(p.bytes.buffer, p.bytes.byteOffset, p.bytes.byteLength));
        tick(p.bytes.length);
      } else if (p.length > 0) {
        const input = fs.createReadStream(p.path, { start: p.start, end: p.start + p.length - 1, highWaterMark: 4 << 20 });
        for await (const chunk of input) {
          await write(chunk);
          tick(chunk.length);
        }
      }
    }
    await new Promise((resolve, reject) => out.end((e) => (e ? reject(e) : resolve())));
    await fs.promises.rename(tmp, target);
  } catch (e) {
    out.destroy();
    await fs.promises.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
  return true;
});
