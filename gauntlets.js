(function () {
  // Grayscale gauntlet template (luminance + alpha), 10x10
  const TEMPLATE_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAhklEQVR4nGNgGHbg////zP+R+P9hLP+xKPjP8B+P+v8M/7Eo+M/wH4/6/wz/sSj4z/Afj/r/DP+xKPjP8B+P+v8M/7Eo+M/wH4/6/wz/sSj4z/Afj/r/DP+xKPjP8B+P+v8M/7Eo+M/wH4/6/wz/sSj4z/Afj/r/DP+xKPjP8B+P+v8M/7Eo+M/wH4/6/8xQDwD+Hw+6Y0v0lwAAAABJRU5ErkJggg==";
  const OUT_NAMES = ["wood_gauntlets", "iron_gauntlets", "golden_gauntlets", "diamond_gauntlets"];
  const FALLBACK = {
    wood:    { dark:[90,55,25], mid:[155,100,45], light:[200,150,90] },
    iron:    { dark:[70,70,75], mid:[160,160,168], light:[220,220,225] },
    golden:  { dark:[140,100,20], mid:[230,185,45], light:[255,230,120] },
    diamond: { dark:[20,70,110], mid:[50,160,200], light:[120,240,230] }
  };
  const SAMPLE_STEMS = {
    wood: ["oak_planks","planks","leather_chestplate","oak_log"],
    iron: ["iron_ingot","iron_chestplate","iron_block"],
    golden: ["gold_ingot","golden_chestplate","gold_block"],
    diamond: ["diamond","diamond_chestplate","diamond_block"]
  };

  let templateBitmap = null;
  let materialColors = null;

  function b64ToBlob(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: "image/png" });
  }

  async function getTemplate() {
    if (templateBitmap) return templateBitmap;
    templateBitmap = await createImageBitmap(b64ToBlob(TEMPLATE_B64));
    return templateBitmap;
  }

  async function samplePaletteFromZip(zip, stems) {
    if (!zip) return null;
    const files = Object.values(zip.files || {});
    for (const stem of stems) {
      const f = files.find(x => {
        if (x.dir) return false;
        const p = x.name.replace(/\\/g, "/").toLowerCase();
        return p.endsWith("/" + stem + ".png") || p.endsWith("/" + stem + ".jpg");
      });
      if (!f) continue;
      try {
        const blob = await f.async("blob");
        const bmp = await createImageBitmap(blob);
        const c = document.createElement("canvas");
        c.width = bmp.width; c.height = bmp.height;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(bmp, 0, 0);
        bmp.close();
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        const samples = [];
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 180) continue;
          samples.push([data[i], data[i + 1], data[i + 2]]);
        }
        if (samples.length < 4) continue;
        samples.sort((a, b) => (a[0]+a[1]+a[2]) - (b[0]+b[1]+b[2]));
        return {
          dark: samples[Math.floor(samples.length * 0.15)],
          mid: samples[Math.floor(samples.length * 0.5)],
          light: samples[Math.floor(samples.length * 0.85)]
        };
      } catch (_) {}
    }
    return null;
  }

  async function resolveMaterials(zip) {
    const out = {};
    for (const mat of Object.keys(SAMPLE_STEMS)) {
      out[mat] = (await samplePaletteFromZip(zip, SAMPLE_STEMS[mat])) || FALLBACK[mat];
    }
    return out;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix3(c0, c1, t) {
    return [
      Math.round(lerp(c0[0], c1[0], t)),
      Math.round(lerp(c0[1], c1[1], t)),
      Math.round(lerp(c0[2], c1[2], t))
    ];
  }

  async function recolorGauntlet(palette) {
    const bmp = await getTemplate();
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    const dark = palette.dark, mid = palette.mid, light = palette.light;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 8) { d[i] = d[i+1] = d[i+2] = 0; d[i+3] = 0; continue; }
      const L = d[i] / 255;
      const rgb = L < 0.5 ? mix3(dark, mid, L / 0.5) : mix3(mid, light, (L - 0.5) / 0.5);
      d[i] = rgb[0]; d[i+1] = rgb[1]; d[i+2] = rgb[2]; d[i+3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return await new Promise((res, rej) =>
      c.toBlob(b => (b ? res(b) : rej(new Error("gauntlet png"))), "image/png")
    );
  }

  async function injectGauntlets(zip) {
    if (!zip || !zip.file) return;
    try {
      const mats = materialColors || FALLBACK;
      const mapping = {
        wood_gauntlets: mats.wood || FALLBACK.wood,
        iron_gauntlets: mats.iron || FALLBACK.iron,
        golden_gauntlets: mats.golden || FALLBACK.golden,
        diamond_gauntlets: mats.diamond || FALLBACK.diamond
      };
      for (const name of OUT_NAMES) {
        const blob = await recolorGauntlet(mapping[name]);
        zip.file("textures/" + name + ".png", blob);
      }
    } catch (e) {
      console.warn("gauntlets inject", e);
    }
  }

  function hook() {
    if (!window.JSZip) { setTimeout(hook, 30); return; }
    if (JSZip.__gauntHooked) return;
    JSZip.__gauntHooked = true;

    const origLoad = JSZip.loadAsync.bind(JSZip);
    JSZip.loadAsync = async function (data, opts) {
      const z = await origLoad(data, opts);
      try { materialColors = await resolveMaterials(z); } catch (e) { materialColors = null; }
      return z;
    };

    const origGen = JSZip.prototype.generateAsync;
    JSZip.prototype.generateAsync = async function (options) {
      try { await injectGauntlets(this); } catch (e) { console.warn("gauntlets", e); }
      return origGen.call(this, options);
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
