(function () {
  let drinkableBottle = null;
  let splashBottle = null;
  let overlayMask = null;

  // Tint colors tuned to user request
  const DRINKABLE = {
    speed_potion: [51, 153, 255],
    strength_potion: [140, 40, 200],
    regen_potion: [220, 35, 35],
    heal_potion: [255, 130, 170],
    instant_damage_potion: [35, 4, 4],
    invisibility_potion: [246, 246, 246],
    weakness_potion: [72, 77, 72],
    slowness_potion: [90, 108, 129],
    jump_potion: [150, 255, 150],
    poison: [25, 90, 25],
    haste_potion: [217, 192, 67],
    heat_resistance_potion: [255, 115, 95],
    defense_potion: [100, 160, 255],
    shield_potion: [80, 140, 220],
    knockback_potion: [120, 80, 200],
    milk_potion: [240, 240, 240],
    double_jump_potion: [100, 255, 180],
    mining_yield_potion: [180, 140, 60],
    x_ray_vision_potion: [30, 30, 180],
    aura_xp_potion: [120, 255, 80],
    brain_rot_potion: [180, 40, 180],
    chaos_potion: [255, 0, 128],
    water_bottle: [63, 118, 228],
    potion: [100, 100, 255]
  };

  const SPLASH = {
    splash_speed_potion: DRINKABLE.speed_potion,
    splash_strength_potion: DRINKABLE.strength_potion,
    splash_regen_potion: DRINKABLE.regen_potion,
    splash_heal_potion: DRINKABLE.heal_potion,
    splash_instant_damage_potion: DRINKABLE.instant_damage_potion,
    splash_invisibility_potion: DRINKABLE.invisibility_potion,
    splash_weakness_potion: DRINKABLE.weakness_potion,
    splash_slowness_potion: DRINKABLE.slowness_potion,
    splash_jump_potion: DRINKABLE.jump_potion,
    splash_poison: DRINKABLE.poison,
    splash_haste_potion: DRINKABLE.haste_potion,
    splash_heat_resistance_potion: DRINKABLE.heat_resistance_potion,
    splash_defense_potion: DRINKABLE.defense_potion,
    splash_shield_potion: DRINKABLE.shield_potion,
    splash_knockback_potion: DRINKABLE.knockback_potion,
    splash_milk_potion: DRINKABLE.milk_potion,
    splash_double_jump_potion: DRINKABLE.double_jump_potion,
    splash_mining_yield_potion: DRINKABLE.mining_yield_potion,
    splash_x_ray_vision_potion: DRINKABLE.x_ray_vision_potion,
    splash_aura_xp_potion: DRINKABLE.aura_xp_potion,
    splash_brain_rot_potion: DRINKABLE.brain_rot_potion
  };

  function isPotionBottlePath(name) {
    const n = name.replace(/\\/g, "/").toLowerCase();
    if (!/\.(png|jpe?g|webp)$/.test(n)) return false;
    const leaf = n.split("/").pop();
    if (leaf === "potion_bottle_drinkable.png") return "drinkable";
    if (leaf === "potion_bottle_splash.png") return "splash";
    if (leaf === "potion_overlay.png") return "overlay";
    if (leaf === "potion.png" && n.includes("item")) return "drinkable";
    if (leaf === "splash_potion.png") return "splash";
    if (/potion_bottle_drinkable/.test(leaf)) return "drinkable";
    if (/potion_bottle_splash/.test(leaf)) return "splash";
    return null;
  }

  async function blobToImage(blob) {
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

  async function scanZipForBottles(zip) {
    const files = Object.values(zip.files || {}).filter((f) => !f.dir);
    for (const f of files) {
      const kind = isPotionBottlePath(f.name);
      if (!kind) continue;
      try {
        const blob = await f.async("blob");
        const canvas = await blobToImage(blob);
        if (kind === "drinkable") drinkableBottle = canvas;
        else if (kind === "splash") splashBottle = canvas;
        else if (kind === "overlay") overlayMask = canvas;
      } catch (e) {
        console.warn("potion bottle read failed", f.name, e);
      }
    }
  }

  function tintBottle(baseCanvas, rgb, maskCanvas) {
    const w = baseCanvas.width;
    const h = baseCanvas.height;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(baseCanvas, 0, 0);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    let mask = null;
    if (maskCanvas) {
      const mc = document.createElement("canvas");
      mc.width = w;
      mc.height = h;
      const mctx = mc.getContext("2d");
      mctx.imageSmoothingEnabled = false;
      mctx.drawImage(maskCanvas, 0, 0, w, h);
      mask = mctx.getImageData(0, 0, w, h).data;
    }

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 8) continue;

      const r = d[i], g = d[i + 1], b = d[i + 2];
      const lum = (r + g + b) / 3;

      if (mask) {
        if (mask[i + 3] < 32) continue;
        const mr = mask[i] / 255, mg = mask[i + 1] / 255, mb = mask[i + 2] / 255;
        const m = Math.max(mr, mg, mb);
        d[i] = Math.min(255, Math.round(rgb[0] * m * (lum / 255) * 1.2));
        d[i + 1] = Math.min(255, Math.round(rgb[1] * m * (lum / 255) * 1.2));
        d[i + 2] = Math.min(255, Math.round(rgb[2] * m * (lum / 255) * 1.2));
        continue;
      }

      if (lum < 28) continue;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const factor = lum / 255;
      d[i] = Math.min(255, Math.round(rgb[0] * factor));
      d[i + 1] = Math.min(255, Math.round(rgb[1] * factor));
      d[i + 2] = Math.min(255, Math.round(rgb[2] * factor));
      if (sat < 20 && lum > 180) {
        d[i] = Math.min(255, Math.round(d[i] * 0.85 + r * 0.15));
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.85 + g * 0.15));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.85 + b * 0.15));
      }
    }

    ctx.putImageData(img, 0, 0);
    return out;
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("potion png failed"))), "image/png");
    });
  }

  async function injectPotions(zip) {
    if (!drinkableBottle && !splashBottle) return 0;
    let n = 0;
    if (drinkableBottle) {
      try {
        zip.file("textures/empty_bottle.png", await canvasToPngBlob(drinkableBottle));
        n++;
      } catch (_) {}
      for (const [name, rgb] of Object.entries(DRINKABLE)) {
        try {
          const tinted = tintBottle(drinkableBottle, rgb, overlayMask);
          zip.file("textures/" + name + ".png", await canvasToPngBlob(tinted));
          n++;
        } catch (e) {
          console.warn("potion tint", name, e);
        }
      }
    }
    const splashBase = splashBottle || drinkableBottle;
    if (splashBase) {
      for (const [name, rgb] of Object.entries(SPLASH)) {
        try {
          const tinted = tintBottle(splashBase, rgb, overlayMask);
          zip.file("textures/" + name + ".png", await canvasToPngBlob(tinted));
          n++;
        } catch (e) {
          console.warn("splash potion tint", name, e);
        }
      }
    }
    return n;
  }

  function hook() {
    if (!window.JSZip) {
      setTimeout(hook, 30);
      return;
    }
    if (JSZip.__potionHooked) return;
    JSZip.__potionHooked = true;

    const origLoad = JSZip.loadAsync.bind(JSZip);
    JSZip.loadAsync = async function (data, opts) {
      const z = await origLoad(data, opts);
      try {
        await scanZipForBottles(z);
      } catch (e) {
        console.warn("potion scan", e);
      }
      return z;
    };

    const proto = JSZip.prototype;
    const origGen = proto.generateAsync;
    proto.generateAsync = async function (options) {
      try {
        await injectPotions(this);
      } catch (e) {
        console.warn("potion inject", e);
      }
      return origGen.call(this, options);
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();
