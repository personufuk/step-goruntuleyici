// Teknik resim hesabı ayrı işte yapılır: uzun sürerse açık dosyalara dokunmadan durdurulabilir.
import { OcctKernel } from './vendor/occt/index.js';
import { measure, project } from './resim.js?v=1';

const WASM = new URL('./vendor/occt/occt-wasm.wasm', import.meta.url).href;

onmessage = async ({ data }) => {
  try {
    const saved = await caches.open('step-motor-1').then(c => c.match(WASM)).catch(() => null);
    const kernel = await OcctKernel.init({ wasm: new Uint8Array(await (saved || await fetch(WASM)).arrayBuffer()) });
    const shape = kernel.fromBREPBinary(data.brep), info = measure(kernel, shape), views = {};
    for (const [i, name] of data.names.entries()) {
      postMessage({ type: 'step', nth: i + 1 });
      views[name] = project(kernel, shape, name, info);
    }
    postMessage({ type: 'views', views, size: info.size, holes: info.holes });
  } catch (e) { postMessage({ type: 'error', detail: String(e?.message || e) }); }
};
