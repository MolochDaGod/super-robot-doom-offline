// Inline fx programs shared by guns and mechs.
export const SPARKS = `fx
pop spark burst=16..22 life=.25..0.5 v=sdir()*(4..9) size=.05..0.1 acc=grav()*.8+drag(1.5) col=<%r|4,%g|2.5,%b|1> a=1>0 sz=$size r=sprite(ember,add,velocity,.03)
pop flash burst=1 life=.12 size=1.1 col=<%r|4,%g|2.5,%b|1> a=1>0 sz=$size r=sprite(soft-disc,add)`;
export const BOOM = `fx
pop fire burst=26 life=.5..1 v=sdir()*(2..6)+up(1..3) size=.8..1.8 acc=buoy(1.5)+drag(2) col=hdr(4.5,2.2,.6)>.4:hdr(2.2,.7,.15)>hdr(.4,.1,.03) a=1>.6:.8>0 sz=$size*(.6>1.6) rot=spin(.4) r=sprite(flame-wisp,add)
pop smoke burst=14 life=1.4..2.4 v=sdir()*(1..3)+up(1.5..3) size=1.2..2.2 acc=buoy(.8)+drag(1.2) col=<.18,.16,.15> a=0>.5:.15>.6:.25>0 sz=$size*(.7>2.4) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop debris burst=18 life=.8..1.5 v=sdir()*(5..12)+up(3..6) size=.08..0.2 acc=grav()*1.2 col=hdr(3,1.4,.4)>hdr(.5,.2,.1) a=1>0 sz=$size floor=bounce(.3) r=sprite(ember,add,velocity,.04)
pop glow burst=1 life=.5 g=1>0 r=light(<1,.55,.24>,$g*60,16)`;
export const TRAIL = `fx
pop flame rate=70 life=.15..0.3 v=sdir()*.5 size=.3..0.5 acc=drag(2) col=hdr(4,2,.5)>hdr(1,.3,.05) a=1>0 sz=$size*(1>.3) r=sprite(flame-wisp,add)`;
export const POP = `fx
pop fire burst=10 life=.3..0.6 v=sdir()*(1.5..4) size=.5..1 acc=buoy(1.5)+drag(2) col=hdr(4.5,2.2,.6)>hdr(1.2,.3,.05) a=1>0 sz=$size*(.6>1.4) r=sprite(flame-wisp,add)
pop spark burst=12 life=.3..0.7 v=sdir()*(4..8)+up(2) size=.05..0.1 acc=grav()*.9 col=hdr(5,3,1) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)`;
export const BURN = `fx
pop flame rate=40 on=disc(1.2) life=.5..1 v=up(2..4)+cone(25)*(.3..1) size=.6..1.2 acc=curl(.5)+buoy(2)+drag(1.5) sz=$size*(.5>1:.3>.2) col=hdr(4.6,2.6,.8)>hdr(1.8,.5,.1)>hdr(.5,.1,.03) a=0>.1:1>.7:.8>0 rot=spin(.3) r=sprite(flame-wisp,add)
pop smoke rate=10 on=disc(1) life=2..3.5 v=up(2.5..4) size=1..1.8 acc=buoy(.8)+curl(.3)+drag(.6) sz=$size*(.7>3) col=<.12,.11,.1> a=0>.5:.15>.7:.25>0 rot=spin(.15) r=sprite(smoke-puff,alpha)
pop glow n=1 at=disc(.5).c(1.5) g=fire() r=light(<1,.5,.2>,$g*25,14)`;
export const BIGBOOM = `fx
pop fire burst=50 life=.6..1.3 v=sdir()*(4..11)+up(2..5) size=1.4..3 acc=buoy(1.5)+drag(2.2) col=hdr(5,2.6,.7)>.35:hdr(2.4,.8,.15)>hdr(.4,.1,.03) a=1>.6:.8>0 sz=$size*(.6>1.8) rot=spin(.4) r=sprite(flame-wisp,add)
pop smoke burst=24 life=2..3.5 v=sdir()*(2..5)+up(2..5) size=2..3.5 acc=buoy(.8)+drag(1.2) col=<.15,.13,.12> a=0>.55:.15>.6:.25>0 sz=$size*(.7>2.6) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop debris burst=36 life=1..2 v=sdir()*(8..18)+up(5..9) size=.1..0.25 acc=grav()*1.2 col=hdr(3,1.4,.4)>hdr(.5,.2,.1) a=1>0 sz=$size floor=bounce(.3) r=sprite(ember,add,velocity,.05)
pop glow burst=1 life=.8 g=1>0 r=light(<1,.55,.24>,$g*120,30)`;
