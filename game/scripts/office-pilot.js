// the little pilot in the front office (creator 2026-11-18): no mech, just a person pottering around,
// walking from box to box and the terminal, poking at each one. local positions are the office's.
const STOPS = [
  { x: -1.15, z: -0.95, face: 180 }, // the terminal on the desk
  { x: 0.75, z: -0.85, face: 160 },  // the crate stack
  { x: 0.95, z: 0.05, face: 90 },    // the lone box by the wall
  { x: -0.2, z: 0.2, face: 200 },    // middle of the floor, looking at the board
];
const SPEED = 0.55, POKE_MS = 2600; // my picks: an unhurried shuffle, a poke and a think at each stop
export function update(ctx, dt) {
  const s = ctx.self.session, me = ctx.self, home = me.state.home;
  if (!home) return ctx.sleep(5);
  // The pottering routine only plays while someone is at the office or on deck.
  if ((s.checkAt ?? 0) <= ctx.now()) {
    const office = me.id.startsWith('office_');
    if (!ctx.place.players.some(p => (!office && p.state.screen && p.state.screen!=='desk') || (office && p.state.screen === 'desk') ||
        (Math.abs(p.feetPosition.y-home.y)<12 && Math.abs(p.feetPosition.z-home.z)<28))) return ctx.sleep(.5);
    s.checkAt = ctx.now()+1000;
  }
  if(me.id.startsWith('deck_') && me.state.stops)return promenade(ctx,me,home);
  const LIST = me.state.stops ?? STOPS, rig = me.state.rig !== false; // Norich (a centaur, no humanoid rig) brings his own stops
  if (s.i == null) { s.i = 0; s.waitTo = 0; s.mode = "walk"; if (rig) me.anim.base = { clip: "Walk", loop: true }; }
  const now = ctx.now(), stop = LIST[s.i % LIST.length];
  const goal = { x: home.x + stop.x, z: home.z + stop.z }, p = me.feetPosition;
  if (s.mode === "walk") {
    const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { s.mode = "poke"; s.waitTo = now + (me.state.pokeMs ?? POKE_MS); me.rotation = { yaw: stop.face }; if (rig) { me.anim.base = { clip: "Idle", loop: true }; me.anim.act = { clip: "cdn/clip-point.glb", loop: false, weight: 1 }; } return ctx.sleep((s.waitTo-now)/1000); }
    const step = Math.min(d, (me.state.speed ?? SPEED) * dt);
    me.feetPosition = { x: p.x + dx / d * step, y: home.y + (rig ? 0 : Math.abs(Math.sin(now / 160)) * 0.025), z: p.z + dz / d * step }; // a centaur's hoof-beat bob
    me.rotation = { yaw: Math.atan2(-dx, -dz) * 180 / Math.PI };
  } else if (now >= s.waitTo) {
    s.i = (s.i + 1 + Math.floor(ctx.random() * 2)) % LIST.length; s.mode = "walk";
    if (rig) { me.anim.act = null; me.anim.base = { clip: "Walk", loop: true }; }
  }
}

function promenade(ctx,me,home) {
  const t=ctx.now(), key=me.id, list=me.state.stops, rig=me.state.rig!==false;
  let leg=ctx.place.state[key];
  if(!leg || t>=leg.rest || leg.at>t){
    const p=me.feetPosition;
    let i=Math.floor(ctx.random()*(list.length-(leg?1:0)));
    if(leg && i>=leg.i)i++;
    const b=list[i], x=home.x+b.x, z=home.z+b.z, dx=x-p.x,dz=z-p.z;
    const end=t+Math.max(100,Math.hypot(dx,dz)*1000/me.state.speed);
    leg={i,a:p.x,b:p.z,x,z,yaw:Math.atan2(-dx,-dz)*180/Math.PI,face:b.face,at:t,end,rest:end+me.state.pokeMs*(.3+.7*ctx.random())};
    ctx.place.state[key]=leg;
  }
  const moving=t<leg.end, u=moving?(t-leg.at)/(leg.end-leg.at):1;
  if(me.session.pose!==leg.at+Number(moving)){
    me.session.pose=leg.at+Number(moving);me.rotation={yaw:moving?leg.yaw:leg.face};
    if(rig){me.anim.act=moving?null:{clip:'cdn/clip-point.glb',loop:false};me.anim.base={clip:moving?'Walk':'Idle',loop:true};}
  }
  me.feetPosition={x:leg.a+(leg.x-leg.a)*u,z:leg.b+(leg.z-leg.b)*u,y:home.y+(moving&&!rig?.025*Math.abs(Math.sin(t/160)):0)};
  if(!moving)ctx.sleep((leg.rest-t)/1000);
}
