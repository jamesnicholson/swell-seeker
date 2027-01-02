const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uNoise; uniform float uT, uScroll, uTube, uH, uClose; uniform vec3 uCam; uniform float uDir; uniform vec4 uSurf; uniform vec3 uSun; uniform float uTall, uOX, uChop;
#define SUN uSun
#define SUNAZ atan(uSun.x,-uSun.z)
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.-.5; }
uniform vec3 uW[12], uGlow, uFoamT, uAmb; uniform float uSunny, uBed, uRain, uHaze, uWind, uDrift, uBolt, uCover;
#define W uW
const vec3 F[7]=vec3[7](vec3(44,98,138),vec3(78,136,170),vec3(118,172,196),vec3(162,206,218),vec3(204,231,234),vec3(236,248,244),vec3(255,255,255));
vec3 water(float v,vec2 p){ return W[int(clamp(floor(v*12.+bayer(p)*.42),0.,11.))]/255.; }
vec3 foam(float v,vec2 p){ float q=clamp(floor(v*7.+bayer(p)*.35),0.,6.); return mix(W[int(4.+q*.7)]/255.,F[int(q)]/255.,.45+.55*q/6.)*uFoamT; }
#define WARM (min(vec3(255,238,196)*uGlow/255.,vec3(1.)))
`;
export const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aS; layout(location=3) in float aE; out float vE;
uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec4 vS;
void main(){ vP=aP; vN=aN; vS=aS; vE=aE; gl_Position=uVP*vec4(aP,1.); }`;

