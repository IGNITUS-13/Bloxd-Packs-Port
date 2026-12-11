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
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, x, y, w, h, 0, 0, w, h);
    return c;
  }

  function extractFromWidgets(c) {
    const sx = c.width / 256;
    const sy = c.height / 256;
    const hotbar = crop(c, 0, 0, Math.round(182 * sx), Math.round(22 * sy));
    const selected = crop(c, 0, Math.round(22 * sy), Math.round(24 * sx), Math.round(24 * sy));
    const slotW = Math.round(20 * sx);
    const slotH = Math.round(20 * sy);
    const slot = crop(c, Math.round(1 * sx), Math.round(1 * sy), slotW, slotH);
    return { hotbar, selected, slot };
  }

  function extractCrosshair(c) {
    if (c.width <= 32 && c.height <= 32) return c;
    const sx = c.width / 256;
    const size = Math.max(9, Math.round(15 * sx));
    return crop(c, 0, 0, size, size);
  }

  async function scanZip(zip) {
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
          crosshairCanvas = extractCrosshair(canvas);
        } else if (kind === "crosshair") {
          crosshairCanvas = canvas;
        } else if (kind === "hotbar_full") {
          widgetsCanvas = canvas;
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

  function canvasToDataUrl(canvas) {
    return canvas.toDataURL("image/png");
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png fail"))), "image/png");
    });
  }

  function buildCss(urls) {
    const lines = [];
    lines.push("/* Ported GUI CSS — images as data URLs. If Bloxd blocks them, upload css/gui/*.png to iili.io and replace urls. */");
    lines.push("");
    lines.push(".BottomScreenStatBarList {");
    lines.push("    width: 41rem !important;");
    lines.push("}");
    lines.push("");
    lines.push(".HotBar {");
    lines.push("    display: flex !important;");
    lines.push("    align-items: center !important;");
    lines.push("}");
    lines.push("");
    if (urls.selected) {
      lines.push(".InvenItem.Selected {");
      lines.push("    background-image: url(" + urls.selected + ") !important;");
      lines.push("    background-repeat: no-repeat !important;");
      lines.push("    image-rendering: pixelated !important;");
      lines.push("    background-position: center !important;");
      lines.push("    background-size: cover !important;");
      lines.push("    background-color: #00000000 !important;");
      lines.push("    outline: 0px solid #00000000 !important;");
      lines.push("    border: 0px solid #00000000 !important;");
      lines.push("}");
      lines.push("");
    }
    if (urls.slot) {
      lines.push(".HotBarItem {");
      lines.push("    background-image: url(" + urls.slot + ") !important;");
      lines.push("    background-repeat: no-repeat !important;");
      lines.push("    background-position: center !important;");
      lines.push("    background-color: #00000000 !important;");
      lines.push("    border: 0.25rem solid #00000000 !important;");
      lines.push("    border-radius: 0 !important;");
      lines.push("    image-rendering: pixelated !important;");
      lines.push("    background-size: cover !important;");
      lines.push("    outline: 0px solid #000 !important;");
      lines.push("    opacity: 0.75 !important;");
      lines.push("}");
      lines.push("");
    }
    lines.push(".HotbarItemNumber {");
    lines.push("    font-size: 0rem !important;");
    lines.push("    top: 0rem !important;");
    lines.push("    width: 0% !important;");
    lines.push("    height: 0% !important;");
    lines.push("}");
    lines.push("");
    if (urls.crosshair) {
      lines.push("/* Crosshair */");
      lines.push(".CrossHair, .Crosshair, #crosshair, .crosshair {");
      lines.push("    background-image: url(" + urls.crosshair + ") !important;");
      lines.push("    background-repeat: no-repeat !important;");
      lines.push("    background-position: center !important;");
      lines.push("    background-size: contain !important;");
      lines.push("    image-rendering: pixelated !important;");
      lines.push("}");
      lines.push("");
    }
    return lines.join("\n");
  }

  async function injectGui(zip) {
    if (!hotbarSlotCanvas && !hotbarSelectedCanvas && !crosshairCanvas && widgetsCanvas) {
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

    if (!hotbarSlotCanvas && !hotbarSelectedCanvas && !crosshairCanvas) return 0;

    const urls = {};
    zip.folder("css");
    zip.folder("css/gui");

    if (hotbarSelectedCanvas) {
      zip.file("css/gui/hotbar_selected.png", await canvasToBlob(hotbarSelectedCanvas));
      urls.selected = canvasToDataUrl(hotbarSelectedCanvas);
    }
    if (hotbarSlotCanvas) {
      zip.file("css/gui/hotbar_slot.png", await canvasToBlob(hotbarSlotCanvas));
      urls.slot = canvasToDataUrl(hotbarSlotCanvas);
    }
    if (crosshairCanvas) {
      zip.file("css/gui/crosshair.png", await canvasToBlob(crosshairCanvas));
      urls.crosshair = canvasToDataUrl(crosshairCanvas);
    }

    zip.file("css/Hotbar.css", buildCss(urls));
    return 1;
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
      try {
        await scanZip(z);
      } catch (e) {
        console.warn("gui scan", e);
      }
      return z;
    };

    const origGen = JSZip.prototype.generateAsync;
    JSZip.prototype.generateAsync = async function (options) {
      try {
        await injectGui(this);
      } catch (e) {
        console.warn("gui inject", e);
      }
      return origGen.call(this, options);
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
