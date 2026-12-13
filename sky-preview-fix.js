(function () {
  let fixing = false;

  async function blobToPreviewUrl(blob) {
    let bmp;
    try {
      bmp = await createImageBitmap(blob);
    } catch (e) {
      return URL.createObjectURL(blob);
    }
    const pw = 240, ph = 135;
    const c = document.createElement("canvas");
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#243044";
    ctx.fillRect(0, 0, pw, ph);
    const iw = bmp.width, ih = bmp.height;
    const scale = Math.min(pw / iw, ph / ih);
    const dw = Math.max(1, Math.round(iw * scale));
    const dh = Math.max(1, Math.round(ih * scale));
    const dx = Math.floor((pw - dw) / 2);
    const dy = Math.floor((ph - dh) / 2);
    ctx.drawImage(bmp, 0, 0, iw, ih, dx, dy, dw, dh);
    bmp.close();
    return c.toDataURL("image/jpeg", 0.9);
  }

  function pathFromLabel(label) {
    if (!label) return null;
    let m = label.match(/:\s*([^\s].*\.(?:png|jpe?g|webp))\s*$/i);
    if (m) return m[1].replace(/\\/g, "/");
    m = label.match(/([A-Za-z0-9_\-./]+\/[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp))/i);
    if (m) return m[1].replace(/\\/g, "/");
    return null;
  }

  function findZipFile(zip, pathHint) {
    if (!zip || !pathHint) return null;
    const hint = pathHint.replace(/\\/g, "/").toLowerCase();
    const files = Object.values(zip.files).filter((f) => !f.dir);
    let hit = files.find((f) => f.name.replace(/\\/g, "/").toLowerCase().endsWith(hint));
    if (hit) return hit;
    const base = hint.split("/").pop();
    hit = files.find((f) => {
      const n = f.name.replace(/\\/g, "/").toLowerCase();
      return n.endsWith("/" + base) || n.endsWith(base);
    });
    return hit || null;
  }

  async function applyPreviewToCard(btn, zip) {
    const labelEl = btn.querySelector(".sky-card-label");
    const label = (labelEl && labelEl.textContent) || btn.textContent || "";
    if (/no skybox/i.test(label) && (btn.dataset.sky === "" || btn.classList.contains("sky-card-none"))) return;

    let file = null;
    if (/panorama/i.test(label)) {
      file = Object.values(zip.files).find((f) => !f.dir && /panorama_0\.(png|jpe?g|webp)$/i.test(f.name.replace(/\\/g, "/")));
    } else {
      const path = pathFromLabel(label);
      file = findZipFile(zip, path);
    }
    if (!file) {
      console.warn("[sky-preview] no file for", label);
      return;
    }

    let img = btn.querySelector("img.sky-thumb");
    if (!img) {
      const old = btn.querySelector(".sky-thumb");
      img = document.createElement("img");
      img.className = "sky-thumb";
      img.alt = label;
      if (old) old.replaceWith(img);
      else btn.insertBefore(img, btn.firstChild);
    }

    try {
      const blob = await file.async("blob");
      const url = await blobToPreviewUrl(blob);
      img.onerror = () => console.warn("[sky-preview] img error", label);
      img.src = url;
      img.classList.remove("sky-thumb-none");
      img.style.display = "block";
      img.style.width = "100%";
      img.style.aspectRatio = "16 / 9";
      img.style.objectFit = "contain";
      img.style.background = "#243044";
    } catch (e) {
      console.warn("[sky-preview] failed", label, e);
    }
  }

  async function fixGallery() {
    if (fixing) return;
    const input = document.getElementById("pack-file");
    const gal = document.getElementById("sky-gallery");
    if (!input || !gal || !input.files || !input.files[0]) return;
    if (!window.JSZip) return;

    const cards = [...gal.querySelectorAll("button.sky-card")];
    if (cards.length <= 1) return;

    fixing = true;
    try {
      const zip = await JSZip.loadAsync(input.files[0]);
      for (const btn of cards) {
        await applyPreviewToCard(btn, zip);
      }
    } catch (e) {
      console.warn("[sky-preview] fixGallery", e);
    } finally {
      fixing = false;
    }
  }

  function scheduleFixes() {
    [100, 400, 1000, 2000].forEach((t) => setTimeout(fixGallery, t));
  }

  function hook() {
    const input = document.getElementById("pack-file");
    const gal = document.getElementById("sky-gallery");
    if (input) input.addEventListener("change", scheduleFixes);
    const drop = document.getElementById("dropzone");
    if (drop) drop.addEventListener("drop", () => scheduleFixes());
    if (gal) {
      const mo = new MutationObserver(() => scheduleFixes());
      mo.observe(gal, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
