(function () {
  function getScale() {
    const el = document.getElementById("model-scale");
    const v = el ? parseInt(el.value, 10) : 2;
    return Math.max(1, Math.min(5, v || 2));
  }

  async function rescaleGlb(blob) {
    try {
      const buf = await blob.arrayBuffer();
      const dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x46546c67) return blob;
      let o = 12;
      const jsonLen = dv.getUint32(o, true); o += 4;
      const jsonType = dv.getUint32(o, true); o += 4;
      if (jsonType !== 0x4e4f534a) return blob;
      const jsonBytes = new Uint8Array(buf, o, jsonLen); o += jsonLen;
      const jsonText = new TextDecoder().decode(jsonBytes).replace(/\0+$/, "");
      let gltf;
      try { gltf = JSON.parse(jsonText); } catch (e) { return blob; }
      if (!gltf.nodes || !gltf.nodes[0]) return blob;
      const ms = getScale();
      const base = [13.5, 13.5, 34.4];
      gltf.nodes[0].scale = [base[0] / ms, base[1] / ms, base[2] / ms];
      let jsonOut = new TextEncoder().encode(JSON.stringify(gltf));
      const jp = (4 - jsonOut.length % 4) % 4;
      if (jp) {
        const n = new Uint8Array(jsonOut.length + jp);
        n.fill(0x20);
        n.set(jsonOut);
        jsonOut = n;
      }
      let binData = new Uint8Array(0);
      if (o + 8 <= buf.byteLength) {
        const binLen = dv.getUint32(o, true); o += 4;
        const binType = dv.getUint32(o, true); o += 4;
        if (binType === 0x004e4942) binData = new Uint8Array(buf, o, binLen);
      }
      const bp = (4 - binData.length % 4) % 4;
      const binPadded = new Uint8Array(binData.length + bp);
      binPadded.set(binData);
      const total = 12 + 8 + jsonOut.length + 8 + binPadded.length;
      const out = new ArrayBuffer(total);
      const odv = new DataView(out);
      let p = 0;
      odv.setUint32(p, 0x46546c67, true); p += 4;
      odv.setUint32(p, 2, true); p += 4;
      odv.setUint32(p, total, true); p += 4;
      odv.setUint32(p, jsonOut.length, true); p += 4;
      odv.setUint32(p, 0x4e4f534a, true); p += 4;
      new Uint8Array(out, p, jsonOut.length).set(jsonOut); p += jsonOut.length;
      odv.setUint32(p, binPadded.length, true); p += 4;
      odv.setUint32(p, 0x004e4942, true); p += 4;
      new Uint8Array(out, p, binPadded.length).set(binPadded);
      return new Blob([out], { type: "model/gltf-binary" });
    } catch (e) {
      console.warn("rescaleGlb", e);
      return blob;
    }
  }

  async function ensurePng(data) {
    try {
      let blob;
      if (data instanceof Blob) blob = data;
      else if (data instanceof ArrayBuffer) blob = new Blob([data]);
      else if (data instanceof Uint8Array) blob = new Blob([data]);
      else return data;
      const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      if (isPng && blob.size > 32) return blob;
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      c.getContext("2d").drawImage(bmp, 0, 0);
      bmp.close();
      return await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("png"))), "image/png"));
    } catch (e) {
      console.warn("ensurePng", e);
      return data;
    }
  }

  function hookZip() {
    if (!window.JSZip) {
      setTimeout(hookZip, 30);
      return;
    }
    const proto = JSZip.prototype;
    if (proto.__scaleHooked) return;
    proto.__scaleHooked = true;
    const orig = proto.file;
    proto.file = function (name, data, opts) {
      if (typeof name !== "string") return orig.apply(this, arguments);

      if (name.indexOf("models/") === 0 && /\.glb$/i.test(name) && data != null) {
        const p = Promise.resolve(data).then(async (d) => {
          const blob = d instanceof Blob ? d : new Blob([d]);
          return rescaleGlb(blob);
        });
        return orig.call(this, name, p, opts);
      }

      if (name.indexOf("textures/") === 0 && /\.png$/i.test(name) && data != null) {
        const p = Promise.resolve(data).then(ensurePng);
        return orig.call(this, name, p, opts);
      }

      return orig.apply(this, arguments);
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hookZip);
  else hookZip();
})();
