// Builds the two programs into single, self-contained HTML files:
//   - "Interactive MP4 Player.html" / "Interactive MP4 Maker.html": open in any browser, no installation
//   - app/player.html / app/maker.html: the same pages, used by the desktop apps
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "src");
const read = (f) => fs.readFileSync(path.join(src, f), "utf8");

function build(page, outs) {
  let html = read(page);
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => "<style>\n" + read(f) + "\n</style>");
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => "<script>\n" + read(f) + "\n</" + "script>");
  for (const out of outs) fs.writeFileSync(path.join(__dirname, out), html);
  console.log(outs[0], (html.length / 1024).toFixed(0) + " KB");
}

build("player.html", ["Interactive MP4 Player.html", "app/player.html"]);
build("maker.html", ["Interactive MP4 Maker.html", "app/maker.html"]);
