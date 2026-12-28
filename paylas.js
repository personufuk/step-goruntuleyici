// Dosyayı telefonun paylaşma ekranına verir; desteklenmiyorsa indirir. Android uygulamasında paylaşmayı uygulama yapar.
import { native, offer } from './uygulama.js?v=4';

export const safeName = s => s.replace(/[\\/:*?"<>|]+/g, '-');
// Paylaşıldıysa ya da indirildiyse true, vazgeçildiyse false döner.
export async function share(file) {
  if (native) return offer(file);
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; console.warn(e); }
  }
  download(file);
  return true;
}
export function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
