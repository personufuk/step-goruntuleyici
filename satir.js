// Uzun listeler: önce ekranda görünecek satırlar yazılır, kalanı kaydırdıkça eklenir. Binlerce parçalı montajda telefon donmasın diye.
const PAGE = 150, watchers = new WeakMap();
// rows: her biri satırı üreten işlev. least: en az bu kadar satır yazılır (seçili satır görünsün diye).
export function fill(box, rows, least = 0) {
  const y = box.scrollTop, had = box.childElementCount;
  let next = 0;
  watchers.get(box)?.disconnect();
  const watch = new IntersectionObserver(seen => { if (seen.some(s => s.isIntersecting)) more(PAGE); });
  watchers.set(box, watch);
  const more = n => {
    watch.disconnect();
    box.append(...rows.slice(next, next += n).map(make => make()));
    if (next < rows.length) for (const back of [20, 1]) watch.observe(box.children[box.childElementCount - back]); // sona yaklaşınca; hızlı kaydırmada son satır
  };
  box.replaceChildren();
  more(Math.max(PAGE, least, had));
  box.scrollTop = y;
}
