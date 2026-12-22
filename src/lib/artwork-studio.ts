export type CropMode = "cover" | "contain";

export interface ArtworkInspection {
  fileName: string;
  width: number;
  height: number;
  sourceBytes: number;
  sourceType: string;
  needsUpscaleWarning: boolean;
}

export interface ExportedCover {
  blob: Blob;
  previewUrl: string;
  bytes: number;
  width: number;
  height: number;
  fileName: string;
  withinLimit: boolean;
}

export async function inspectCoverImage(file: File): Promise<{
  bitmap: ImageBitmap;
  info: ArtworkInspection;
}> {
  const bitmap = await createImageBitmap(file);
  return {
    bitmap,
    info: {
      fileName: file.name,
      width: bitmap.width,
      height: bitmap.height,
      sourceBytes: file.size,
      sourceType: file.type || "image",
      needsUpscaleWarning: bitmap.width < 3000 || bitmap.height < 3000,
    },
  };
}

export async function renderRouteNoteCover(
  bitmap: ImageBitmap,
  cropMode: CropMode,
  quality: number,
  cleanName: string
): Promise<ExportedCover> {
  const size = 3000;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const srcW = bitmap.width;
  const srcH = bitmap.height;

  if (cropMode === "cover") {
    const scale = Math.max(size / srcW, size / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(bitmap, dx, dy, drawW, drawH);
  } else {
    const scale = Math.min(size / srcW, size / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(bitmap, dx, dy, drawW, drawH);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) reject(new Error("JPEG export returned empty blob."));
        else resolve(b);
      },
      "image/jpeg",
      quality
    );
  });

  const previewUrl = URL.createObjectURL(blob);
  const safeBase =
    cleanName
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase() || "cover";

  return {
    blob,
    previewUrl,
    bytes: blob.size,
    width: size,
    height: size,
    fileName: `${safeBase}_3000x3000.jpg`,
    withinLimit: blob.size <= 25 * 1024 * 1024,
  };
}