// open-sea colour, shared by the backdrop and the flat parts of the mesh so the seam never shows
const SEA = `
vec3 seaCol(vec3 p,float dist,vec2 fc){
  float z=p.z+uScroll, wx=uDir*p.x+uOX, near=1.-smoothstep(10.,60.,dist), far=smoothstep(25.,260.,dist), close_=1.-smoothstep(5.,17.,dist);
  // wavelets: two crossing sets of small swells, each with a lit back, a dark front and a thin bright crest
  float w1=texture(uNoise,vec2(wx*.030+uT*.010,z*.105+uT*.012)).r, w2=texture(uNoise,vec2(wx*.075-uT*.016,z*.23+uT*.026)).g, big=texture(uNoise,vec2(wx*.008,z*.022+uT*.004)).a;
  float hgt=w1*.62+w2*.38, slope=hgt-(texture(uNoise,vec2(wx*.030+uT*.010,(z+.55)*.105+uT*.012)).r*.62+texture(uNoise,vec2(wx*.075-uT*.016,(z+.55)*.23+uT*.026)).g*.38);
  float v=.215+.15*far+(big-.5)*.10+(hgt-.5)*.20*mix(.45,1.,near)+slope*.75*near;
  vec3 dir=normalize(p-uCam); float toSun=dot(normalize(vec2(dir.x,dir.z)),normalize(SUN.xz)), path=smoothstep(.955,1.,toSun)*uSunny;
  // the board sits in the water: soft shade beneath, rings spreading away
  vec2 q=(p.xz-uSurf.xy)*vec2(.8,1.); float d=length(q), r=fract(d*.85-uT*.42), fade=uSurf.z*(1.-smoothstep(.7,3.6,d));
  v-=.075*uSurf.w*(1.-smoothstep(.3,1.1,length((p.xz-uSurf.xy)*vec2(.55,1.4))));
  v+=uChop*(slope*1.1*near+(w2-.5)*.12); // wind-torn water
  v+=fade*(smoothstep(.0,.10,r)*(1.-smoothstep(.16,.34,r))*.14-.05*smoothstep(.5,.8,r));
  { float cs=texture(uNoise,vec2(wx*.0036-uDrift*2.4,z*.0062+uDrift*.5)).a, part=smoothstep(-.4,.2,uCover)*(1.-smoothstep(.6,.95,uCover))*uSunny; v-=.055*part*smoothstep(.50,.58,cs)*smoothstep(9.,30.,dist); } // shadows of the clouds, sliding over the sea
  vec3 c=water(v,fc);
  if(uBed!=0.&&dist<120.){ float dk=texture(uNoise,vec2(wx*.034,z*.075)).a, ca=texture(uNoise,vec2(wx*.10+slope*.12+uT*.008,z*.20+slope*.2)).b, clear=(1.-smoothstep(25.,120.,dist))*abs(uBed); // the bottom shows through: coral heads, or sand with light playing on it
    if(uBed>0.){ float reef=smoothstep(.54,.72,dk+(w2-.5)*.10)+bayer(fc)*.5; if(reef>.5) c=mix(c,(reef>.95?W[1]*.8+vec3(6,16,10):W[2]*.7+vec3(6,30,24))/255.,.50*clear); else if(ca>.80+bayer(fc)*.10) c=mix(c,W[7]/255.,.34*clear*(1.-.7*close_)); }
    else { c=mix(c,W[7]/255.,.22*clear*step(.5,smoothstep(.42,.66,dk)+bayer(fc)*.8)); if(ca>.80+bayer(fc)*.12) c=mix(c,W[8]/255.,.26*clear*(1.-.8*close_)); } }
  // sky in the water: peach towards the horizon and on tilted facets
  float sky=smoothstep(.56,.74,hgt+slope*1.6+far*.13+path*.10); 
  if(far>.12&&sky>.55-.2*far) c=mix(c,mix(W[8],W[9]*uGlow,smoothstep(.75,.99,toSun))/255.,.30+.35*far);
  float g=texture(uNoise,vec2(wx*.055+uT*.013,z*.32-uT*.02)).r, g2=texture(uNoise,vec2(wx*.13-uT*.02,z*.5+uT*.03)).g;
  float g3=texture(uNoise,vec2(wx*.36+uT*.03,z*1.5-uT*.05)).r; // right under the camera a glint would be a slab: break it into small ones
  float gc=g-close_*(.01+.20*(1.-g3));
  if(gc>.83&&near>.05) c=W[7]/255.;
  if(gc>.885&&near>.05) c=W[9]/255.;
  if(uChop>.05){ float cap=texture(uNoise,vec2(wx*.060+uT*.016,z*.26+uT*.05)).r*.72+texture(uNoise,vec2(wx*.42,z*1.1+uT*.09)).r*.28, t=.80-.07*uChop+.07*(1.-smoothstep(5.,16.,dist)); c=mix(c,W[5]/255.,.22*uChop); if(cap>t&&dist<190.) c=cap>t+.045?F[5]*uFoamT/255.:W[8]/255.; }
  if(uRain>.02&&near>.05){ vec2 rp=vec2(wx,z*1.6)*6.5, id=floor(rp); float h=fract(sin(dot(id,vec2(12.98,78.23))+floor(uT*7.+fract(id.x*.37)*7.)*3.1)*43758.5); if(h>1.-.05*uRain*near*smoothstep(3.,9.,dist)&&length(fract(rp)-.5)<.36) c=mix(c,W[8]/255.,.75); } // drops landing
  if(path>.02){ float core=smoothstep(.975,1.,toSun), k=g*.50+g2*.50+core*.17+path*.05-.05*far-.05*(1.-uSunny)-.26*max(uCover-.42,0.); k-=close_*(.01+.22*(1.-g3)); float low=smoothstep(1.02,1.40,uGlow.r/uGlow.b); // the lane of light is the colour of the sun: near white by day, peach only when it is low
    vec3 g0=mix(mix(W[7],W[9],core)/255.,mix(vec3(150,110,140),vec3(240,150,124),core)*uGlow/255.,low), g1=mix(mix(W[10],vec3(255,250,232),.45)/255.,vec3(255,200,148)*uGlow/255.,low);
    if(dist>130.){ float b=bayer(fc)*.5; if(core+b*.6+(w1-.5)*.8>.55) c=mix(c,g1,.55); }
    else { if(k>.79) c=g0; if(k>.84) c=g1; if(k>.90) c=vec3(255,246,214)/255.; } }
  return c;
}`;
export const MESH_FS = HEAD + SEA + `
in vec3 vP; in vec3 vN; in vec4 vS; in float vE; out vec4 o; uniform float uWhite, uFoam;
void main(){
  vec2 fc=gl_FragCoord.xy; vec3 N=normalize(vN), Vw=uCam-vP; float dist=length(Vw); Vw/=dist;
  float sf=vS.x-uScroll, age=vS.y, row=vS.z, hol=vS.w, h=vP.y/uH, x=vP.x;
  float close=mix(1.0,uClose,hol);                       // age at which this section is all foam
  float face=smoothstep(3.6,6.,row)*(1.-smoothstep(18.,20.5,row));
  float outer=smoothstep(13.1,13.7,row);
  // --- flow: long streaks drawn up the face, sheared down the line
  float shear=x+sf*.16;
  float st=texture(uNoise,vec2(shear*.085,sf*.016)).r, st2=texture(uNoise,vec2(shear*.21,sf*.035)).g, chop=texture(uNoise,vec2(x*.05,sf*.11)).r;
  float ndv=abs(dot(N,Vw)), lam=max(dot(N,normalize(vec3(.35,.8,.45))),0.);
  // --- body colour: deep navy trough to glassy turquoise under the crest
  float hh=clamp(h,0.,1.05), v=.13+.36*smoothstep(-.02,.95,hh)+.10*lam;
  v+=(st-.5)*.34*mix(.7,1.,hh)+(st2-.5)*mix(.22,.13,hh)+(chop-.5)*.10;
  float thin=smoothstep(.52,1.,hh)*exp(-pow((age+.25)/1.5,2.))*(1.-outer); v+=thin*.27;            // sun through the lip
  v+=pow(1.-ndv,3.)*.16; v+=uChop*((chop-.5)*.34+(st2-.5)*.16-.04);
  // upright view faces the sun: light pours through the top of the wave, in shafts that follow the ribs
  float back=uSunny*uTall*pow(max(dot(-Vw,normalize(SUN*vec3(1.,.55,1.))),0.),5.)*(1.-outer)*smoothstep(.34,.95,hh)*smoothstep(-5.,-.6,age); v+=back*(.10+.34*smoothstep(.42,.72,st));
  // --- the sun. It stands behind the wave, so it comes to us two ways: as a lane of glitter down the face beneath it, and through the water where the wave is thin
  vec3 L=normalize(SUN); float under=dot(normalize(-Vw.xz),normalize(L.xz)), lane=smoothstep(.90,1.,under), wide=smoothstep(.45,1.,under), clear=uSunny*(1.-.75*smoothstep(.35,.9,uCover))*(1.-uRain);
  float gx=texture(uNoise,vec2(shear*.34+.03,sf*.22+uT*.06)).g-texture(uNoise,vec2(shear*.34-.03,sf*.22+uT*.06)).g, gy=texture(uNoise,vec2(shear*.42-uT*.03,sf*.62+uT*.09)).r; // which way each little facet leans
  float open_=(1.-outer)*(1.-smoothstep(.2,.9,age)*hol), spark=clear*open_*face*(1.-.12*(1.-smoothstep(4.,9.,dist)))*(gy*.76+abs(gx)*.42+.165*lane*lane+.03*wide+.05*smoothstep(.15,.6,hh)-.10*smoothstep(.7,1.,hh)-.02*uChop);
  float ray=smoothstep(.50,.78,texture(uNoise,vec2(shear*.055-uT*.010,sf*.004+uT*.006)).r), glowIn=clear*open_*smoothstep(.46,1.,hh)*smoothstep(-6.,-1.2,age)*(.35+.65*wide)*(.45+.75*ray); // shafts through the upper wave
  v+=.10*glowIn;
  { float over=max(v-.56,0.); v=min(v,.56)+.30*(1.-exp(-over*1.7))+(st-.5)*.30*smoothstep(.45,1.,hh)*smoothstep(0.,.3,over)*(1.-outer); } // the brightest water is still water: it eases off below white and keeps its streaks
  // --- barrel interior
  float in_=smoothstep(5.,7.5,row)*(1.-smoothstep(13.,13.4,row))*smoothstep(.12,.75,age)*(1.-smoothstep(close-.1,close+.5,age))*hol;
  float deep=smoothstep(.2,close+.1,age);
  float ceil_=smoothstep(8.2,10.5,row);
  float rib=texture(uNoise,vec2(shear*.16+.3,sf*.022)).r;
  float iv=mix(.40,.05,pow(deep,.7))+(rib-.45)*.5*mix(1.,.6,deep)+ceil_*(.42*(1.-deep)+.16)*smoothstep(.35,.8,rib+.15);
  iv+=uTube*(.05+.10*smoothstep(.62,.8,rib));
  { float over=max(iv-.50,0.); iv=min(iv,.50)+.30*(1.-exp(-over*1.6)); } // the ceiling glows, it does not burn out
  v=mix(v,iv,in_);
  // light bent by the surface dances in a net: on the lower face, and across the ceiling of the tube
  float net=min(texture(uNoise,vec2(shear*.070+uT*.012,sf*.075+uT*.021)).b,texture(uNoise,vec2(shear*.083-uT*.015,sf*.066-uT*.013)).b), ca=smoothstep(.60,.80,net)*clear;
  v+=ca*mix(.045*face*smoothstep(.75,.2,hh)*open_,.10*(1.-.8*deep)*(.4+.6*ceil_),in_);
  float led=0.; if(vE>.2&&row<9.){ float q=vE-4., on=smoothstep(.2,1.2,vE)*(1.-in_*.55)*(1.-smoothstep(5.,8.6,row)); // a double-up: the top of the first wave is a shelf in the face. It catches the sky, and the second wave stands in shade on the back of it
    v+=on*(.20*smoothstep(-1.5,-.5,q)*(1.-smoothstep(-.1,.8,q))-.15*smoothstep(.1,.9,q)*(1.-smoothstep(1.3,2.6,q))); led=on*smoothstep(.62,.12,abs(q+1.1+(st2-.5)*.7+(chop-.5)*.5)); }
  vec3 c=water(v,fc);
  { float q=(glowIn*(.55+.6*hh)+.9*thin*clear*(.4+.6*wide))*smoothstep(.62,1.,hh)*(.45+.95*smoothstep(.40,.68,st))+bayer(fc)*.20; if(q>.80) c=mix(c,WARM,.16); if(q>1.10) c=mix(c,WARM,.34); } // the sun itself, through the thin of the lip
  if(spark>.80) c=mix(c,WARM*W[9]/200.,.55); if(spark>.88) c=mix(W[10]/255.,WARM,.7); if(spark>.955) c=vec3(1.,.995,.95);
  float seaMix=1.-smoothstep(2.4,4.6,row)+smoothstep(18.6,20.4,row);
  float seam=smoothstep(.24,.76,seaMix+(texture(uNoise,vec2(x*.03,sf*.16)).r-.5)*.30); if(seam>.02){ vec3 sc=seaCol(vP,dist,fc); c=mix(c,sc,clamp(floor(seam*5.+.5+bayer(fc)*.9)/5.,0.,1.)); } // the face eases into the flat sea over a few steps, so neither shows through the other in slivers
  // --- foam
  float close_=1.-smoothstep(5.,17.,dist), front=(1.-smoothstep(.1,.9,age))*(1.-outer), pull0=(st-.5)*.10+(chop-.5)*.05; // on the clean face old foam is drawn out into threads as the water climbs, never a net
  float lace=mix(texture(uNoise,vec2(x*.13+(st2-.5)*.09,sf*.10+(chop-.5)*.10)).b,texture(uNoise,vec2(shear*.17+pull0,sf*.036+pull0*.5)).b,front), fine=mix(texture(uNoise,vec2(x*.31+(chop-.5)*.14,sf*.23+(st2-.5)*.14)).b,texture(uNoise,vec2(shear*.40+pull0,sf*.085)).b,front), cloud=texture(uNoise,vec2(x*.10,sf*.09+uT*.05)).a, grain=texture(uNoise,vec2(x*.33,sf*.3)).a;
  float web=mix(lace*.65+fine*.35,lace*.38+fine*.50+st2*.12,max(close_,.5*smoothstep(.8,3.,age-close)));                           // ~1 on cell walls
  float fa=.0;
  fa+=(.07+.07*smoothstep(-3.,1.,age))*mix(1.,smoothstep(.42,.70,texture(uNoise,vec2(shear*.030+.4,sf*.020)).a)*(1.-.45*close_),front)*smoothstep(1.5,4.,row)*(1.-smoothstep(6.,8.5,row));                 // old foam lifting up the face
  fa+=smoothstep(-.55,.35,age)*smoothstep(12.,16.,row)*(1.-smoothstep(17.,19.5,row))*.62;            // breaking crest
  fa+=smoothstep(.05,.7,age)*outer*(1.-smoothstep(16.5,18.,row))*(.10+.42*st2)*smoothstep(-.1,1.6,age);                       // torn curtain
  float land=smoothstep(.72,1.,age);
  fa+=land*(1.-in_)*(smoothstep(.3,1.3,row)*(1.-smoothstep(4.6,5.6,row)))*(.62+.2*cloud)*exp(-max(age-close,0.)*.22)*uWhite; // apron
  float white=smoothstep(close-.75,close+.15,age)*smoothstep(1.6,3.,row)*(1.-smoothstep(18.2,20.4,row));
  fa+=white*1.1*exp(-max(age-close-2.5,0.)*.26)*uWhite;
  fa+=smoothstep(.6,2.5,age)*smoothstep(17.,18.,row)*.62*exp(-max(age-close,0.)*.16)*uWhite;          // foam trailing out the back
  fa+=uChop*.17*smoothstep(4.,7.,row)*(1.-outer)*(.5+chop); // wind foam streaked down the face
  fa*=uFoam;
  // the broken part boils: big heaps rolling down and forward over small ones, holes opening and closing between them
  float boil=max(white,land*(1.-in_)*(1.-smoothstep(4.6,5.6,row)))*exp(-max(age-close-1.6,0.)*.34), tum=uT*(.35+.25*hol), bs=sf*.085+tum*.16, bx=x*.075;
  float b0=texture(uNoise,vec2(bx,bs)).a*.62+texture(uNoise,vec2(x*.19+.4,sf*.21+tum*.30)).a*.38, b1=texture(uNoise,vec2(bx+.008,bs+.022)).a*.62+texture(uNoise,vec2(x*.19+.418,sf*.21+tum*.30+.045)).a*.38, heap=(b0-b1), f0=texture(uNoise,vec2(x*.52,sf*.46+tum*.5)).a, f1=texture(uNoise,vec2(x*.52+.03,sf*.46+tum*.5+.07)).a; heap+=(f0-f1)*.26;
  // behind it the foam comes apart: a sheet, then lace, then threads, stretching as it goes
  float old=max(age-close-1.2,0.), pull=1.+.16*min(old,8.), hole=texture(uNoise,vec2(x*.052/pull+.2,sf*.060-uT*.008)).a; fa-=smoothstep(.3,3.,old)*(.10+.62*smoothstep(.44,.66,hole))*step(3.,row);
  float thr=1.-fa;
  float pat=max(web,cloud*.95*step(.45,fa));
  float curtain=outer*step(row,16.6)*smoothstep(.1,.5,age)*(1.-white);
  if(curtain>.5) pat=st2*.55+texture(uNoise,vec2(x*.5,sf*.05)).r*.6;
  if(pat>thr){
    float fl=.34+.40*lam+(cloud-.5)*1.15+(grain-.5)*.5+min(pat-thr,.5)*.22;
    if(curtain>.5) fl=.34+min(pat-thr,.6)*.75+(st2-.5)*.6+.28*smoothstep(.3,1.,h);
    fl=mix(fl,.66+max(heap*2.5,-.20)+(b0-.5)*.55+(f0-.5)*.24+.14*lam+.10*smoothstep(.2,1.,h),boil*(1.-curtain)); // heaps lit on top, blue in the hollows
    if(in_>.4) fl-=.35+.2*deep;
    c=foam(fl,fc);
    float rim=clear*(fl+.35*boil*max(heap*4.,0.)+.22*wide*smoothstep(.5,1.,h)+bayer(fc)*.12); if(in_<.4&&rim>.98) c=mix(c,WARM,.55); // tops catch the sun
  } else if(in_<.5&&fa>.08){ float air=smoothstep(.34,.02,thr-pat); if(air+bayer(fc)*.45>.62) c=mix(c,(W[8]*.6+W[9]*.4)/255.*mix(vec3(1.),uFoamT,.6),.42); if(air+bayer(fc)*.2>.9) c=mix(c,W[9]/255.,.45); } // full of bubbles just under the lace: pale and milky
  if(fa<.17&&pat>thr) c=mix(c,W[8]/255.,.45);
  // bright broken edge of the falling lip
  float edge=smoothstep(.95,.3,abs(row-13.2)+(st2-.5)*1.7+(grain-.5)*.8)*smoothstep(-.12,.15,age)*(1.-white)*hol;
  if(edge>.45) c=foam(.60+.34*grain+(texture(uNoise,vec2(x*.55+(st2-.5)*.10,sf*.07)).r-.5)*.95+(st2-.5)*.35-.22*smoothstep(.75,.45,edge),fc); // ropes of falling water
  float crest=smoothstep(.9,.2,abs(row-16.)+(grain-.5)*1.5)*smoothstep(-1.1,-.1,age)*(1.-smoothstep(.2,1.,age)*.5);
  if(crest>.5) c=foam(.7+.4*grain,fc);
  if(led>.35){ float cr=led*.55+lace*.45+smoothstep(-3.2,-.4,age)*.16+bayer(fc)*.12; if(cr>.98) c=foam(.5+.4*grain,fc); else if(cr>.72) c=mix(c,W[9]/255.,.55); } // a bright line along its edge, which starts to crumble as the curl gets near
  // sun glitter on the glassy shoulder
  float gl=texture(uNoise,vec2(shear*.33,sf*.12+uT*.03)).r;
  if(face>.5&&in_<.3&&hh>.28&&gl-.10*(1.-smoothstep(4.,12.,dist))>.88-.05*hh&&age<.3) c=W[9]/255.;
  o=vec4(c,1.);
}`;
export const SKY_VS = `#version 300 es
layout(location=0) in vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,.9999,1.); }`;
export const SKY_FS = HEAD + SEA + `
in vec2 v; out vec4 o; uniform mat3 uRay; uniform vec4 uSwell; uniform vec2 uFoc;
uniform vec3 uS[9], uCloudT; uniform float uLand, uMoon;
#define S uS
float hsh(float n){ return fract(sin(n*91.73)*4375.5453); }
vec3 tone(float l){ vec3 c=l>.86?vec3(255,249,232)/255.:l>.68?vec3(255,230,204)/255.:l>.50?vec3(246,202,186)/255.:l>.32?vec3(212,174,190)/255.:l>.17?vec3(166,154,192)/255.:vec3(128,124,170)/255.; return mix(c,vec3(dot(c,vec3(.3,.55,.15))),.85*clamp(uCover+uHaze*.5,0.,1.))*uCloudT; }
// A bank of cumulus: each cloud is a heap of round puffs cut flat along its base and lit from where the sun is. D: how far off (m), which sets how fast it slides by as you travel.
void bank(inout vec3 c,vec2 fc,float az,float el,vec2 sun,float sd,float X,float D,float w,float b0,float bv,float s0,float seed,float far){
  el+=clamp(uCam.y-2.,-1.,9.)*3./D; /* climb, and the near ones sink more than the far ones */ if(el<b0-.02||el>b0+bv+s0*2.1) return; float x=az+X/D-uDrift*90./D, i0=floor(x/w), dens=clamp(.52+.55*uCover,.05,1.), by=bayer(fc);
  for(int j=-1;j<2;j++){ float id=i0+float(j)+seed, h=hsh(id); if(h>dens) continue;
    float h2=hsh(id+31.7), h3=hsh(id+57.1), h4=hsh(id+83.9), s=s0*(.55+.75*h2)*(1.+.40*max(uCover,0.))*min(1.,(dens-h)*7.+.25); vec2 q=vec2(x-(i0+float(j)+.5+(h3-.5)*.5)*w,el-b0-bv*h4)/s; if(abs(q.x)>1.55||q.y<-.06||q.y>1.25) continue;
    float n=texture(uNoise,q*.16+h*7.).a, n2=texture(uNoise,q*.55+h2*5.).r; if(q.y<.02+.07*(n2-.5)) continue; q+=vec2((n-.5)*.22,(n2-.5)*.14);
    float best=-1.; vec3 N=vec3(0.); for(int k=0;k<8;k++){ float t=float(k)/7., e=hsh(id*3.1+float(k)*7.3), a=sin(3.1416*t), r=.17+.22*a+.13*e*a; vec2 d=q-vec2((t-.5)*2.25+(e-.5)*.2,r*.45+a*(.16+.42*fract(e*7.7+h4))); float dd=dot(d,d); if(dd<r*r){ float z=sqrt(r*r-dd)+e*.12; if(z>best){ best=z; N=vec3(d,sqrt(r*r-dd))/r; } } }
    if(best<0.){ vec2 b=q/vec2(1.05,.46); if(dot(b,b)>1.) continue; N=vec3(q.x*.5,q.y*.7-.35,.7); } // the belly, so no cloud is an arch
    vec3 L=normalize(vec3(normalize(sun-vec2(az,el)+vec2(0.,.16)),.55)); float dark=smoothstep(.2,1.,uCover);
    float l=.47+.36*dot(N,L)+.20*q.y+.26*exp(-sd*3.)+(n2-.5)*.26+by*.08-.17*dark*(1.-q.y)+.4*uBolt*hsh(id+floor(uT*.4)); c=mix(tone(l),S[1]/255.*mix(vec3(1.),uCloudT,.5),far); }
}
void main(){
  vec2 fc=gl_FragCoord.xy; vec3 r=normalize(uRay*vec3(v.x*uFoc.x*uDir,v.y*uFoc.y,-1.));
  float az=atan(r.x,-r.z), el=r.y, sunAz=uDir*SUNAZ;
  for(int i=0;i<2;i++){ float zl=i==0?uSwell.x:uSwell.z, k=i==0?uSwell.y:uSwell.w; if(k<.01||r.z>-.02) continue; // the next swells of the set, standing up out of the sea
    float t=(zl-uCam.z)/r.z; vec3 q=uCam+r*t; float wx=uDir*q.x+uOX, n=texture(uNoise,vec2(wx*.004+float(i)*.37,.4)).a, top=k*(.75+.5*n); if(t<0.||q.y>top||q.y<0.) continue;
    float g=q.y/top, st=texture(uNoise,vec2(wx*.05,q.y*.12+uT*.02)).r; vec3 c=water(.10+.20*g+.10*(st-.5)+(g>.78?.42:0.),fc); o=vec4(mix(c,S[1]/255.,(i==0?.10:.26)+uHaze*.42),1.); return; }
  if(el<-.0005){ float d=uCam.y/-r.y; vec3 HZ=mix(mix(W[6],S[1],.35),S[1],smoothstep(.5,.0,abs(az-SUNAZ))*uSunny)/255.; vec3 p=uCam+r*d; o=vec4(d>900.?HZ:mix(seaCol(p,d,fc),HZ,max(step(.6+bayer(fc)*.6,smoothstep(120.,620.,d)),floor(.9*uHaze*smoothstep(8.,190.,d)*6.+.5+bayer(fc)*.9)/6.)),1.); return; }
  az*=uDir; // sky and land keep their place whichever way the wave peels
  float sd=acos(clamp(dot(r,SUN),-1.,1.)), by=bayer(fc); if(uSunny<.3) sd+=3.*(.3-uSunny); sd+=.034*uMoon;
  float s=pow(el,.60)*13.5-exp(-sd*2.2)*2.4; vec3 c=S[int(clamp(floor(s+by*.34),0.,8.))]/255.;
  // sun: hard disc, two stepped halos
  if(sd<.25+by*.012) c=mix(c,S[0]/255.,.34);
  if(sd<.145+by*.010) c=mix(c,S[0]/255.*vec3(1.,1.02,1.04),.6);
  if(sd<.072) c=vec3(1.,.975,.86);
  if(uMoon>.05&&el>.03){ vec2 g=vec2(az*46.,el*52.), id=floor(g); float h=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5); vec2 q=fract(g)-vec2(.3+.4*fract(h*17.),.3+.4*fract(h*31.)); if(h>.80&&dot(q,q)<.004+.010*step(.965,h)&&fract(h*77.+uT*.13)>.12) c=mix(c,vec3(.92,.97,1.),uMoon*(.45+.55*fract(h*53.))); if(sd<.072&&texture(uNoise,vec2(az*.9,el*.9)).a>.60) c*=.86; }
  float X=uDir*uCam.x+uOX; vec2 sunP=vec2(sunAz,SUN.y); // how far we have travelled along the coast: everything out there slides by at its own pace
  // the high sky lies flat overhead, so it runs away to the horizon: thin streaks when it is fine, a broken or solid lid when it is not
  if(el>.07){ vec2 pl=vec2(sin(az),cos(az))/(el+.13)+vec2(X*.0042-uDrift*.4,uDrift*.5); float up=smoothstep(.07,.26,el);
    float ci=texture(uNoise,vec2(pl.x*.075+pl.y*.045,pl.y*.30-pl.x*.10)).r*.62+texture(uNoise,vec2(pl.x*.21+pl.y*.10,pl.y*.74)).a*.38, cq=ci+by*.05-.07*(1.-up)-.10*max(uCover,0.); if(uMoon<.9&&cq>.60) c=mix(c,vec3(1.,.95,.90)*uCloudT,cq>.70?.62:cq>.65?.40:.20);
    float ov=texture(uNoise,pl*.085).a*.52+texture(uNoise,pl*.23+.3).a*.30+texture(uNoise,pl*.55).r*.18, th=mix(.74,.26,smoothstep(.05,.95,uCover)), od=ov-th+by*.03; if(uCover>.05&&od>0.){ float l=.74-od*1.5+.16*exp(-sd*2.)-(1.-up)*.12+by*.06+.5*uBolt*ov; c=mix(c,tone(l*.92),.55+.40*step(.05,od)); } }
  bank(c,fc,az,el,sunP,sd,X,1800.,.30,.012,.030,.050,3.,.42);
  bank(c,fc,az,el,sunP,sd,X,620.,.66,.065,.075,.120,41.,.16);
  bank(c,fc,az,el,sunP,sd,X,230.,1.25,.235,.170,.215,77.,0.);
  if(uRain>.03){ float sx=az+X/900.-uDrift*.10, col=texture(uNoise,vec2(sx*.55,.13)).a, st=texture(uNoise,vec2(sx*3.4+el*.9,el*.35+uT*.05)).r; if(el<.20&&(col-.34)*1.4+(st-.5)*.7+by*.2>.35-.25*uRain) c=mix(c,S[3]/255.*uCloudT*.92,.42*uRain); } // curtains of rain on the horizon
  // land: a hazy far range, then a green headland with a beach and palms
  float fz=mod(az+X/1500.+2.1,4.2)-2.1, lz=mod(az+X/520.+2.1,4.2)-2.1;
  float n1=texture(uNoise,vec2(fz*.55,.30)).a, n2=texture(uNoise,vec2(lz*2.2,.62)).a, n3=texture(uNoise,vec2(lz*1.1+.2,.77)).a, n4=texture(uNoise,vec2(fz*2.2,.62)).a;
  float hz=(.026+.040*n1+.010*n4)*smoothstep(.02,.30,fz)*smoothstep(1.7,.9,fz)*(1.+2.2*max(uLand,0.))*step(-.5,uLand); if(el<hz) c=(n4*.5+el*9.<.52?vec3(150,158,190):vec3(176,172,194))*uAmb/255.;
  float hill=(.022+.070*n3+.012*n2)*smoothstep(-.42+.34*max(uLand,0.),-.78,lz)*smoothstep(-2.06,-1.6,lz)*(1.+2.4*max(uLand,0.))*step(-.5,uLand);
  float cell=lz*62., id=floor(cell), rnd=fract(sin(id*91.7)*4375.5), cx=(fract(cell)-.5)/62., th=.014+.010*rnd, lean=(rnd-.5)*.006, on=step(abs(uLand),.5)*step(.35,rnd)*smoothstep(-.40,-.47,lz)*step(-1.7,lz);
  float ground=max(hill*.86,.004); float ty=(el-ground)/th;
  if(on>.5&&ty>0.&&ty<1.&&abs(cx-lean*ty*ty)<.0011) c=vec3(40,72,84)/255.;
  vec2 fr=vec2(cx-lean,el-ground-th); float fd=abs(abs(fr.x)*.55+fr.y-.0008); if(on>.5&&abs(fr.x)<.0072&&fd<.0016) c=vec3(36,92,86)/255.;
  if(el<hill){ float k=texture(uNoise,vec2(lz*5.,el*13.)).a+(el/hill)*.35-.12; c=k>.78?vec3(126,176,122)/255.:k>.60?vec3(78,142,112)/255.:k>.42?vec3(48,108,104)/255.:vec3(34,80,92)/255.; if(el<.0052) c=vec3(244,214,164)/255.; c*=uAmb; }
  // a sail, close enough in to slide past
  { float bz=mod(az+X/250.+uT*.0009+.2,2.9)-1.45; vec2 q=vec2(bz,el)/.0175; if(uRain<.5&&uMoon<.5&&abs(q.x)<1.2&&q.y<2.7){ if(q.y>.05&&q.y<.38&&abs(q.x)<.95-(.38-q.y)*.8) c=vec3(52,60,96)/255.*uAmb; else if(q.y>.5&&q.y<2.5&&q.x>.06&&q.x<.82*(1.-(q.y-.5)/2.)) c=vec3(1.,.96,.88)*uAmb; else if(q.y>.5&&q.y<2.1&&q.x<-.06&&q.x>-.58*(1.-(q.y-.5)/1.6)) c=vec3(1.,.66,.50)*uAmb; else if(abs(q.x)<.07&&q.y>.3&&q.y<2.6) c=vec3(60,56,84)/255.; } }
  { float h=uHaze*exp(-el*5.5); c=mix(c,mix(S[1],S[2],.35)/255.,floor(h*.94*7.+.5+by*.9)/7.); } // mist and rain haze swallow the distance
  c+=uBolt*.10*smoothstep(.0,.4,el);
  // gulls
  if(uRain<.4) for(int i=0;i<4;i++){ float I=float(i), t=uT*(.011+.003*I)+I*.41; vec2 b=vec2(mix(.75,-1.3,fract(t*.35+I*.23)),.19+.035*sin(t*5.+I)+.022*I); vec2 e=(vec2(az,el)-b)/(.0145-.0018*I); float flap=.55*sin(uT*(6.+I))*step(.0,sin(uT*.7+I*2.)); float ax=abs(e.x), wy=ax*1.5-ax*ax*(1.25-flap); if(ax<1.&&abs(e.y-wy)<.17+.12*(1.-ax)) c=vec3(74,72,104)/255.; }
  if(el<.0026) c=mix(mix(W[9],S[0],.5),S[0],smoothstep(.45,.0,abs(az-sunAz)))/255.;
  o=vec4(c,1.);
}`;
export const PART_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; uniform float uPx; out vec4 vB; flat out float vSz;
void main(){ gl_Position=uVP*vec4(a.xyz,1.); float s=a.w*uPx/gl_Position.w; vSz=max(1.,floor(s+.5)); gl_PointSize=vSz; gl_Position.z-=b.w*gl_Position.w*.0006; vB=b; }`;
export const PART_FS = HEAD + `
in vec4 vB; flat in float vSz; out vec4 o; // b: kind, life 0..1, seed, bias
void main(){ vec2 q=(floor(gl_PointCoord*vSz)+.5)/vSz*2.-1.;
  if(vB.x>2.5){ float l=1.-vB.y+.25*bayer(gl_FragCoord.xy)-.5*length(q); if(dot(q,q)>1.||vB.y>.55&&bayer(gl_FragCoord.xy)+.5>1.7-vB.y*1.4) discard; vec3 w=foam(.96-.25*vB.y,gl_FragCoord.xy); o=vec4(vB.x<3.5?mix(w,vec3(1.,.95,.82),.35):vB.x<4.5?mix(w,vec3(1.,.47,.38),.7):mix(w,vec3(.62,.93,.90),.55),1.); return; } // off the tail: water in the light of the day, tinted only enough to tell
  if(vSz<3.){ o=vec4(foam(.95-.35*vB.y,gl_FragCoord.xy),1.); return; }
  float n=texture(uNoise,q*.16+vB.z).a, fine=texture(uNoise,q*.34+vB.z*3.7+vB.y*.05).a;
  if(vB.x>1.5){ float d=(1.-length(q))*(.55+1.1*n)*(1.-vB.y)*min(1.,vB.y*7.+.25); vec2 id=floor(gl_PointCoord*vSz); if(d<.05+.95*fract(sin(dot(id,vec2(12.98,78.23))+vB.z*40.)*4375.5)) discard; o=vec4(foam(.86-q.y*.12,gl_FragCoord.xy),1.); return; } // mist: only a scatter of pixels, thinning out
  float r=length(q)+(n-.5)*1.1+(fine-.5)*(.5+.7*vB.y); // torn, not round, and it comes apart as it flies
  if(r>1.-vB.y*.75) discard;
  if(vB.x>.5&&bayer(gl_FragCoord.xy)+.5>1.15-vB.y) discard;
  float l=.80-q.y*.30+q.x*uDir*.12+(n-.5)*.75-vB.x*.05; vec3 c=foam(l,gl_FragCoord.xy); float e=uSunny*(1.-uRain)*(l*.6-q.y*.45+r*.25+bayer(gl_FragCoord.xy)*.15); if(e>.86) c=mix(c,WARM,.6); o=vec4(c,1.); }`; // the sun is behind it: edges glow
export const TRK_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; out vec4 vA; out float vBr;
void main(){ gl_Position=uVP*vec4(a.xyz,1.); gl_Position.z-=gl_Position.w*.0012; vA=vec4(a.w,b.xyz); vBr=b.w; }`;
// the cut in the face: a smooth dark groove, a lit bank, foam peeling off both edges and breaking into lace as it ages
export const TRK_FS = HEAD + `in vec4 vA; in float vBr; out vec4 o;
void main(){ vec2 fc=gl_FragCoord.xy; float a=vA.x, f=vA.y, k=vA.z, l=vA.w;
  float n=texture(uNoise,vec2(l*.11,a*.06+.3)).a, web=texture(uNoise,vec2(l*.17,a*.10+.7)).b, fine=texture(uNoise,vec2(l*.41,a*.22)).a, e=abs(a)+(n-.5)*.55;
  float fade=1.-f, edge=smoothstep(.34+.2*f,.86,e)*(1.-smoothstep(1.02,1.2,e)), fo=edge*(.24+.62*k)*pow(fade,.8)*(.55+.9*n)+k*.42*smoothstep(.16,.0,f)*step(.001,f)+.16*k*fade;
  float chev=texture(uNoise,vec2(l*.23-abs(a)*.20,abs(a)*.12+.5)).r; fo+=.20*k*fade*smoothstep(.52,.75,chev)*smoothstep(.15,.5,abs(a)); // feathers swept back off the rail
  float bub=smoothstep(.30,.0,f)*(1.-smoothstep(.25,.75,e))*(.35+.65*k); fo+=.42*bub*smoothstep(.40,.62,fine); // churned white straight behind the fins
  float hi=web*.6+fine*.5-(1.-fo); if(hi>0.){ float s=.56+.5*fine+.9*min(hi,.25)+.10*fade-.45*uTube; vec3 c=foam(s,fc); if(uSunny*(1.-uRain)*s>.98) c=mix(c,WARM,.5); o=vec4(c,1.); return; }
  if(hi>-.10&&vBr<.5&&fade>.12+bayer(fc)*.2){ o=vec4((W[8]*.6+W[9]*.4)/255.,.55*(1.-uTube)); return; } // milky with air
  if(vBr>.3+bayer(fc)*.4) discard; // in white water only the white of the track is left: no shade, no tint
  float g=(1.-smoothstep(.3,.75,e))*fade*fade; if(g>.12+bayer(fc)*.2){ o=vec4(W[6]/255.,.30*g); return; }
  if(edge*fade>.35+bayer(fc)*.4){ o=vec4(W[8]/255.,.42*fade); return; } discard; }`;
