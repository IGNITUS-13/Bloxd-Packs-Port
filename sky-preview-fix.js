(function () {
  function clearUrls() {
    if (!window.__skyUrls) return;
    for (const u of window.__skyUrls) {
      try { if (u.startsWith("blob:")) URL.revokeObjectURL(u); } catch (_) {}
    }
    window.__skyUrls = [];
  }

  async function makePreviewDataUrl(file) {
    const blob = await file.async("blob");
    let bmp;
    try {
      bmp = await createImageBitmap(blob);
    } catch (_) {
      return URL.createObjectURL(blob);
    }
    const pw = 192, ph = 108;
    const c = document.createElement("canvas");
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#1a1d28";
    ctx.fillRect(0, 0, pw, ph);
    const iw = bmp.width, ih = bmp.height;
    const ratio = iw / Math.max(1, ih);
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (ratio > 2.5) {
      sw = Math.min(iw, Math.round(ih * 1.7));
    } else if (ratio < 0.5) {
      sh = Math.min(ih, Math.round(iw * 1.7));
    }
    const scale = Math.min(pw / sw, ph / sh);
    const dw = Math.max(1, Math.round(sw * scale));
    const dh = Math.max(1, Math.round(sh * scale));
    const dx = Math.floor((pw - dw) / 2);
    const dy = Math.floor((ph - dh) / 2);
    ctx.drawImage(bmp, sx, sy, sw, sh, dx, dy, dw, dh);
    bmp.close();
    return c.toDataURL("image/jpeg", 0.88);
  }

  function hookZip() {
    if (!window.JSZip || JSZip.__skyThumbFixed) {
      if (!window.JSZip) setTimeout(hookZip, 30);
      return;
    }
    JSZip.__skyThumbFixed = true;
    const orig = JSZip.loadAsync.bind(JSZip);
    JSZip.loadAsync = async function (data, opts) {
      const z = await orig(data, opts);
      window.__lastSkyZip = z;
      setTimeout(() => fixThumbsFromZip(z), 50);
      setTimeout(() => fixThumbsFromZip(z), 300);
      setTimeout(() => fixThumbsFromZip(z), 800);
      return z;
    };
  }

  async function fixThumbsFromZip(zip) {
    const gal = document.getElementById("sky-gallery");
    if (!gal || !zip) return;
    const cards = [...gal.querySelectorAll("button.sky-card")];
    for (const btn of cards) {
      const labelEl = btn.querySelector(".sky-card-label");
      const label = (labelEl && labelEl.textContent) || "";
      let path = null;
      const m = label.match(/:\s*(.+\.(?:png|jpe?g|webp))\s*$/i);
      if (m) path = m[1].replace(/\\/g, "/");
      if (!path && /panorama/i.test(label)) {
        const f = Object.values(zip.files).find((x) => /panorama_0\.(png|jpe?g|webp)$/i.test(x.name.replace(/\\/g, "/")));
        if (f && !f.dir) await applyThumb(btn, f);
        continue;
      }
      if (!path) continue;
      const file = Object.values(zip.files).find((x) => {
        if (x.dir) return false;
        const n = x.name.replace(/\\/g, "/");
        return n.endsWith(path) || n.endsWith("/" + path) || n.includes(path);
      });
      if (!file) continue;
      await applyThumb(btn, file);
    }
  }

  async function applyThumb(btn, file) {
    let thumb = btn.querySelector("img.sky-thumb");
    if (!thumb) {
      const old = btn.querySelector(".sky-thumb");
      thumb = document.createElement("img");
      thumb.className = "sky-thumb";
      if (old) old.replaceWith(thumb);
      else btn.prepend(thumb);
    }
    try {
      const url = await makePreviewDataUrl(file);
      window.__skyUrls = window.__skyUrls || [];
      window.__skyUrls.push(url);
      thumb.src = url;
      thumb.classList.remove("sky-thumb-none");
    } catch (e) {
      console.warn(e);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hookZip);
  else hookZip();
})();
