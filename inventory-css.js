(function () {
  let widgetsCanvas = null;
  let iconsCanvas = null;
  let crosshairCanvas = null;
  let hotbarSlotCanvas = null;
  let hotbarSelectedCanvas = null;

  function normPath(name) {
    return name.replace(/\\/g, "/").toLowerCase();
  }

  function isGuiTexture(name) {
    const n = normPath(name);
    if (!/\.(png|jpe?g|webp)$/.test(n)) return null;
    const leaf = n.split("/").pop();
    if (leaf === "widgets.png" || n.endsWith("/gui/widgets.png")) return "widgets";
    if (leaf === "icons.png" || n.endsWith("/gui/icons.png")) return "icons";
    if (leaf === "crosshair.png" || leaf === "cross_hair.png") return "crosshair";
    if (leaf === "hotbar.png" || leaf === "hud_hotbar.png") return "hotbar_full";
    if (leaf === "hotbar_selection.png" || leaf === "hotbar_selected.png") return "hotbar_selected";
    if (leaf === "hotbar_slot.png" || leaf === "slot.png") return "hotbar_slot";
    return null;
  }

  async function blobToCanvas(blob) {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    return c;
  }

  function crop(src, x, y, w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    return c;
  }

  function extractFromWidgets(c) {
    const sx = c.width / 256;
    const sy = c.height / 256;
    const selected = crop(c, 0, Math.round(22 * sy), Math.round(24 * sx), Math.round(24 * sy));
    const slot = crop(c, Math.round(1 * sx), Math.round(1 * sy), Math.round(20 * sx), Math.round(20 * sy));
    return { selected, slot };
  }

  function extractCrosshair(c) {
    if (c.width <= 32 && c.height <= 32) return c;
    const sx = c.width / 256;
    const size = Math.max(9, Math.round(16 * sx));
    return crop(c, 0, 0, size, size);
  }

  async function scanZip(zip) {
    widgetsCanvas = iconsCanvas = crosshairCanvas = null;
    hotbarSlotCanvas = hotbarSelectedCanvas = null;
    const files = Object.values(zip.files || {}).filter((f) => !f.dir);
    for (const f of files) {
      const kind = isGuiTexture(f.name);
      if (!kind) continue;
      try {
        const canvas = await blobToCanvas(await f.async("blob"));
        if (kind === "widgets") {
          widgetsCanvas = canvas;
          const parts = extractFromWidgets(canvas);
          hotbarSlotCanvas = parts.slot;
          hotbarSelectedCanvas = parts.selected;
        } else if (kind === "icons") {
          iconsCanvas = canvas;
          if (!crosshairCanvas) crosshairCanvas = extractCrosshair(canvas);
        } else if (kind === "crosshair") {
          crosshairCanvas = canvas;
        } else if (kind === "hotbar_selected") {
          hotbarSelectedCanvas = canvas;
        } else if (kind === "hotbar_slot") {
          hotbarSlotCanvas = canvas;
        }
      } catch (e) {
        console.warn("gui texture", f.name, e);
      }
    }
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png fail"))), "image/png");
    });
  }

  async function uploadImage(blob, filename) {
    try {
      const fd = new FormData();
      fd.append("reqtype", "fileupload");
      fd.append("fileToUpload", blob, filename || "image.png");
      const res = await fetch("https://catbox.moe/user/api.php", { method: "POST", body: fd });
      if (res.ok) {
        const text = (await res.text()).trim();
        if (/^https?:\/\//i.test(text)) return text;
        console.warn("catbox response", text);
      }
    } catch (e) {
      console.warn("catbox", e);
    }
    try {
      const fd = new FormData();
      fd.append("reqtype", "fileupload");
      fd.append("time", "72h");
      fd.append("fileToUpload", blob, filename || "image.png");
      const res = await fetch("https://litterbox.catbox.moe/resources/internals/api.php", {
        method: "POST",
        body: fd
      });
      if (res.ok) {
        const text = (await res.text()).trim();
        if (/^https?:\/\//i.test(text)) return text;
      }
    } catch (e) {
      console.warn("litterbox", e);
    }
    return null;
  }

  async function canvasToPublicUrl(canvas, filename) {
    const blob = await canvasToBlob(canvas);
    const url = await uploadImage(blob, filename);
    if (url) return { url, blob, embedded: false };
    return { url: canvas.toDataURL("image/png"), blob, embedded: true };
  }

  function buildHotbarCss(slotUrl, selectedUrl) {
    return [
      "/* Ported from Java widgets.png — URLs uploaded by Bloxd Packs Port */",
      "",
      ".HotBar {",
      "    display: flex !important;",
      "    align-items: center !important;",
      "}",
      "",
      ".InvenItem.Selected {",
      "    background-image: url(" + selectedUrl + ") !important;",
      "    background-repeat: no-repeat !important;",
      "    image-rendering: pixelated !important;",
      "    background-position: center !important;",
      "    background-size: cover !important;",
      "    background-color: transparent !important;",
      "    outline: none !important;",
      "    border: none !important;",
      "}",
      "",
      ".HotBarItem {",
      "    background-image: url(" + slotUrl + ") !important;",
      "    background-repeat: no-repeat !important;",
      "    background-position: center !important;",
      "    background-color: transparent !important;",
      "    border: none !important;",
      "    border-radius: 0 !important;",
      "    image-rendering: pixelated !important;",
      "    background-size: cover !important;",
      "    outline: none !important;",
      "}",
      "",
      ".InvenItem {",
      "    background-image: url(" + slotUrl + ") !important;",
      "    background-repeat: no-repeat !important;",
      "    background-position: center !important;",
      "    background-color: transparent !important;",
      "    border: none !important;",
      "    border-radius: 0 !important;",
      "    image-rendering: pixelated !important;",
      "    background-size: cover !important;",
      "    outline: none !important;",
      "}",
      "",
      ".HotbarItemNumber {",
      "    font-size: 0.9rem !important;",
      "}"
    ].join("\n");
  }

  function buildCrosshairCss(url) {
    return [
      "/* Ported from Java icons/crosshair — URL uploaded by Bloxd Packs Port */",
      "",
      ".Crosshair {",
      "    background-image: url(" + url + ") !important;",
      "    background-repeat: no-repeat !important;",
      "    background-position: center !important;",
      "    background-size: contain !important;",
      "    image-rendering: pixelated !important;",
      "    color: transparent !important;",
      "    text-shadow: none !important;",
      "}"
    ].join("\n");
  }

  function cssEnabled() {
    const el = document.getElementById("include-css");
    return !el || el.checked;
  }

  async function injectCssPack(zip) {
    if (!cssEnabled()) return 0;

    if (!hotbarSlotCanvas && !hotbarSelectedCanvas && widgetsCanvas) {
      try {
        const parts = extractFromWidgets(widgetsCanvas);
        if (!hotbarSlotCanvas) hotbarSlotCanvas = parts.slot;
        if (!hotbarSelectedCanvas) hotbarSelectedCanvas = parts.selected;
      } catch (_) {}
    }
    if (!crosshairCanvas && iconsCanvas) {
      try {
        crosshairCanvas = extractCrosshair(iconsCanvas);
      } catch (_) {}
    }

    if (!hotbarSlotCanvas && !hotbarSelectedCanvas && !crosshairCanvas) {
      try {
        const note = document.getElementById("report-note");
        if (note) {
          note.textContent = (note.textContent ? note.textContent + " " : "") +
            "No Java GUI textures found (widgets.png / icons.png) — CSS not generated.";
        }
      } catch (_) {}
      return 0;
    }

    zip.folder("css");
    zip.folder("css/gui");

    let anyEmbedded = false;
    let files = 0;

    if (hotbarSelectedCanvas || hotbarSlotCanvas) {
      let selectedUrl = null;
      let slotUrl = null;
      if (hotbarSelectedCanvas) {
        const r = await canvasToPublicUrl(hotbarSelectedCanvas, "hotbar_selected.png");
        zip.file("css/gui/hotbar_selected.png", r.blob);
        selectedUrl = r.url;
        if (r.embedded) anyEmbedded = true;
      }
      if (hotbarSlotCanvas) {
        const r = await canvasToPublicUrl(hotbarSlotCanvas, "hotbar_slot.png");
        zip.file("css/gui/hotbar_slot.png", r.blob);
        slotUrl = r.url;
        if (r.embedded) anyEmbedded = true;
      }
      if (!slotUrl && selectedUrl) slotUrl = selectedUrl;
      if (!selectedUrl && slotUrl) selectedUrl = slotUrl;
      if (slotUrl && selectedUrl) {
        zip.file("css/Hotbar.css", buildHotbarCss(slotUrl, selectedUrl));
        files++;
      }
    }

    if (crosshairCanvas) {
      const r = await canvasToPublicUrl(crosshairCanvas, "crosshair.png");
      zip.file("css/gui/crosshair.png", r.blob);
      if (r.embedded) anyEmbedded = true;
      zip.file("css/Crosshair.css", buildCrosshairCss(r.url));
      files++;
    }

    try {
      const note = document.getElementById("report-note");
      if (note) {
        const bits = [];
        if (files) bits.push("GUI CSS: " + files + " file(s) (Hotbar/Crosshair only).");
        if (anyEmbedded) bits.push("Upload blocked — embedded data URLs used (Bloxd may ignore them).");
        else if (files) bits.push("Images uploaded; HTTPS URLs written into CSS.");
        note.textContent = (note.textContent ? note.textContent + " " : "") + bits.join(" ");
      }
    } catch (_) {}

    return files;
  }

  function hook() {
    if (!window.JSZip) {
      setTimeout(hook, 30);
      return;
    }
    if (JSZip.__guiHooked) return;
    JSZip.__guiHooked = true;

    const origLoad = JSZip.loadAsync.bind(JSZip);
    JSZip.loadAsync = async function (data, opts) {
      const z = await origLoad(data, opts);
      try { await scanZip(z); } catch (e) { console.warn("gui scan", e); }
      return z;
    };

    const origGen = JSZip.prototype.generateAsync;
    JSZip.prototype.generateAsync = async function (options) {
      try { await injectCssPack(this); } catch (e) { console.warn("css inject", e); }
      return origGen.call(this, options);
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
