// One cockpit only. Tap the same Gamepad sample as the cursor; this module never sends input.
const art = '/cdn/value.c40be251ec94c2d87816e26147276712cb7f8e49582f7fb36bb8922e718eb55e.webp';
const names = ['A','B','X','Y','LB','RB','LT','RT','VIEW','START','L3','R3','UP','DOWN','LEFT','RIGHT','HOME'];
// Centres in the 1024 x 704 painting. LT/RT and LB/RB are stacked above their shoulders.
const dots = [[788,286,83],[861,215,83],[715,215,83],[788,144,83],null,null,null,null,[435,217,68],[589,217,68],[234,211,120],[657,360,120],[367,320,54],[367,426,54],[314,373,54],[420,373,54],[512,110,91]];
const face = ['A','B','X','Y','LB','RB','LT','RT','▣','☰','L','R','▲','▼','◀','▶','X'];
const style = `<style>
#srd-scope{position:fixed;padding-bottom:24px;bottom:max(14px,var(--spawn-safe-area-bottom,0px));right:calc(18px + var(--spawn-chrome-reservation-right-inset,50px));width:min(232px,34vh,38vw);z-index:9997;pointer-events:none;user-select:none;font:700 clamp(11px,1.9vh,14px)/1.2 monospace;color:#fff;isolation:isolate;--lit:#63ffd3;--dim:#8e9baf}
#srd-scope.flight{width:min(190px,25vh,26vw);bottom:9px;right:17px}
#srd-scope .shell{position:relative;aspect-ratio:1024/704;background:center/100% 100% no-repeat url('${art}');margin:0 2% -9%}
#srd-scope .lamp{position:absolute;display:grid;place-items:center;translate:-50% -50%;aspect-ratio:1;border-radius:50%;background:var(--lit);color:#07172a;opacity:0;box-shadow:0 0 7px #33f8cc,0 0 2px 1px white;transition:opacity 150ms ease-in;font-size:.92em}
#srd-scope .cross{font-size:.7em;border-radius:18%}
#srd-scope .shoulders{display:grid;grid-template-columns:23% 23%;justify-content:space-between;gap:2px;padding:0 12%;margin-bottom:-2%;position:relative;z-index:1}
#srd-scope .edge{text-align:center;background:#141729;color:#fff;border:1px solid #bea786;border-radius:4px;line-height:1.04;transition:background-color 150ms}
#srd-scope [data-active]{opacity:1;background:var(--lit);color:#051826;transition:none;box-shadow:0 0 7px #38ffce,0 0 1px 1px white}
#srd-scope .stick{position:absolute;translate:-50% -50%;aspect-ratio:1;width:10%;border:2px solid var(--lit);border-radius:50%;background:#07394d9e;opacity:0;box-sizing:border-box;box-shadow:0 0 4px #000}
#srd-scope .strip{display:flex;align-items:center;position:absolute;bottom:0;right:0;container-type:inline-size;box-sizing:border-box;width:clamp(min(44ch,100vw - 94px),calc(var(--chars,14) * 1ch + 24px),min(68ch,100vw - 94px));border:1px solid #a28055;border-left:3px solid #f6c177;border-right:3px solid #f6c177;background:#090b18f5;box-shadow:0 2px 3px #080916;height:24px;padding:0 4px;color:var(--lit);font-size:.98em;text-align:center;white-space:nowrap;letter-spacing:normal}
#srd-scope .strip span{flex:1 0 auto;padding:0 3px;font-size:min(1em,calc((100cqw - 14px) * 1.58 / var(--chars,14)))}#srd-scope .strip span+span{color:#ffcd83;border-left:1px solid #706455}
#srd-scope .tag{text-align:center;position:absolute;left:27%;width:46%;top:74%;color:#dbecff;text-shadow:1px 1px 2px black;background:#0c1126de;font-size:.86em}
@media(max-height:590px){#srd-scope.flight{right:66px}} @media(pointer:coarse){#srd-scope.flight{bottom:min(34vh,143px);right:64px}}
</style>`;
export function makeScope(container) {
  const root = document.createElement('div'); root.id='srd-scope';
  const key = i=>`data-bit="${i}"`;
  root.innerHTML=style+`<div class="shoulders">${[6,7,4,5].map(i=>`<span class="edge" ${key(i)}>${names[i]}</span>`).join('')}</div><div class="shell">${dots.map((p,i)=>!p?'':`<span class="lamp ${i>=12&&i<16?'cross':''}" ${key(i)} style="left:${100*p[0]/1024}%;top:${100*p[1]/704}%;width:${100*p[2]/1024}%">${face[i]}</span>`).join('')}${[10,11].map(i=>`<span class="stick" style="left:${100*dots[i][0]/1024}%;top:${100*dots[i][1]/704}%"></span>`).join('')}<div class="tag"></div></div><div class="strip"><span>WAITING</span><span>GAME —</span></div>`;
  container.appendChild(root);
  const lamps=names.map((_,i)=>root.querySelector(`[data-bit="${i}"]`)), caps=root.querySelectorAll('.stick'), [raw,game]=root.querySelectorAll('.strip span'), tag=root.querySelector('.tag');
  let current, mapping, prev=[], last='', lastGame=0, keys='', lastRaw=0, sticks=[0,0], base=[];
  // The anchored strip grows to the left for chords. Fit both monospace readings
  // on one line without measuring the DOM in the controller polling loop.
  const strip = raw.parentElement;
  const text=(el,s)=>{
    if(el.textContent===s)return;
    el.textContent=s;
    if(el!==tag)strip.style.setProperty('--chars',String(raw.textContent.length+game.textContent.length));
  };
  const off=window.spawn.on('event',(n,p)=>{
    if(n!=='scopeInput')return;
    text(game,'GAME '+p); game.style.opacity='1'; lastGame=performance.now();
  });
  return {
    remove(){off?.();root.remove()},
    sample(pad,t,flight,paused){
      if(root.classList.contains('flight')!==flight)root.classList.toggle('flight',flight);
      if(lastGame && t-lastGame>1300){game.style.opacity='.68'; lastGame=0}
      const id=pad?.index??-1, axes=pad?.axes??[], buttons=pad?.buttons??[];
      // The sample says what reached this window, not whether hardware is powered.
      const mode=pad ? pad.mapping==='standard'?'XBOX':'RAW' : paused?'prompt':'waiting';
      if(id!==current || mapping!==mode){
        mapping=mode;
        current=id;last='';keys='';lastRaw=0;base=Array.from(axes);
        text(tag,!pad?'NO SIGNAL':mode+' '+(id+1));
        text(raw,pad?'PAD —':paused?'TAP D-PAD ↓':'WAITING');raw.style.opacity='1';
      }
      if(!pad&&!prev.length&&!sticks[0]&&!sticks[1])return;
      let down='',axis='';
      for(let i=0;i<Math.max(buttons.length,prev.length);i++){
        const b=buttons[i], v=b?.value??0, active=!!b?.pressed||v>.08;
        if(prev[i]!==active){lamps[i]?.toggleAttribute('data-active',active);prev[i]=active}
        if(active)down+=(down?' + ':'')+'B'+i+(names[i]?' '+names[i]:'');
      }
      if(!pad)prev=[];
      for(let j=0;j<2;j++){
        const x=Math.round(10*(axes[j*2]||0)),y=Math.round(10*(axes[j*2+1]||0)),k=x*30+y;
        if(sticks[j]!==k){sticks[j]=k;caps[j].style.opacity=k?'1':'0';caps[j].style.transform=`translate(${x*5}%,${y*5}%)`}
        if(Math.abs(x)+Math.abs(y)>2)axis+=(axis?' ':'')+(j?'R':'L')+(x>2?'→':x< -2?'←':'')+(y>2?'↓':y< -2?'↑':'');
      }
      for(let i=4;i<axes.length;i++)if(Math.abs(axes[i]-(base[i]??0))>.25)axis+=' AX'+i+(axes[i]>base[i]?'+':'−');
      const reading=down||axis;
      if(reading){if(keys!==reading){last=reading;text(raw,last);raw.style.opacity='1'}lastRaw=t}
      else if(lastRaw && t-lastRaw>900){lastRaw=0;raw.style.opacity='.72'}
      keys=reading;
    }
  };
}
