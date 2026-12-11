(function () {
  const TEMPLATE_NAMES = [
    "AuraBar.css", "Background.css", "Crosshair.css", "DragonBar.css",
    "HealthBar.css", "Hotbar.css", "IconHelper.css", "Logo.css",
    "OldGUI.css", "Optimizer.css", "Profile.css", "SocialBar.css", "Title.css"
  ];
  let STATIC_CSS = null;
  let widgetsCanvas = null;
  let iconsCanvas = null;
  let crosshairCanvas = null;
  let hotbarSlotCanvas = null;
  let hotbarSelectedCanvas = null;

  async function loadTemplates() {
    if (STATIC_CSS) return STATIC_CSS;
    STATIC_CSS = {};
    const base = new URL("css-templates/", window.location.href).href;
    await Promise.all(TEMPLATE_NAMES.map(async (name) => {
      try {
        const res = await fetch(base + name + "?v=1");
        if (res.ok) STATIC_CSS[name] = await res.text();
      } catch (e) {
        console.warn("css template", name, e);
      }
    }));
    return STATIC_CSS;
  }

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
    const selected = crop(c, 0, Math.round(22 * sy), Math.round(24 * sx), Math.round(24 * sy));
    const slotW = Math.round(20 * sx);
    const slotH = Math.round(20 * sy);
    const slot = crop(c, Math.round(1 * sx), Math.round(1 * sy), slotW, slotH);
    return { selected, slot };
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

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png fail"))), "image/png");
    });
  }

  function canvasToDataUrl(canvas) {
    return canvas.toDataURL("image/png");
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
      }
    } catch (e) {
      console.warn("catbox upload failed", e);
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
      console.warn("litterbox upload failed", e);
    }
    return null;
  }

  async function canvasToPublicUrl(canvas, filename) {
    const blob = await canvasToBlob(canvas);
    const url = await uploadImage(blob, filename);
    if (url) return { url, blob, embedded: false };
    return { url: canvasToDataUrl(canvas), blob, embedded: true };
  }

  function buildHotbarCss(slotUrl, selectedUrl) {
    return [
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
      "    background-color: #00000000 !important;",
      "    outline: 0px solid #00000000 !important;",
      "    border: 0px solid #00000000 !important;",
      "}",
      "",
      ".HotBarItem { /* Shop/Inventory */",
      "    background-image: url(" + slotUrl + ");",
      "    background-repeat: no-repeat !important;",
      "    background-position: center !important;",
      "    background-color: #00000000 !important;",
      "    border: 0.25rem solid #00000000 !important;",
      "    border-radius: 0 !important;",
      "    image-rendering: pixelated !important;",
      "    background-size: cover !important;",
      "    outline: 0px solid #000 !important;",
      "    opacity: 0.75 !important;",
      "}",
      "",
      ".InvenItem {",
      "    background-image: url(" + slotUrl + ");",
      "    background-repeat: no-repeat !important;",
      "    background-position: center !important;",
      "    background-color: #00000000 !important;",
      "    border: 0rem solid #00000000 !important;",
      "    border-radius: 0 !important;",
      "    image-rendering: pixelated !important;",
      "    background-size: cover !important;",
      "    outline: 0px solid #000 !important;",
      "    width: 3.7rem;",
      "    height: 3.7rem;",
      "}",
      "",
      ".HotbarItemNumber {",
      "    font-size: 0rem !important;",
      "    top: 0rem !important;",
      "    width: 0% !important;",
      "    height: 0% !important;",
      "}"
    ].join("\n");
  }

  function buildCrosshairCss(url) {
    return [
      ".Crosshair {",
      "    align-items: center !important;",
      "    background-image: url(" + url + ") !important;",
      "    font-size: 1.3rem !important;",
      "    background-size: cover !important;",
      "    background-position: center !important;",
      "    background-repeat: no-repeat !important;",
      "    image-rendering: pixelated !important;",
      "    color: #00000000 !important;",
      "    text-shadow: none !important;",
      "    translate: -50% -40% !important;",
      "}"
    ].join("\n");
  }

  async function injectCssPack(zip) {
    const templates = await loadTemplates();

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

    zip.folder("css");
    zip.folder("css/gui");

    for (const [name, content] of Object.entries(templates)) {
      if ((name === "Hotbar.css" && (hotbarSlotCanvas || hotbarSelectedCanvas)) ||
          (name === "Crosshair.css" && crosshairCanvas)) {
        continue;
      }
      zip.file("css/" + name, content);
    }

    let anyEmbedded = false;
    let ported = 0;

    if (hotbarSlotCanvas || hotbarSelectedCanvas) {
      let slotUrl = null;
      let selectedUrl = null;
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
        ported++;
      }
    }

    if (crosshairCanvas) {
      const r = await canvasToPublicUrl(crosshairCanvas, "crosshair.png");
      zip.file("css/gui/crosshair.png", r.blob);
      if (r.embedded) anyEmbedded = true;
      zip.file("css/Crosshair.css", buildCrosshairCss(r.url));
      ported++;
    }

    try {
      const note = document.getElementById("report-note");
      if (note) {
        const parts = ["CSS pack included (" + Object.keys(templates).length + " files)."];
        if (ported) parts.push("Ported GUI images: " + ported + ".");
        if (anyEmbedded) parts.push("Some images embedded (upload host blocked).");
        else if (ported) parts.push("Image URLs uploaded automatically.");
        note.textContent = (note.textContent ? note.textContent + " " : "") + parts.join(" ");
      }
    } catch (_) {}

    return 1;
  }

  function hook() {
    if (!window.JSZip) {
      setTimeout(hook, 30);
      return;
    }
    if (JSZip.__guiHooked) return;
    JSZip.__guiHooked = true;
    loadTemplates().catch(() => {});

    const origLoad = JSZip.loadAsync.bind(JSZip);
    JSZip.loadAsync = async function (data, opts) {
      const z = await origLoad(data, opts);
      try { await scanZip(z); } catch (e) { console.warn("gui scan", e); }
      return z;
    };

    const origGen = JSZip.prototype.generateAsync;
    JSZip.prototype.generateAsync = async function (options) {
      try { await injectCssPack(this); } catch (e) { console.warn("css pack inject", e); }
      return origGen.call(this, options);
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
