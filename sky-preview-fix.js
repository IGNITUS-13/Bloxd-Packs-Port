(function () {
  let busy = false;
  let lastKey = "";

  async function toPreview(blob) {
    const bmp = await createImageBitmap(blob);
    const w = 320, h = 180;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.fillStyle = "#3a4558";
    g.fillRect(0, 0, w, h);
    const s = Math.min(w / bmp.width, h / bmp.height);
    const dw = Math.round(bmp.width * s), dh = Math.round(bmp.height * s);
    g.imageSmoothingEnabled = true;
    g.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh);
    bmp.close();
    return c.toDataURL("image/jpeg", 0.92);
  }

  async function run() {
    const input = document.getElementById("pack-file");
    const gal = document.getElementById("sky-gallery");
    if (!input || !gal || !window.JSZip) return;
    if (!input.files || !input.files[0]) return;
    const cards = [...gal.querySelectorAll("button.sky-card")].filter(b => b.dataset.sky !== "" && b.dataset.sky != null);
    if (!cards.length) return;

    const key = input.files[0].name + ":" + input.files[0].size + ":" + cards.length;
    if (busy) return;
    if (key === lastKey) {
      const broken = cards.some(b => {
        const img = b.querySelector("img.sky-thumb");
        return !img || !img.src || img.naturalWidth === 0;
      });
      if (!broken) return;
    }
    busy = true;
    try {
      const zip = await JSZip.loadAsync(input.files[0]);
      const all = Object.values(zip.files).filter(f => !f.dir);

      for (const btn of cards) {
        const label = ((btn.querySelector(".sky-card-label") || {}).textContent || "").trim();
        let file = null;

        if (/panorama/i.test(label)) {
          file = all.find(f => /\/panorama_0\.(png|jpe?g|webp)$/i.test(f.name.replace(/\\/g, "/")) || /^panorama_0\./i.test(f.name.split("/").pop()));
        } else {
          let m = label.match(/([A-Za-z0-9_\-./]+\.(png|jpe?g|webp))/i);
          const hint = m ? m[1].replace(/\\/g, "/") : "";
          const base = hint.split("/").pop().toLowerCase();
          if (base) {
            file = all.find(f => {
              const n = f.name.replace(/\\/g, "/").toLowerCase();
              return n.endsWith("/" + base) || n.endsWith(base);
            });
          }
          if (!file && hint) {
            file = all.find(f => f.name.replace(/\\/g, "/").toLowerCase().includes(hint.toLowerCase()));
          }
        }
        if (!file) continue;

        const ab = await file.async("arraybuffer");
        const lower = file.name.toLowerCase();
        const mime = lower.endsWith(".webp") ? "image/webp" : (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) ? "image/jpeg" : "image/png";
        const blob = new Blob([ab], { type: mime });
        let url;
        try {
          url = await toPreview(blob);
        } catch (e) {
          url = URL.createObjectURL(blob);
        }

        let img = btn.querySelector("img.sky-thumb");
        if (!img) {
          const old = btn.querySelector(".sky-thumb");
          img = document.createElement("img");
          img.className = "sky-thumb";
          if (old) old.replaceWith(img);
          else btn.insertBefore(img, btn.firstChild);
        }
        img.alt = "";
        img.src = url;
        img.style.cssText = "width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;background:#3a4558;display:block;border-radius:6px;";
      }
      lastKey = key;
    } catch (e) {
      console.warn("[sky thumbs]", e);
    }
    busy = false;
  }

  function boot() {
    const input = document.getElementById("pack-file");
    if (input) {
      input.addEventListener("change", () => {
        lastKey = "";
        setTimeout(run, 200);
        setTimeout(run, 600);
        setTimeout(run, 1500);
        setTimeout(run, 3000);
      });
    }
    const dz = document.getElementById("dropzone");
    if (dz) {
      dz.addEventListener("drop", () => {
        lastKey = "";
        setTimeout(run, 300);
        setTimeout(run, 800);
        setTimeout(run, 2000);
      });
    }
    let n = 0;
    const iv = setInterval(() => {
      run();
      if (++n > 25) clearInterval(iv);
    }, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
