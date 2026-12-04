/* ============================================================
   Tasty World — image helpers
   Used by the admin to turn "a photo on my computer" or "a Google
   Drive link" into something the site can display.

   • resolveImageUrl() turns a Drive share link into a direct CDN URL
     and leaves normal image URLs / local paths alone.
   • compressFile() downscales a picked file in the browser so uploads
     stay fast and pages stay light.
   ============================================================ */

(function () {
  "use strict";

  const DEFAULT_MAX_SIDE = 1600;
  const DEFAULT_QUALITY = 0.82;

  function isDataUrl(value) {
    return /^data:image\//.test(String(value || ""));
  }

  /* Pull the file id out of any Google Drive share link:
       drive.google.com/file/d/<ID>/view?usp=sharing
       drive.google.com/open?id=<ID>
       drive.google.com/uc?id=<ID>&export=download
       drive.google.com/thumbnail?id=<ID>&sz=w1600 */
  function driveId(value) {
    const url = String(value || "").trim();
    if (!/drive\.google\.com|docs\.google\.com/i.test(url)) return null;
    const patterns = [
      /\/file\/d\/([A-Za-z0-9_-]{10,})/,
      /\/d\/([A-Za-z0-9_-]{10,})/,
      /[?&]id=([A-Za-z0-9_-]{10,})/
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = url.match(patterns[i]);
      if (m) return m[1];
    }
    return null;
  }

  /* Direct, hot-linkable URL for a publicly shared Drive file. */
  function resolveImageUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const id = driveId(raw);
    if (id) return "https://lh3.googleusercontent.com/d/" + id + "=w1600";
    return raw;
  }

  /* Backup form of the same image, used if the lh3 host refuses. */
  function resolveImageFallback(value) {
    const id = driveId(value);
    if (!id) return "";
    return "https://drive.google.com/thumbnail?id=" + id + "&sz=w1600";
  }

  function looksLikeLink(value) {
    return /^https?:\/\//i.test(String(value || "").trim());
  }

  function shortLabel(value) {
    const raw = String(value || "");
    if (!raw) return "";
    if (isDataUrl(raw)) return "Uploaded photo (stored with your content)";
    if (driveId(raw)) return "Google Drive image";
    if (looksLikeLink(raw)) return raw.replace(/^https?:\/\//, "").slice(0, 48);
    return raw.replace(/^assets\/img\//, "");
  }

  function readBitmap(file) {
    if (window.createImageBitmap) return window.createImageBitmap(file);
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("That file could not be read as an image.")); };
      img.src = URL.createObjectURL(file);
    });
  }

  /* Downscale + re-encode a picked file. Returns { blob, dataUrl, width, height }. */
  async function compressFile(file, options) {
    const opts = options || {};
    const maxSide = opts.maxSide || DEFAULT_MAX_SIDE;
    const quality = opts.quality || DEFAULT_QUALITY;

    if (!file || !/^image\//.test(file.type || "")) {
      throw new Error("Please choose an image file (JPG, PNG, WebP or GIF).");
    }

    const bitmap = await readBitmap(file);
    const sourceW = bitmap.width || bitmap.naturalWidth;
    const sourceH = bitmap.height || bitmap.naturalHeight;
    if (!sourceW || !sourceH) throw new Error("That image has no readable size.");

    const scale = Math.min(1, maxSide / Math.max(sourceW, sourceH));
    const width = Math.max(1, Math.round(sourceW * scale));
    const height = Math.max(1, Math.round(sourceH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // JPEG has no transparency: paint white first so PNGs do not go black.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    if (bitmap.close) bitmap.close();

    const blob = await new Promise(function (resolve) {
      canvas.toBlob(resolve, "image/jpeg", quality);
    });
    if (!blob) throw new Error("This browser could not process that image.");

    return {
      blob: blob,
      dataUrl: canvas.toDataURL("image/jpeg", quality),
      width: width,
      height: height
    };
  }

  function fileNameFor(file) {
    const base = String((file && file.name) || "photo").replace(/\.[a-z0-9]+$/i, "");
    const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";
    return slug + "-" + Date.now().toString(36) + ".jpg";
  }

  window.TW_MEDIA = {
    isDataUrl: isDataUrl,
    driveId: driveId,
    resolveImageUrl: resolveImageUrl,
    resolveImageFallback: resolveImageFallback,
    looksLikeLink: looksLikeLink,
    shortLabel: shortLabel,
    compressFile: compressFile,
    fileNameFor: fileNameFor
  };
})();
