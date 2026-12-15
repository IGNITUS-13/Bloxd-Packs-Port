(function () {
  const RENAME = {
    grass_side: "grass_block_side",
    grass_block_side: "grass_block_side",
    grass_block_top: "grass_top",
    short_grass: "tall_grass",
    grass: "grass_top"
  };
  const BLOCK = new Set([
    "anvil","anvil_base","anvil_top","anvil_bottom",
    "blaze_rod","blaze_powder","blaze_spawn_egg",
    "chainmail_boots","chainmail_chestplate","chainmail_helmet","chainmail_leggings",
    "dispenser","dispenser_front","dispenser_front_horizontal","dispenser_front_vertical","dispenser_side","dispenser_top",
    "dragon_egg","feather","flint","flint_and_steel",
    "nether_quartz_ore","quartz","quartz_block","quartz_block_bottom","quartz_block_side","quartz_block_top",
    "quartz_pillar","quartz_pillar_top","smooth_quartz",
    "rail","activator_rail","detector_rail","powered_rail",
    "rabbit_foot","rabbit_hide","cooked_rabbit","rabbit_stew",
    "redstone","redstone_dust","redstone_block","redstone_lamp","redstone_lamp_off","redstone_lamp_on",
    "redstone_ore","redstone_torch","redstone_torch_off","redstone_torch_on",
    "repeater","repeater_on","repeater_off",
    "reeds","reed","sugar_cane","sugar_cane_block"
  ]);
  const GRASS_TINT = new Set([
    "grass_block_side","grass_top","tall_grass","tallgrass","grass_side","short_grass","grass"
  ]);

  function stemFromPath(name) {
    const m = String(name).match(/^textures\/(.+)\.png$/i);
    return m ? m[1].toLowerCase() : null;
  }
  function shouldBlock(stem) {
    if (BLOCK.has(stem)) return true;
    if (stem.startsWith("blaze")) return true;
    if (stem.startsWith("chainmail")) return true;
    if (stem.startsWith("redstone")) return true;
    if (stem.includes("quartz")) return true;
    if (stem.startsWith("rabbit")) return true;
    if (stem.startsWith("dispenser")) return true;
    if (stem === "reed" || stem === "reeds" || stem.startsWith("sugar_cane")) return true;
    if (stem.startsWith("anvil")) return true;
    if (stem.includes("rail") && (stem === "rail" || stem.endsWith("_rail") || stem.startsWith("rail_"))) return true;
    return false;
  }
  function isGrayScaleImageData(data) {
    let n = 0, diff = 0;
    for (let i = 0; i < data.length && n < 250; i += 4) {
      if (data[i + 3] < 40) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      diff += Math.abs(r - g) + Math.abs(g - b) + Math.abs(r - b);
      n++;
    }
    if (n < 8) return false;
    return (diff / n) < 28;
  }
  async function tintGrassGreen(blob) {
    try {
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(bmp, 0, 0); bmp.close();
      const img = ctx.getImageData(0, 0, c.width, c.height);
      if (!isGrayScaleImageData(img.data)) return blob;
      const gr = 0.42, gg = 0.88, gb = 0.28;
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 20) continue;
        const L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round(L * 255 * gr * 1.4));
        d[i + 1] = Math.min(255, Math.round(L * 255 * gg * 1.15));
        d[i + 2] = Math.min(255, Math.round(L * 255 * gb * 1.1));
      }
      ctx.putImageData(img, 0, 0);
      return await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("tint"))), "image/png"));
    } catch (e) {
      console.warn("grass tint", e);
      return blob;
    }
  }
  function hook() {
    if (!window.JSZip) { setTimeout(hook, 30); return; }
    const proto = JSZip.prototype;
    if (proto.__texRules) return;
    proto.__texRules = true;
    const orig = proto.file;
    proto.file = function (name, data, opts) {
      if (typeof name !== "string" || data == null) return orig.apply(this, arguments);
      let stem = stemFromPath(name);
      if (!stem) return orig.apply(this, arguments);
      if (RENAME[stem]) {
        stem = RENAME[stem];
        name = "textures/" + stem + ".png";
      }
      if (shouldBlock(stem)) return this;
      if (GRASS_TINT.has(stem)) {
        const p = Promise.resolve(data).then(async (d) => {
          const blob = d instanceof Blob ? d : new Blob([d]);
          return tintGrassGreen(blob);
        });
        return orig.call(this, name, p, opts);
      }
      return orig.call(this, name, data, opts);
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
