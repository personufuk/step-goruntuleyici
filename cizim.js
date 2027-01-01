// Teknik resim ekranı: önizleme, kâğıt, ölçek ve görünüş seçimi, PDF paylaşma.
import { send, safeName } from './paylas.js?v=14';
import { ALL, SCALES, unmarked, layout, svg, pdf, fontFace } from './resim.js?v=20';
import { native } from './uygulama.js?v=13';
import { firm } from './ayar.js?v=10';
import { t, today } from './dil.js?v=18';

const $ = id => document.getElementById(id);
const STEPS = { front: 'Ön görünüş', top: 'Üst görünüş', left: 'Soldan görünüş', iso: 'İzometrik' };
const LOOSE = 'Parça yönü belirlenemedi, dış ölçü en küçük sınırlayıcı kutuya göredir.';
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
// about(): { material, weight }, antete yazılır
export async function openDrawing({ name, file, brep, about }) {
  stop();
  const mine = ++turn, start = performance.now();
  part = { name, file, about, views: null };
  $('draw').hidden = false;
  $('drawPage').replaceChildren();
  $('drawNote').textContent = '';
  $('drawPage').classList.remove('near');
  controls();
  let nth = 1;
  const tick = () => {
    const s = Math.round((performance.now() - start) / 1000);
    state(t('Teknik resim oluşturuluyor'), t('{gorunus} ({i} / {n}), {s} sn', { gorunus: t(STEPS[ALL[nth - 1]]), i: nth, n: ALL.length, s }) + (s >= 15 ? '. ' + t('Karmaşık parçalarda bir dakikadan uzun sürebilir.') : ''), true);
  };
  tick();
  timer = setInterval(tick, 500);
  const failed = detail => {
    console.warn('teknik resim', detail);
    stop();
    state(t('Teknik resim oluşturulamadı'), t('Parça geometrisi hatalı veya bu cihaz için fazla karmaşık olabilir.'));
  };
  let data;
  try { data = await brep; } catch (e) { if (mine === turn) failed(e); return; }
  if (mine !== turn) return;
  worker = new Worker(new URL('./resim-worker.js?v=20', import.meta.url), { type: 'module', name: native ? 'uygulama' : '' });
  worker.onerror = e => failed(e.message);
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'step') { nth = m.nth; tick(); }
    if (m.type === 'error') failed(m.detail);
    if (m.type === 'views') { stop(); Object.assign(part, { views: m.views, size: m.size, holes: m.holes, round: m.round, levels: m.levels, skipped: m.skipped, turned: m.turned, sure: m.sure }); render(); }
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
  const mine = part, date = today();
  let page;
  try { page = layout(part.views, { name: part.name, file: part.file, size: part.size, round: part.round, levels: part.levels, date, firm: firm(), ...part.about?.() }, choice); }
  catch (e) {
    $('drawPage').replaceChildren();
    $('drawNote').textContent = '';
    if (e.message !== 'sığmadı') { console.warn(e); return state(t('Teknik resim çizilemedi'), t('Başka bir görünüş veya kâğıt boyutu seçin.')); }
    return state(t('Görünüşler kâğıda sığmıyor'), choice.paper === 'A4' ? t(choice.scale ? 'Ölçeği Otomatik olarak ayarlayın veya A3 seçin.' : 'Görünüş sayısını azaltın veya A3 seçin.') : t(choice.scale ? 'Ölçeği Otomatik olarak ayarlayın.' : 'Görünüş sayısını azaltın.'));
  }
  state('');
  $('drawPage').innerHTML = svg(page);
  $('drawNote').textContent = t(!page.isoScale ? 'Ölçek {olcek}' : page.isoScale === '1:2' ? 'Ölçek {olcek}, izometrik 1:2' : 'Ölçek {olcek}. İzometrik 1:2 sığmadı, {iso} çizildi', { olcek: page.scale, iso: page.isoScale });
  const missing = choice.dims ? unmarked(part.holes, choice.show) : 0;
  if (part.turned) $('drawNote').textContent += '. ' + (part.sure ? t('Eğik modellenen parça eksenlere hizalanarak çizildi.') : t(LOOSE));
  if (missing) $('drawNote').textContent += '. ' + t('{n} deliğin çapı verilmedi: delik ekseni seçili görünüşlere dik değil.', { n: missing });
  if (choice.dims && part.skipped) $('drawNote').textContent += '. ' + t('{n} eğik veya serbest formlu cep ölçülendirilmedi.', { n: part.skipped });
  if (page.omitted) $('drawNote').textContent += '. ' + t('{n} farklı pah veya radyüs ölçülendirilmedi.', { n: page.omitted });
  if (page.crowded) $('drawNote').textContent += '. ' + t('Bazı konum ölçüleri sığmadı. Daha büyük ölçek veya A3 seçin.');
  $('drawNote').textContent = $('drawNote').textContent.replaceAll('.. ', '. ');
  // PDF önceden hazırlanır: paylaşma, dokunuşun hemen ardından açılmalı.
  const blob = await pdf(page), key = [choice.paper, choice.scale, choice.show, choice.dims].join('|');
  if (part !== mine || key !== render.key) return;
  output = new File([blob], `${safeName(part.name)}-${choice.paper}.pdf`, { type: 'application/pdf' });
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
$('drawShare').onclick = () => { if (output) send(output); };
