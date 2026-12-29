// Dosyayı telefonun paylaşma ekranına verir; desteklenmiyorsa indirir. Android uygulamasında paylaşmayı uygulama yapar.
import { native, offer } from './uygulama.js?v=10';

export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
export const safeName = s => s.replace(/[\\/:*?"<>|]+/g, '-');
// Paylaşıldıysa ya da indirildiyse true, vazgeçildiyse false döner.
// strict: paylaşma açılamazsa indirmek yerine hata verir. iPhone'da ana ekrandan açılan sayfada indirme, sayfanın yerine geçer ve model kapanır.
export async function share(file, strict = false) {
  if (native) return offer(file);
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; console.warn(e); if (strict) throw e; }
  } else if (strict && navigator.standalone) throw new Error('paylaşılamadı');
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
