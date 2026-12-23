// Teknik resim ekranı: önizleme, kâğıt, ölçek ve görünüş seçimi, PDF paylaşma.
import { ALL, SCALES, unmarked, layout, svg, pdf, fontFace } from './resim.js?v=1';

const $ = id => document.getElementById(id);
const STEPS = { front: 'Ön görünüş', top: 'Üst görünüş', left: 'Soldan görünüş', iso: 'İzometrik' };
let worker = null, timer = 0, part = null, output = null, turn = 0;
const choice = { paper: 'A4', scale: null, show: [...ALL], dims: true };

$('drawScale').append(...SCALES.map(s => new Option(s.join(':'), s.join(':'))));
document.fonts.add(fontFace());

const state = (title, text = '', busy = false) => {
  $('drawState').hidden = !title;
  $('drawTitle').textContent = title;
  $('drawText').textContent = text;
  $('drawStop').hidden = !busy;
};
function stop() { worker?.terminate(); worker = null; clearInterval(timer); }

// brep: parçanın kendisi (söz), name: antetteki ad, file: dosya adı
export async function openDrawing({ name, file, brep }) {
  stop();
  const mine = ++turn, start = performance.now();
  part = { name, file, views: null };
  $('draw').hidden = false;
  $('drawPage').replaceChildren();
  $('drawNote').textContent = '';
  $('drawPage').classList.remove('near');
  controls();
  let nth = 1;
  const tick = () => {
    const s = Math.round((performance.now() - start) / 1000);
    state('Resim hazırlanıyor', `${STEPS[ALL[nth - 1]]} (${nth} / ${ALL.length}), ${s} sn${s >= 15 ? '. Karmaşık parçalarda bir dakikayı geçebilir.' : ''}`, true);
  };
  tick();
  timer = setInterval(tick, 500);
  const failed = detail => {
    console.warn('teknik resim', detail);
    stop();
    state('Resim hazırlanamadı', 'Parça bu telefon için fazla karmaşık olabilir ya da geometrisi bozuk.');
  };
  let data;
  try { data = await brep; } catch (e) { if (mine === turn) failed(e); return; }
  if (mine !== turn) return;
  worker = new Worker(new URL('./resim-worker.js?v=1', import.meta.url), { type: 'module' });
  worker.onerror = e => failed(e.message);
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'step') { nth = m.nth; tick(); }
    if (m.type === 'error') failed(m.detail);
    if (m.type === 'views') { stop(); Object.assign(part, { views: m.views, size: m.size, holes: m.holes }); render(); }
  };
  worker.postMessage({ brep: data, names: ALL }, [data.buffer]);
}
function close() { turn++; stop(); part = output = null; $('draw').hidden = true; $('drawPage').replaceChildren(); }

function controls() {
  for (const b of $('drawPaper').children) b.setAttribute('aria-pressed', b.dataset.paper === choice.paper);
  for (const b of $('drawViews').children) b.setAttribute('aria-pressed', choice.show.includes(b.dataset.view));
  $('drawDims').checked = choice.dims;
  $('drawScale').value = choice.scale?.join(':') || '';
  $('drawShare').disabled = !output;
}
async function render() {
  output = null;
  controls();
  if (!part?.views) return;
  const mine = part, date = new Date().toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  let page;
  try { page = layout(part.views, { name: part.name, file: part.file, size: part.size, date }, choice); }
  catch (e) {
    $('drawPage').replaceChildren();
    $('drawNote').textContent = '';
    if (e.message !== 'sığmadı') { console.warn(e); return state('Resim çizilemedi', 'Başka bir görünüş ya da kâğıt seçip yeniden dene.'); }
    return state('Bu seçim kâğıda sığmıyor', `${choice.scale ? 'Ölçeği Otomatik yap' : 'Görünüş sayısını azalt'}${choice.paper === 'A4' ? ' ya da A3 seç' : ''}.`);
  }
  state('');
  $('drawPage').innerHTML = svg(page);
  $('drawNote').textContent = `Ölçek ${page.scale}` + (page.isoScale && page.isoScale !== '1:2' ? `. İzometrik 1:2 sığmadı, ${page.isoScale} çizildi.` : page.isoScale ? ', izometrik 1:2' : '');
  const missing = choice.dims ? unmarked(part.holes, choice.show) : 0;
  if (missing) $('drawNote').textContent += `. ${missing} deliğin çapı yazılmadı: seçili görünüşlere eğik ya da dik duruyor.`;
  // PDF önceden hazırlanır: paylaşma, dokunuşun hemen ardından açılmalı.
  const blob = await pdf(page), key = [choice.paper, choice.scale, choice.show, choice.dims].join('|');
  if (part !== mine || key !== render.key) return;
  output = new File([blob], `${part.name.replace(/[\\/:*?"<>|]+/g, '-')}-${choice.paper}.pdf`, { type: 'application/pdf' });
  controls();
}
function change(next) {
  Object.assign(choice, next);
  render.key = [choice.paper, choice.scale, choice.show, choice.dims].join('|');
  render();
}
render.key = [choice.paper, choice.scale, choice.show, choice.dims].join('|');

$('drawPaper').onclick = e => { const { paper } = e.target.dataset; if (paper) change({ paper }); };
$('drawViews').onclick = e => {
  const { view } = e.target.dataset;
  if (!view) return;
  const show = ALL.filter(n => choice.show.includes(n) !== (n === view));
  if (show.length) change({ show }); // en az bir görünüş kalır
};
$('drawScale').onchange = e => change({ scale: e.target.value ? e.target.value.split(':').map(Number) : null });
$('drawDims').onchange = e => change({ dims: e.target.checked });
$('drawClose').onclick = $('drawStop').onclick = close;
$('drawPage').onclick = e => { // dokunulan yere yaklaşır, ikinci dokunuşta sayfa bütün görünür
  const box = $('drawPage'), page = box.firstElementChild;
  if (!page) return;
  const r = page.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (!box.classList.toggle('near')) return;
  const n = page.getBoundingClientRect();
  box.scrollTo(x * n.width - box.clientWidth / 2, y * n.height - box.clientHeight / 2);
};
$('drawShare').onclick = async () => {
  if (!output) return;
  if (navigator.canShare?.({ files: [output] })) {
    try { return await navigator.share({ files: [output] }); }
    catch (e) { if (e.name === 'AbortError') return; console.warn(e); }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(output);
  a.download = output.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
