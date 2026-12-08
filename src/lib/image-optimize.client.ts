/**
 * Browser-side image normalization before uploading to R2.
 * Large photos are resized and recompressed to WebP so uploads are smaller,
 * while the original visual aspect ratio is preserved.
 */
export async function optimizeImageFile(file: File, options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}): Promise<File> {
  if (!file.type.startsWith("image/") || ["image/svg+xml","image/gif"].includes(file.type)) return file;
  const maxWidth = options.maxWidth ?? 2400;
  const maxHeight = options.maxHeight ?? 2000;
  const quality = options.quality ?? 0.80;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  // If the image is already a compact WebP/AVIF, keep it as-is to avoid needless work.
  if (scale === 1 && (file.type === "image/webp" || file.type === "image/avif") && file.size < 900 * 1024) {
    bitmap.close();
    return file;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  for (const q of [0.72,0.64]) { if (!blob || blob.size <= 650*1024 || q >= quality) continue; const candidate = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve,"image/webp",q)); if(candidate && candidate.size < blob.size) blob=candidate; }
  if (!blob || blob.type !== "image/webp") { if(scale < 1) throw new Error("Unable to resize image in this browser"); return file; }
  const stem = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]+/g, "-") || "image";
  const optimized = new File([blob], `${stem}.webp`, { type: "image/webp", lastModified: Date.now() });
  // Never make the upload larger than the original.
  return scale < 1 || optimized.size < file.size ? optimized : file;
}

export function imageUploadOptions(subdir: string) {
 const p=subdir.toLowerCase();
 if(/avatar|profile/.test(p))return {maxWidth:512,maxHeight:512,quality:0.82};
 if(/logo/.test(p))return {maxWidth:800,maxHeight:800,quality:0.9};
 if(/category|categories/.test(p))return {maxWidth:960,maxHeight:720,quality:0.82};
 if(/hero|wallpaper|banner|login/.test(p))return {maxWidth:1920,maxHeight:1080,quality:0.84};
 if(/gallery|room|unit|apartment/.test(p))return {maxWidth:1600,maxHeight:1200,quality:0.82};
 return {maxWidth:1920,maxHeight:1440,quality:0.84};
}

export async function cropImageFile(file: File, subdir: string, ratio: number, zoom: number, x: number, y: number): Promise<File> {
 const opts=imageUploadOptions(subdir);
 if(!ratio && zoom===1)return optimizeImageFile(file,opts);
 const bitmap=await createImageBitmap(file);
 try {
 const aspect=ratio || bitmap.width/bitmap.height;
 const baseWidth=Math.min(bitmap.width,bitmap.height*aspect);
 const sw=baseWidth/Math.max(1,zoom),sh=sw/aspect;
 const sx=(bitmap.width-sw)*Math.max(0,Math.min(1,x)),sy=(bitmap.height-sh)*Math.max(0,Math.min(1,y));
 const scale=Math.min(1,opts.maxWidth/sw,opts.maxHeight/sh);
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Image editor unavailable");
 ctx.imageSmoothingQuality="high";ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",opts.quality));
 if(!blob||blob.type!=="image/webp")throw new Error("Unable to export crop");
 return new File([blob],file.name.replace(/\.[^.]+$/,"")+".webp",{type:blob.type});
 }finally{bitmap.close();}
}
