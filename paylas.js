// Dosyayı telefonun paylaşma ekranına verir; desteklenmiyorsa indirir. Android uygulamasında paylaşmayı uygulama yapar.
import { t } from './dil.js?v=16';
import { native, offer } from './uygulama.js?v=11';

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
// Çıktıların paylaşımı. iPhone'da ana ekrandan açılan uygulamada paylaşma açılamazsa indirme denenmez, model açık kalsın diye yalnız uyarı verilir.
export async function send(file) {
  try { return await share(file, IOS && !!navigator.standalone); }
  catch {
    for (const [id, text] of [['failTitle', t('Paylaşım açılamadı')], ['failText', t('Model açık kaldı. Paylaşmayı yeniden deneyin.')]]) document.getElementById(id).textContent = text;
    document.getElementById('fail').hidden = false;
    return false;
  }
}
export function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
