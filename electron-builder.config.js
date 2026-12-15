// Packaging for the desktop programs.
//   MP4INT_MODE=player (default) or maker chooses which program is packaged.
// Windows: one installer that installs the Player and adds shortcuts for the Maker
// (the same program started with --maker). macOS and Linux: one package per program.
const mode = process.env.MP4INT_MODE === "maker" ? "maker" : "player";
const Name = mode === "maker" ? "Maker" : "Player";

module.exports = {
  appId: "com.eitan042.interactivemp4." + mode,
  productName: "Interactive MP4 " + Name,
  electronVersion: "33.4.11",
  asar: false, // the app is a handful of small files; the installer script points at the icons
  directories: { app: "app", output: "dist", buildResources: "build" },
  fileAssociations: mode === "player"
    ? [{ ext: "mp4int", name: "Interactive MP4", description: "Interactive MP4 video", role: "Viewer", icon: "build/player.ico" }]
    : [],
  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "app/" + mode + ".ico",
    artifactName: "Interactive-MP4-Setup-${version}-windows.${ext}",
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "Interactive MP4 Player",
    include: "build/installer.nsh",
  },
  mac: {
    target: [{ target: "dmg", arch: ["arm64", "x64"] }],
    icon: "build/" + mode + ".png",
    category: "public.app-category.video",
    identity: "-", // ad-hoc signature: no Apple developer certificate
    artifactName: "Interactive-MP4-" + Name + "-${version}-mac-${arch}.${ext}",
  },
  linux: {
    target: ["AppImage", "deb"],
    icon: "build/" + mode + ".png",
    category: "AudioVideo",
    executableName: "interactive-mp4-" + mode,
    maintainer: "eitan_042 studios <eitan042YT@users.noreply.github.com>",
    artifactName: "Interactive-MP4-" + Name + "-${version}-linux-${arch}.${ext}",
  },
};
