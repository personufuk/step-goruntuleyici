// Dosyayı telefonun paylaşma ekranına verir; desteklenmiyorsa indirir. Android uygulamasında paylaşmayı uygulama yapar.
import { native, offer } from './uygulama.js?v=2';

export const safeName = s => s.replace(/[\\/:*?"<>|]+/g, '-');
export async function share(file) {
  if (native) return offer(file);
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); }
    catch (e) { if (e.name === 'AbortError') return; console.warn(e); }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
