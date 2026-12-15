// Installs the two desktop programs for the current user:
//   node install.js [path to an Electron "dist" folder]
// Copies the Electron runtime and the app into %LOCALAPPDATA%\Programs\Interactive MP4
// (outside OneDrive, so the program files are not synced to the cloud).
const fs = require("fs");
const path = require("path");

const runtime = process.argv[2] || path.join(process.env.USERPROFILE, "Documents", "042 ui", "node_modules", "electron", "dist");
const target = path.join(process.env.LOCALAPPDATA, "Programs", "Interactive MP4");
const player = path.join(target, "Interactive MP4 Player.exe");
const maker = path.join(target, "Interactive MP4 Maker.exe");

if (!fs.existsSync(path.join(runtime, "electron.exe")) && !fs.existsSync(player)) {
  console.error("Electron runtime not found at", runtime);
  process.exit(1);
}
if (!fs.existsSync(player)) {
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(runtime, target, { recursive: true });
  fs.renameSync(path.join(target, "electron.exe"), player);
  fs.rmSync(path.join(target, "resources", "default_app.asar"), { force: true });
  console.log("runtime copied");
}
// the Maker is the same program under a second name (a hard link: no extra disk space)
if (!fs.existsSync(maker)) fs.linkSync(player, maker);

const appDir = path.join(target, "resources", "app");
fs.rmSync(appDir, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, "app"), appDir, { recursive: true });
console.log("installed to", target);
console.log(fs.readdirSync(appDir).join(", "));
