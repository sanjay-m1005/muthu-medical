// MUTHU MEDICAL — Automatic Storage Box Photo Compressor
// Compresses photos BEFORE uploading to Cloudinary so medicine names & box labels stay crisp.
//
// Targets:
//   - Images already <= 10 KB: kept untouched (never enlarged)
//   - Images > 10 KB and <= 200 KB: kept if small & crisp, or lightly optimized if huge dimensions
//   - Images > 200 KB: resized/compressed carefully to <= 200 KB using WebP or JPEG
//   - Clarity protection: stops compressing before labels become blurry and returns a clear warning

export const MIN_COMPRESS_BYTES = 10 * 1024;       // 10 KB
export const TARGET_MAX_BYTES = 200 * 1024;      // 200 KB

const MAX_DIMENSIONS = [1600, 1400, 1280, 1080, 960, 840];
const WEBP_QUALITIES = [0.86, 0.80, 0.74, 0.68, 0.62];
const JPEG_QUALITIES = [0.88, 0.82, 0.76, 0.70, 0.65];

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function replaceExtension(fileName, newExt) {
  const clean = (fileName || 'box-photo').trim();
  const lastDot = clean.lastIndexOf('.');
  const base = lastDot > 0 ? clean.slice(0, lastDot) : clean;
  return `${base}${newExt}`;
}

async function loadImageOriented(file) {
  // Prefer createImageBitmap with EXIF orientation honored explicitly
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fallback below for older browsers or unsupported codecs
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), mimeType, quality);
  });
}

function drawResized(canvas, ctx, loaded, targetWidth, targetHeight) {
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  // White background avoids black boxes when converting transparent PNGs to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(loaded.source, 0, 0, targetWidth, targetHeight);
}

