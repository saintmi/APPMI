import type { Lampiran, KategoriDokumen, SumberDataDokumen } from '../engine/types.ts';

const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
const ALLOWED_MIME = new Set(['application/pdf','image/jpeg','image/png','image/webp']);
const MIME_BY_EXTENSION: Record<string,string> = { pdf:'application/pdf', jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp' };

async function sha256(blob: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('Perangkat tidak mendukung hash SHA-256.');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
}
function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Browser gagal membuat hasil kompresi gambar.')), 'image/jpeg', quality);
  });
}
async function compressImage(source: File): Promise<{ file: File; profile: string }> {
  if (typeof createImageBitmap !== 'function') throw new Error('Browser tidak mendukung pemrosesan gambar. Gunakan scan berukuran lebih kecil.');
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(source); }
  catch { throw new Error('Gambar sumber tidak dapat dibuka. Simpan ulang hasil scan lalu coba kembali.'); }
  try {
    const dimensions = [2400,2200,2000,1800,1600,1400];
    const qualities = [0.88,0.82,0.76,0.70,0.64,0.58];
    for (const maxDimension of dimensions) {
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d', { alpha:false });
      if (!context) throw new Error('Browser tidak menyediakan canvas untuk kompresi.');
      context.fillStyle = '#fff'; context.fillRect(0,0,width,height); context.drawImage(bitmap,0,0,width,height);
      for (const quality of qualities) {
        const blob = await canvasBlob(canvas,quality);
        if (blob.size > 0 && blob.size <= MAX_ATTACHMENT_BYTES) {
          const base = source.name.replace(/\.[^.]+$/,'') || 'scan';
          return { file:new File([blob],base+'.compressed.jpg',{type:'image/jpeg',lastModified:Date.now()}), profile:'JPEG_'+maxDimension+'px_q'+Math.round(quality*100) };
        }
      }
    }
  } finally { bitmap.close(); }
  throw new Error('Scan tidak dapat dikompresi hingga 2 MB dengan profil aman. Scan ulang dengan resolusi lebih rendah; jangan simpan hasil yang tidak terbaca.');
}
export async function buatLampiranDariFile(
  source: File,
  metadata: { kategoriDokumen?: KategoriDokumen; sumberData?: SumberDataDokumen; confidenceOcr?: number; catatanVerifikasi?: string } = {},
): Promise<Lampiran> {
  if (!source.size || source.size > MAX_SOURCE_BYTES) throw new Error('Ukuran sumber harus lebih dari 0 dan maksimal 100 MB.');
  const extension=source.name.toLowerCase().split('.').pop()||'';
  const mime=source.type||MIME_BY_EXTENSION[extension]||'';
  if(!ALLOWED_MIME.has(mime)) throw new Error('Format lampiran harus PDF, JPG, PNG, atau WebP.');
  if(metadata.confidenceOcr!=null&&(!Number.isFinite(metadata.confidenceOcr)||metadata.confidenceOcr<0||metadata.confidenceOcr>100)) throw new Error('Confidence OCR harus berada pada rentang 0 sampai 100.');
  const sourceSha=await sha256(source);
  let derivative=source,profile='ORIGINAL_UNDER_2MB';
  if(mime==='application/pdf'&&source.size>MAX_ATTACHMENT_BYTES) throw new Error('PDF lebih dari 2 MB belum dapat dikompresi dengan aman. Simpan ulang PDF melalui pemindai dengan ukuran lebih kecil.');
  if(mime.startsWith('image/')&&source.size>MAX_ATTACHMENT_BYTES){const result=await compressImage(source);derivative=result.file;profile=result.profile;}
  if(derivative.size>MAX_ATTACHMENT_BYTES) throw new Error('Ukuran lampiran hasil akhir melebihi 2 MB.');
  const data=await derivative.arrayBuffer(),derivativeSha=await sha256(derivative);
  return {
    id:'L'+(globalThis.crypto.randomUUID?.()||(Date.now()+'-'+Math.random().toString(36).slice(2))),
    nama:derivative.name,tipe:derivative.type||mime,ukuran:derivative.size,sumber:'lokal',
    diunggahPada:new Date().toISOString(),data,kategoriDokumen:metadata.kategoriDokumen||'LAINNYA',
    statusVerifikasi:'MENUNGGU',confidenceOcr:metadata.confidenceOcr,sumberData:metadata.sumberData||'UNGGAH',
    sha256:derivativeSha,catatanVerifikasi:metadata.catatanVerifikasi,
    namaAsli:source.name,tipeAsli:mime,ukuranAsli:source.size,sha256Asli:sourceSha,
    profilKompresi:profile,dikompresiPada:profile==='ORIGINAL_UNDER_2MB'?undefined:new Date().toISOString(),
  };
}