export const SPR_VS = `#version 300 es
layout(location=0) in vec2 a; uniform vec4 uR; uniform float uZ; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(uR.xy+a*uR.zw,uZ,1.); }`;
export const SPR_FS = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uGhost;
void main(){ vec4 c=texture(uTex,vec2(v.x,1.-v.y)); if(c.a<.5) discard;
  if(uGhost>.5){ if(bayer(gl_FragCoord.xy)>.18) discard; o=vec4(mix(c.rgb,W[2]/255.,.45),1.); return; }
  c.rgb=min(c.rgb*uAmb,1.); float d=uTube*.5; vec3 k=mix(c.rgb,c.rgb*vec3(.45,.85,.95)+vec3(0.,.05,.07),d); o=vec4(k,1.); }`;
export const POST_FS = HEAD + `in vec2 v; out vec4 o; uniform float uFlash, uLens;
void main(){
  if(uLens>.02) for(int i=0;i<2;i++){ float I=float(i), S=i==0?46.:27.; vec2 g=gl_FragCoord.xy/S; g.x+=I*.4; float cx=floor(g.x), h=fract(sin(cx*37.7+I*9.1)*4375.5); g.y+=(1.-uLens)*(.5+1.8*h); vec2 id=vec2(cx,floor(g.y)); float e=fract(sin(dot(id,vec2(12.9,78.2))+I)*43758.5), e2=fract(e*57.3); vec2 q=fract(g)-vec2(.3+.4*e,.3+.4*e2); q.y*=q.y>0.?.75:1.1; float R=(.08+.20*e2)*min(1.,uLens*1.6), l=length(q); if(e>.52&&l<R){ float rim=l/R; if(rim>.72||q.x*q.x+pow(q.y-R*.4,2.)<R*R*.05){ o=vec4(q.y<0.?W[10]/255.:W[6]/255.,.62); return; } o=vec4(W[8]/255.,.20); return; } } // water on the lens // rain in three depths: near drops long, fast and few
  if(uRain>.02) for(int i=0;i<3;i++){ float I=float(i), w=9.-2.5*I, L=(150.-34.*I), X=uDir*uCam.x+uOX, x=gl_FragCoord.x+gl_FragCoord.y*(.10+.26*uWind)+mod(X*(26.-8.*I)*uDir,4096.), y=gl_FragCoord.y+mod(uT*(620.-130.*I),65536.), col=floor(x/w), h=fract(sin(col*17.3+I*5.1)*4375.5), yy=y+h*997., sg=floor(yy/L), h2=fract(sin(col*7.7+sg*3.9+I)*9631.7);
    if(h2<uRain*(.26+.16*I)*(1.-uTube)&&mod(yy,L)<20.-5.*I&&mod(x,w)<1.){ o=vec4(W[10]/255.*mix(uAmb,vec3(1.),.4),.62-.15*I); return; } }
  float r=length(v*vec2(.95,1.05)); float k=smoothstep(.85,1.5,r)*uTube; 
  float b=bayer(gl_FragCoord.xy)+.5; if(uFlash>b) { o=vec4(1.,1.,1.,.55); return; }
  float a=floor(k*5.+b-.5)/5.; if(a<=0.) discard; o=vec4(W[1]/255.,a*.50); }`;
