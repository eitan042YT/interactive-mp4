// Command-line packer: node mp4int-pack.js <video> <project.json> <out.mp4int>
// project.json is a manifest (title, theme, feedback, interactions, fonts) whose "assets"
// map gives a file path for every asset id:  "assets": { "a1": "pictures/torah.png" }
// Paths are relative to the project file. The video is copied as it is, never re-encoded.
const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const { pipeline } = require("stream/promises");
const MP4INT = require("../src/core.js");

const TYPES = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4",
  ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2" };
const typeOf = (f) => TYPES[path.extname(f).slice(1).toLowerCase()] || "application/octet-stream";

async function main() {
  const [videoPath, projectPath, outPath] = process.argv.slice(2);
  if (!videoPath || !projectPath || !outPath) {
    console.error("usage: node mp4int-pack.js <video> <project.json> <out.mp4int>");
    process.exit(1);
  }
  const project = JSON.parse(fs.readFileSync(projectPath, "utf8"));
  const base = path.dirname(path.resolve(projectPath));
  const video = await fs.openAsBlob(videoPath);
  const blobs = {};
  const assets = {};
  for (const [id, file] of Object.entries(project.assets || {})) {
    const full = path.resolve(base, file);
    blobs[id] = await fs.openAsBlob(full);
    assets[id] = { name: path.basename(full), type: typeOf(full) };
  }
  project.assets = assets;
  project.video = Object.assign({ name: path.basename(videoPath), type: typeOf(videoPath) }, project.video);
  const out = MP4INT.pack(video, project, blobs);
  await pipeline(Readable.fromWeb(out.stream()), fs.createWriteStream(outPath));

  // read it back and check it
  const check = await MP4INT.open(await fs.openAsBlob(outPath));
  if (check.video.size !== video.size) throw new Error("video size mismatch after packing");
  console.log("written", outPath, (fs.statSync(outPath).size / 1048576).toFixed(1) + " MB,",
    check.manifest.interactions.length, "interactions,", Object.keys(check.assets).length, "assets");
}
main().catch((e) => { console.error(e); process.exit(1); });
