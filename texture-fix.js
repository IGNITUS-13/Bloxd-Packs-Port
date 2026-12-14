(function () {
  async function toValidPng(data) {
    let blob;
    if (data instanceof Blob) blob = data;
    else if (data instanceof ArrayBuffer) blob = new Blob([data]);
    else if (data instanceof Uint8Array) blob = new Blob([data]);
    else if (data && data.buffer) blob = new Blob([data]);
    else return data;

    try {
      const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
      if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 && blob.size > 50) {
        return blob;
      }
    } catch (_) {}

    const bmp = await createImageBitmap(blob);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    return await new Promise((res, rej) =>
      c.toBlob(b => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png")
    );
  }

  function hook() {
    if (!window.JSZip) {
      setTimeout(hook, 20);
      return;
    }
    const proto = JSZip.prototype;
    if (proto.__texFix) return;
    proto.__texFix = true;
    const orig = proto.file;
    proto.file = function (name, data, opts) {
      if (typeof name === "string" && /^textures\/.+\.png$/i.test(name) && data != null) {
        const p = Promise.resolve(data).then(toValidPng);
        return orig.call(this, name, p, Object.assign({}, opts || {}, { binary: true }));
      }
      if (typeof name === "string" && /^skyBoxes\/.+\.png$/i.test(name) && data != null) {
        const p = Promise.resolve(data).then(toValidPng);
        return orig.call(this, name, p, Object.assign({}, opts || {}, { binary: true }));
      }
      return orig.apply(this, arguments);
    };
  }
  hook();
})();
