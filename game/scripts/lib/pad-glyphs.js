// Keys are physical positions in the existing standard mapping. Ink order: north, west, east, south.
const sets = [
  { name:'Xbox', A:'A', B:'B', X:'X', Y:'Y', LT:'LT', RT:'RT', LB:'LB', RB:'RB', START:'Menu', SELECT:'View', ink:['#ffd34b','#69baff','#ff7069','#83ed70'] },
  { name:'Nintendo', A:'B', B:'A', X:'Y', Y:'X', LT:'ZL', RT:'ZR', LB:'L', RB:'R', START:'＋', SELECT:'−', ink:['#fbf8eb','#fbf8eb','#fbf8eb','#fbf8eb'] },
  { name:'PlayStation', A:'×', B:'○', X:'□', Y:'△', LT:'L2', RT:'R2', LB:'L1', RB:'R1', START:'Options', SELECT:'Create', ink:['#53efbf','#ff9adb','#ff796f','#81bcff'] }
];
export function glyphSet(index) { return sets[index] ?? sets[0]; }
export function cycleGlyphs(s) { s.padGlyphs = (sets.indexOf(glyphSet(s.padGlyphs))+1)%sets.length; }
