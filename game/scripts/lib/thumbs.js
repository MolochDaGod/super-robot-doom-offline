// 10 x 10, 76px cells with a two-pixel gutter. The selected hero art never
// samples this. Hash keys survive gallery reordering and new cards fall back.
import tiles from './data/thumbs.yml';
export function preview(src){
  const n=tiles.ids[src?.slice(11,21)];
  if(n==null)return `url('${src}') center/contain no-repeat`;
  return `url('${tiles.sets[Math.floor(n/100)]}') ${(n%10)*100/9}% ${(Math.floor(n/10)%10)*100/9}% /1000% 1000% no-repeat`;
}
