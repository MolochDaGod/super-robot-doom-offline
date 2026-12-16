// A pair of Tibetan tingsha on one cord, worn at pilot and living-armor scale.
export function tingsha(ctx, x, y, z, k) {
  const brass = '#ffc251', shine = '#ffea9d', dark = '#905320';
  for (const side of [-1, 1]) {
    const N = 16, dx = side*.092 - .067, dz = -.094 + side*.024, dy = -.24 - side*.036;
    const knot = [dx,dy+.06,dz];
    function lathe(offset, profile, droop, tilt) {
      function pt([h,r], i) {
        const a = i*2*Math.PI/N, u = Math.sin(a)*r, v = Math.cos(a)*r;
        return [x+k*(offset[0]+u+droop[0]*h),y+k*(offset[1]+h+tilt*u-.17*v),z+k*(offset[2]+v+droop[1]*h)];
      }
      for(let j=1;j<profile.length;j++) {
        const lo=profile[j-1], hi=profile[j];
        for(let i=0;i<N;i++) {
          ctx.color(hi[2]==='stud' ? i%2 ? dark : shine : hi[2]);
          ctx.quad(...pt(lo,i),...pt(lo,i+1),...pt(hi,i+1),...pt(hi,i));
        }
      }
    }
    const L=-knot[1];
    lathe(knot, [[0,.01],[.01,.018,brass],[.027,.022,'#ce4129'],[.044,.013,'#fe7545'],[.046,.013,brass],[.067,.022,'#128681'],[.083,.012,'#4debdc'],[.088,.01,brass],[L,.009,'#982432']],[-dx/L,-dz/L],0);
    lathe([dx,dy,dz],[[.025,0],[0,.083,dark],[-.009,.09,'#542812'],[-.008,.101,brass],[.003,.103,shine],[.014,.098,brass],[.018,.092,dark],[.032,.071,'stud'],[.036,.068,brass],[.044,.042,'#6e562e'],[.052,.029,shine],[.064,.019,brass],[.064,0,shine]], [0,0], side*.17);
  }
}
