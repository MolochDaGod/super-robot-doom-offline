// Orthographic captures of each full-detail hull (including its glowing faces).
// Local XYZ extrema, deck height, tower station and lossless 2x2 atlas.
const plates = {
  island:[-1.501865,.2,-1.23722,1.506066,3.4,1.488387,1.65,.1,'/cdn/value.bb6dc46f9193c4faa5556e2cace22c69e3b63642308e76e9d87788ad7786903a.webp'],
  islandship:[-.819664,.15,-2.025508,.823402,2.95,2.04,1.62,-.09,'/cdn/value.752dee97b91599a5d1ab7811b651a4a5c44d3b0f8b75cd94a361704c3f397c3d.webp'],
  frigate:[-.46,.8,-1.75,.76,2.1,1.63,1.39,.525,'/cdn/value.8309577fe4a598f1c8cb6556a8aea4264a7eab136863a5a66bfcd28052fbd44b.webp'],
  warship:[-.7,.45,-1.92,.7,2.52,1.964618,1.14,.83,'/cdn/value.9b9d85872ee394d6b4d91e869c82ab8364eda4bc0dea534b39e6b82a62646647.webp']
};
export function shipCards(ctx,kind) {
  const [x,y,z,X,Y,Z,deck,bridge,texture] = plates[kind] ?? plates.frigate;
  const uvs=[];
  ctx.albedo({texture,pbr:false});
  ctx.color('#ffffff');
  ctx.roughness(1);
  function card(u,v,a,b,c,d) {
    const l=u+16/1024,r=u+496/1024,t=v+496/1024,h=v+16/1024;
    ctx.tri(...a,...b,...c); ctx.tri(...a,...c,...d);
    uvs.push(l,h,r,h,r,t,l,h,r,t,l,t);
  }
  // Side (+X), deck (+Y), bow (-Z). Cross at the spire to keep a single mast in silhouette.
  card(0,.5,[0,y,Z],[0,y,z],[0,Y,z],[0,Y,Z]);
  card(.5,.5,[x,deck,Z],[X,deck,Z],[X,deck,z],[x,deck,z]);
  card(0,0,[X,y,bridge],[x,y,bridge],[x,Y,bridge],[X,Y,bridge]);
  return {uvs};
}
