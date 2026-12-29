// Teknik resim hesabı ayrı işte yapılır: uzun sürerse açık dosyalara dokunmadan durdurulabilir.
import { OcctKernel } from './vendor/occt/index.js';
import { orient, matrix } from './yon.js?v=3';
import { measure, project } from './resim.js?v=18';

const WASM = new URL('./vendor/occt/occt-wasm.wasm', import.meta.url).href;

onmessage = async ({ data }) => {
  try {
    const app = self.name.includes('uygulama'), saved = app ? null : await caches.open('step-motor-1').then(c => c.match(WASM)).catch(() => null);
    const wasm = app ? WASM : URL.createObjectURL(new Blob([await (saved || await fetch(WASM)).blob()], { type: 'application/wasm' })), kernel = await OcctKernel.init({ wasm });
    if (!app) URL.revokeObjectURL(wasm);
    const raw = kernel.fromBREPBinary(data.brep), turn = orient(kernel, [{ shape: raw }]);
    const shape = turn.turned ? kernel.located(raw, matrix(turn.axes)) : raw, info = measure(kernel, shape), views = {};
    for (const [i, name] of data.names.entries()) {
      postMessage({ type: 'step', nth: i + 1 });
      views[name] = project(kernel, shape, name, info);
    }
    postMessage({ type: 'views', views, size: info.size, holes: info.holes, round: info.round, levels: info.levels, skipped: info.skipped, turned: turn.turned, sure: turn.sure });
  } catch (e) { postMessage({ type: 'error', detail: String(e?.message || e) }); }
};