function computeFitDimensions(width, height, maxEdge) {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

let webpSupportCached = null;
function supportsWebpEncode() {
  if (webpSupportCached !== null) return webpSupportCached;
  try {
    const test = document.createElement('canvas');
    test.width = 2;
    test.height = 2;
    webpSupportCached = test.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    webpSupportCached = false;
  }
  return webpSupportCached;
}

/**
 * Automatically compresses a storage box photo before uploading to Cloudinary.
 *
 * Returns:
 * {
 *   file: File,                  // Ready-to-upload compressed (or original) File
 *   originalSizeBytes: number,
 *   compressedSizeBytes: number,
 *   width: number,
 *   height: number,
 *   format: string,
 *   wasCompressed: boolean,
 *   warning: string | null,      // Set if 200 KB couldn't be hit without hurting label clarity
 *   summary: string
 * }
 */
export async function compressBoxImage(inputFile) {
  if (!inputFile) {
    throw new Error('No image file selected.');
  }
  if (!inputFile.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, WEBP, or GIF).');
  }

  const originalSizeBytes = inputFile.size;

  // Never enlarge or unnecessarily alter tiny images already <= 10 KB
  if (originalSizeBytes <= MIN_COMPRESS_BYTES) {
    return {
      file: inputFile,
      originalSizeBytes,
      compressedSizeBytes: originalSizeBytes,
      width: 0,
      height: 0,
      format: (inputFile.type.split('/')[1] || 'image').toUpperCase(),
      wasCompressed: false,
      warning: null,
      summary: `Kept original (${formatFileSize(originalSizeBytes)}) — already under 10 KB, not enlarged.`,
    };
  }

  const loaded = await loadImageOriented(inputFile);
  try {
    const { width: origW, height: origH } = loaded;

    // Already within 10 KB – 200 KB AND reasonable dimensions -> keep crisp original!
    if (originalSizeBytes <= TARGET_MAX_BYTES && Math.max(origW, origH) <= 1800) {
      return {
        file: inputFile,
        originalSizeBytes,
        compressedSizeBytes: originalSizeBytes,
        width: origW,
        height: origH,
        format: (inputFile.type.split('/')[1] || 'image').toUpperCase(),
        wasCompressed: false,
        warning: null,
        summary: `Already optimal (${formatFileSize(originalSizeBytes)}, ${origW}×${origH}px) — ready to upload.`,
      };
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image compression.');
    }

    const formats = supportsWebpEncode()
      ? [
          { mime: 'image/webp', ext: '.webp', label: 'WEBP', qualities: WEBP_QUALITIES },
          { mime: 'image/jpeg', ext: '.jpg', label: 'JPEG', qualities: JPEG_QUALITIES },
        ]
      : [{ mime: 'image/jpeg', ext: '.jpg', label: 'JPEG', qualities: JPEG_QUALITIES }];

    let bestUnderTarget = null;
    let bestReadableFallback = null;

    // Try high-clarity WebP first (usually much smaller while keeping medicine text sharp),
    // then JPEG only if needed.
    for (const fmt of formats) {
      for (const maxEdge of MAX_DIMENSIONS) {
        const dims = computeFitDimensions(origW, origH, maxEdge);
        drawResized(canvas, ctx, loaded, dims.width, dims.height);

        for (const q of fmt.qualities) {
          const blob = await canvasToBlob(canvas, fmt.mime, q);
          if (!blob) continue;

          const candidate = {
            blob,
            size: blob.size,
            width: dims.width,
            height: dims.height,
            mime: fmt.mime,
            ext: fmt.ext,
            label: fmt.label,
            quality: q,
          };

          if (
            !bestReadableFallback ||
            candidate.size < bestReadableFallback.size
          ) {
            bestReadableFallback = candidate;
          }

          if (candidate.size <= TARGET_MAX_BYTES) {
            // Stop at the FIRST (highest-resolution & highest-quality) result <= 200 KB!
            bestUnderTarget = candidate;
            break;
          }
        }
        if (bestUnderTarget) break;
      }
      if (bestUnderTarget) break;
    }

    const chosen = bestUnderTarget || bestReadableFallback;
    if (!chosen) {
      return {
        file: inputFile,
        originalSizeBytes,
        compressedSizeBytes: originalSizeBytes,
        width: origW,
        height: origH,
        format: (inputFile.type.split('/')[1] || 'image').toUpperCase(),
        wasCompressed: false,
        warning:
          'Could not compress this image safely; keeping original to preserve medicine label clarity.',
        summary: `Original kept: ${formatFileSize(originalSizeBytes)}`,
      };
    }

    // Never make the file BIGGER than the original!
    if (chosen.size >= originalSizeBytes && originalSizeBytes <= TARGET_MAX_BYTES) {
      return {
        file: inputFile,
        originalSizeBytes,
        compressedSizeBytes: originalSizeBytes,
        width: origW,
        height: origH,
        format: (inputFile.type.split('/')[1] || 'image').toUpperCase(),
        wasCompressed: false,
        warning: null,
        summary: `Kept original (${formatFileSize(originalSizeBytes)}) — already smaller than compressed copy.`,
      };
    }

    const compressedFile = new File(
      [chosen.blob],
      replaceExtension(inputFile.name, chosen.ext),
      { type: chosen.mime, lastModified: Date.now() }
    );

    const exceeded = compressedFile.size > TARGET_MAX_BYTES;
    const warning = exceeded
      ? `Warning: Compressed to ${formatFileSize(compressedFile.size)} (above 200 KB target) to keep medicine names and box labels clearly readable.`
      : null;

    const savedPct = Math.max(
      0,
      Math.round(((originalSizeBytes - compressedFile.size) / originalSizeBytes) * 100)
    );

    return {
      file: compressedFile,
      originalSizeBytes,
      compressedSizeBytes: compressedFile.size,
      width: chosen.width,
      height: chosen.height,
      format: chosen.label,
      wasCompressed: true,
      warning,
      summary: `${formatFileSize(originalSizeBytes)} → ${formatFileSize(compressedFile.size)} (${savedPct}% smaller, ${chosen.label}, ${chosen.width}×${chosen.height}px)`,
    };
  } finally {
    loaded.cleanup();
  }
}
