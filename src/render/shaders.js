const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uNoise; uniform float uT, uScroll, uTube, uH, uClose; uniform vec3 uCam; uniform float uDir; uniform vec4 uSurf; uniform vec3 uSun; uniform float uTall, uOX, uChop;
#define SUN uSun
#define SUNAZ atan(uSun.x,-uSun.z)
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.-.5; }
uniform vec3 uW[12], uGlow, uFoamT, uAmb; uniform float uSunny, uBed;
#define W uW
const vec3 F[7]=vec3[7](vec3(44,98,138),vec3(78,136,170),vec3(118,172,196),vec3(162,206,218),vec3(204,231,234),vec3(236,248,244),vec3(255,255,255));
vec3 water(float v,vec2 p){ return W[int(clamp(floor(v*12.+bayer(p)*.42),0.,11.))]/255.; }
vec3 foam(float v,vec2 p){ float q=clamp(floor(v*7.+bayer(p)*.35),0.,6.); return mix(W[int(4.+q*.7)]/255.,F[int(q)]/255.,.45+.55*q/6.)*uFoamT; }
`;
export const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aS;
uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec4 vS;
void main(){ vP=aP; vN=aN; vS=aS; gl_Position=uVP*vec4(aP,1.); }`;

// open-sea colour, shared by the backdrop and the flat parts of the mesh so the seam never shows
const SEA = `
vec3 seaCol(vec3 p,float dist,vec2 fc){
  float z=p.z+uScroll, wx=uDir*p.x+uOX, near=1.-smoothstep(10.,60.,dist), far=smoothstep(25.,260.,dist);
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
  vec3 c=water(v,fc);
  if(uBed!=0.&&dist<120.){ float dk=texture(uNoise,vec2(wx*.034,z*.075)).a, ca=texture(uNoise,vec2(wx*.10+slope*.6+uT*.008,z*.20+slope)).b, clear=(1.-smoothstep(25.,120.,dist))*abs(uBed); // the bottom shows through: coral heads, or sand with light playing on it
    if(uBed>0.){ if(dk+bayer(fc)*.06>.60) c=mix(c,(dk>.70?vec3(20,54,84):vec3(26,96,120))/255.,.62*clear); else if(ca>.80) c=mix(c,W[8]/255.,.55*clear); }
    else { if(dk>.52) c=mix(c,vec3(206,214,160)/255.,.16*clear); if(ca>.78) c=mix(c,W[9]/255.,.5*clear); } }
  // sky in the water: peach towards the horizon and on tilted facets
  float sky=smoothstep(.56,.74,hgt+slope*1.6+far*.13+path*.10); 
  if(far>.12&&sky>.55-.2*far) c=mix(c,mix(W[8],W[9]*uGlow,smoothstep(.75,.99,toSun))/255.,.30+.35*far);
  float g=texture(uNoise,vec2(wx*.055+uT*.013,z*.32-uT*.02)).r, g2=texture(uNoise,vec2(wx*.13-uT*.02,z*.5+uT*.03)).g;
  if(g>.83&&near>.05) c=W[7]/255.;
  if(g>.885&&near>.05) c=W[9]/255.;
  if(uChop>.05){ float cap=texture(uNoise,vec2(wx*.060+uT*.016,z*.26+uT*.05)).r*.72+texture(uNoise,vec2(wx*.42,z*1.1+uT*.09)).r*.28, t=.80-.07*uChop+.07*(1.-smoothstep(5.,16.,dist)); c=mix(c,W[5]/255.,.22*uChop); if(cap>t&&dist<190.) c=cap>t+.045?F[5]/255.:F[2]/255.; }
  if(path>.02){ float core=smoothstep(.975,1.,toSun), k=g*.50+g2*.50+core*.17+path*.05-.05*far-.05*(1.-uSunny); vec3 g0=mix(vec3(150,110,140),vec3(240,150,124),core)*uGlow/255.;
    if(dist>130.){ float b=bayer(fc)*.5; if(core+b*.6+(w1-.5)*.8>.55) c=mix(c,vec3(255,196,150)*uGlow/255.,.55); }
    else { if(k>.79) c=g0; if(k>.84) c=vec3(255,200,148)*uGlow/255.; if(k>.90) c=vec3(255,246,214)/255.; } }
  return c;
}`;
export const MESH_FS = HEAD + SEA + `
in vec3 vP; in vec3 vN; in vec4 vS; out vec4 o; uniform float uWhite, uFoam;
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
  v+=(st-.5)*.34*mix(.6,1.,hh)+(st2-.5)*.13+(chop-.5)*.10;
  float thin=smoothstep(.52,1.,hh)*exp(-pow((age+.25)/1.5,2.))*(1.-outer); v+=thin*.27;            // sun through the lip
  v+=pow(1.-ndv,3.)*.16; v+=uChop*((chop-.5)*.34+(st2-.5)*.16-.04);
  // upright view faces the sun: light pours through the top of the wave, in shafts that follow the ribs
  float back=uSunny*uTall*pow(max(dot(-Vw,normalize(SUN*vec3(1.,.55,1.))),0.),5.)*(1.-outer)*smoothstep(.34,.95,hh)*smoothstep(-5.,-.6,age); v+=back*(.10+.34*smoothstep(.42,.72,st));
  // --- barrel interior
  float in_=smoothstep(5.,7.5,row)*(1.-smoothstep(13.,13.4,row))*smoothstep(.12,.75,age)*(1.-smoothstep(close-.1,close+.5,age))*hol;
  float deep=smoothstep(.2,close+.1,age);
  float ceil_=smoothstep(8.2,10.5,row);
  float rib=texture(uNoise,vec2(shear*.16+.3,sf*.022)).r;
  float iv=mix(.40,.05,pow(deep,.7))+(rib-.45)*.5*mix(1.,.6,deep)+ceil_*(.42*(1.-deep)+.16)*smoothstep(.35,.8,rib+.15);
  iv+=uTube*(.05+.10*smoothstep(.62,.8,rib));
  v=mix(v,iv,in_);
  vec3 c=water(v,fc);
  float seaMix=1.-smoothstep(2.4,4.6,row)+smoothstep(18.6,20.4,row);
  if(seaMix>.5+(texture(uNoise,vec2(x*.03,sf*.16)).r-.5)*1.1) c=seaCol(vP,dist,fc);
  // --- foam
  float lace=texture(uNoise,vec2(x*.13,sf*.10)).b, fine=texture(uNoise,vec2(x*.31,sf*.23)).b, cloud=texture(uNoise,vec2(x*.10,sf*.09+uT*.05)).a, grain=texture(uNoise,vec2(x*.33,sf*.3)).a;
  float web=lace*.65+fine*.35;                           // ~1 on cell walls
  float fa=.0;
  fa+=(.07+.07*smoothstep(-3.,1.,age))*smoothstep(1.5,4.,row)*(1.-smoothstep(6.,8.5,row));                 // old foam lifting up the face
  fa+=smoothstep(-.55,.35,age)*smoothstep(12.,16.,row)*(1.-smoothstep(17.,19.5,row))*.62;            // breaking crest
  fa+=smoothstep(.05,.7,age)*outer*(1.-smoothstep(16.5,18.,row))*(.10+.42*st2)*smoothstep(-.1,1.6,age);                       // torn curtain
  float land=smoothstep(.72,1.,age);
  fa+=land*(1.-in_)*(smoothstep(.3,1.3,row)*(1.-smoothstep(4.6,5.6,row)))*(.62+.2*cloud)*exp(-max(age-close,0.)*.22)*uWhite; // apron
  float white=smoothstep(close-.75,close+.15,age)*smoothstep(1.6,3.,row)*(1.-smoothstep(18.2,20.4,row));
  fa+=white*1.1*exp(-max(age-close-2.5,0.)*.26)*uWhite;
  fa+=smoothstep(.6,2.5,age)*smoothstep(17.,18.,row)*.62*exp(-max(age-close,0.)*.16)*uWhite;          // foam trailing out the back
  fa+=uChop*.17*smoothstep(4.,7.,row)*(1.-outer)*(.5+chop); // wind foam streaked down the face
  fa*=uFoam; float thr=1.-fa;
  float pat=max(web,cloud*.95*step(.45,fa));
  float curtain=outer*step(row,16.6)*smoothstep(.1,.5,age)*(1.-white);
  if(curtain>.5) pat=st2*.55+texture(uNoise,vec2(x*.5,sf*.05)).r*.6;
  if(pat>thr){
    float fl=.34+.40*lam+(cloud-.5)*1.15+(grain-.5)*.5+min(pat-thr,.5)*.22;
    if(curtain>.5) fl=.34+min(pat-thr,.6)*.75+(st2-.5)*.6+.28*smoothstep(.3,1.,h);
    if(in_>.4) fl-=.35+.2*deep;
    c=foam(fl,fc);
  } else if(pat>thr-.09&&fa>.1&&in_<.5) c=mix(c,W[9]/255.,.45);
  if(fa<.17&&pat>thr) c=mix(c,W[8]/255.,.45);
  // bright broken edge of the falling lip
  float edge=smoothstep(.95,.3,abs(row-13.2)+(st2-.5)*1.7+(grain-.5)*.8)*smoothstep(-.12,.15,age)*(1.-white)*hol;
  if(edge>.45) c=foam(.72+.5*grain,fc);
  float crest=smoothstep(.9,.2,abs(row-16.)+(grain-.5)*1.5)*smoothstep(-1.1,-.1,age)*(1.-smoothstep(.2,1.,age)*.5);
  if(crest>.5) c=foam(.7+.4*grain,fc);
  // sun glitter on the glassy shoulder
  float gl=texture(uNoise,vec2(shear*.33,sf*.12+uT*.03)).r;
  if(face>.5&&in_<.3&&gl>.86-.05*hh&&age<.3) c=W[10]/255.;
  o=vec4(c,1.);
}`;
export const SKY_VS = `#version 300 es
layout(location=0) in vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,.9999,1.); }`;
export const SKY_FS = HEAD + SEA + `
in vec2 v; out vec4 o; uniform mat3 uRay; uniform vec4 uSwell; uniform vec2 uFoc;
uniform vec3 uS[9], uCloudT; uniform float uCover, uLand, uMoon;
#define S uS
void main(){
  vec2 fc=gl_FragCoord.xy; vec3 r=normalize(uRay*vec3(v.x*uFoc.x*uDir,v.y*uFoc.y,-1.));
  float az=atan(r.x,-r.z), el=r.y, sunAz=uDir*SUNAZ;
  for(int i=0;i<2;i++){ float zl=i==0?uSwell.x:uSwell.z, k=i==0?uSwell.y:uSwell.w; if(k<.01||r.z>-.02) continue; // the next swells of the set, standing up out of the sea
    float t=(zl-uCam.z)/r.z; vec3 q=uCam+r*t; float wx=uDir*q.x+uOX, n=texture(uNoise,vec2(wx*.004+float(i)*.37,.4)).a, top=k*(.75+.5*n); if(t<0.||q.y>top||q.y<0.) continue;
    float g=q.y/top, st=texture(uNoise,vec2(wx*.05,q.y*.12+uT*.02)).r; vec3 c=water(.10+.20*g+.10*(st-.5)+(g>.78?.42:0.),fc); o=vec4(mix(c,S[1]/255.,i==0?.10:.26),1.); return; }
  if(el<-.0005){ float d=uCam.y/-r.y; vec3 HZ=mix(mix(W[6],S[1],.35),S[1],smoothstep(.5,.0,abs(az-SUNAZ))*uSunny)/255.; vec3 p=uCam+r*d; o=vec4(d>900.?HZ:mix(seaCol(p,d,fc),HZ,step(.6+bayer(fc)*.6,smoothstep(120.,620.,d))),1.); return; }
  az*=uDir; // sky and land keep their place whichever way the wave peels
  float sd=acos(clamp(dot(r,SUN),-1.,1.)), by=bayer(fc); if(uSunny<.3) sd+=3.*(.3-uSunny); sd+=.034*uMoon;
  float s=pow(el,.60)*13.5-exp(-sd*2.2)*2.4; vec3 c=S[int(clamp(floor(s+by*.34),0.,8.))]/255.;
  // sun: hard disc, two stepped halos
  if(sd<.25+by*.012) c=mix(c,S[0]/255.,.34);
  if(sd<.145+by*.010) c=mix(c,S[0]/255.*vec3(1.,1.02,1.04),.6);
  if(sd<.072) c=vec3(1.,.975,.86);
  if(uMoon>.05&&el>.03){ vec2 g=vec2(az*46.,el*52.), id=floor(g); float h=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5); vec2 q=fract(g)-vec2(.3+.4*fract(h*17.),.3+.4*fract(h*31.)); if(h>.80&&dot(q,q)<.004+.010*step(.965,h)&&fract(h*77.+uT*.13)>.12) c=mix(c,vec3(.92,.97,1.),uMoon*(.45+.55*fract(h*53.))); if(sd<.072&&texture(uNoise,vec2(az*.9,el*.9)).a>.60) c*=.86; }
  // high wisps
  float ws=texture(uNoise,vec2(az*.16+uT*.0006,el*1.9)).r; if(uCover<.6&&el>.20&&ws>.70+.10*smoothstep(.2,.6,el)) c=mix(c,vec3(255,232,214)/255.,ws>.80?.75:.38);
  // cumulus in two banks: flat bases, billowing tops, light from the sun side
  for(int i=0;i<2;i++){ float I=float(i), base=i==0?.030:.115, hgt=i==0?.20:.27, sc=i==0?1.05:.62;
    vec2 cp=vec2(az*sc*.62+uT*(.0009+.0010*I)+I*.37,(el-base)*sc*.95+I*.61);
    float mass=texture(uNoise,vec2(az*sc*.22+uT*(.0009+.0010*I)*.35+I*.53+.12,.21+I*.3)).a, top=base+hgt*(1.+.9*max(uCover,0.))*smoothstep(.42-.38*uCover,.86-.30*uCover,mass);
    float puff=texture(uNoise,cp*1.5).a*.55+texture(uNoise,cp*3.6).a*.30+texture(uNoise,cp*7.5).a*.15;
    float y=(el-base)/max(.001,top-base), edge=puff-.30-.52*y*y;
    if(el>base+ (puff-.5)*.012&&mass>.42-.38*uCover&&edge>0.){ vec2 to=normalize(vec2(tan(sunAz)-az,.16-el+.10))*.022;
      vec2 cq=cp+to*vec2(sc*.62,sc*.95); float p2=texture(uNoise,cq*1.5).a*.55+texture(uNoise,cq*3.6).a*.30+texture(uNoise,cq*7.5).a*.15;
      float l=.40+(puff-p2)*4.6+y*.42-smoothstep(.10,.0,edge)*-.16+exp(-sd*2.4)*.22+by*.07;
      c=l>.86?vec3(255,248,226)/255.:l>.64?vec3(255,226,196)/255.:l>.44?vec3(244,194,180)/255.:l>.24?vec3(206,168,186)/255.:vec3(158,150,188)/255.; c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.85*max(uCover,0.)); c*=uCloudT; } }
  if(uCover>.4){ float ov=texture(uNoise,vec2(az*.30+uT*.002,el*.9-uT*.0006)).a*.6+texture(uNoise,vec2(az*.8+uT*.003,el*2.6)).a*.4; float o2=ov+by*.05; if(el>.16) c=mix(c,(o2>.62?S[2]:o2>.46?S[4]:S[6])/255.,smoothstep(.4,1.,uCover)*smoothstep(.16,.34,el)*.75); } // a lid of cloud
  // land: a hazy far range, then a green headland with a beach and palms
  float n1=texture(uNoise,vec2(az*.55,.30)).a, n2=texture(uNoise,vec2(az*2.2,.62)).a, n3=texture(uNoise,vec2(az*1.1+.2,.77)).a;
  float hz=(.026+.040*n1+.010*n2)*smoothstep(.02,.30,az)*smoothstep(1.5,.9,az)*(1.+2.2*max(uLand,0.))*step(-.5,uLand); if(el<hz) c=(n2*.5+el*9.<.52?vec3(150,158,190):vec3(176,172,194))*uAmb/255.;
  float hill=(.022+.070*n3+.012*n2)*smoothstep(-.42+.34*max(uLand,0.),-.78,az)*(1.+2.4*max(uLand,0.))*step(-.5,uLand);
  float cell=az*62., id=floor(cell), rnd=fract(sin(id*91.7)*4375.5), cx=(fract(cell)-.5)/62., th=.014+.010*rnd, lean=(rnd-.5)*.006, on=step(abs(uLand),.5)*step(.35,rnd)*smoothstep(-.40,-.47,az);
  float ground=max(hill*.86,.004); float ty=(el-ground)/th;
  if(on>.5&&ty>0.&&ty<1.&&abs(cx-lean*ty*ty)<.0011) c=vec3(40,72,84)/255.;
  vec2 fr=vec2(cx-lean,el-ground-th); float fd=abs(abs(fr.x)*.55+fr.y-.0008); if(on>.5&&abs(fr.x)<.0072&&fd<.0016) c=vec3(36,92,86)/255.;
  if(el<hill){ float k=texture(uNoise,vec2(az*5.,el*13.)).a+(el/hill)*.35-.12; c=k>.78?vec3(126,176,122)/255.:k>.60?vec3(78,142,112)/255.:k>.42?vec3(48,108,104)/255.:vec3(34,80,92)/255.; if(el<.0052) c=vec3(244,214,164)/255.; c*=uAmb; }
  // gulls
  for(int i=0;i<4;i++){ float I=float(i), t=uT*(.011+.003*I)+I*.41; vec2 b=vec2(mix(.75,-1.3,fract(t*.35+I*.23)),.19+.035*sin(t*5.+I)+.022*I); vec2 e=(vec2(az,el)-b)/(.0145-.0018*I); float flap=.55*sin(uT*(6.+I))*step(.0,sin(uT*.7+I*2.)); float ax=abs(e.x), wy=ax*1.5-ax*ax*(1.25-flap); if(ax<1.&&abs(e.y-wy)<.17+.12*(1.-ax)) c=vec3(74,72,104)/255.; }
  if(el<.0026) c=mix(mix(W[9],S[0],.5),S[0],smoothstep(.45,.0,abs(az-sunAz)))/255.;
  o=vec4(c,1.);
}`;
export const PART_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; uniform float uPx; out vec4 vB; flat out float vSz;
void main(){ gl_Position=uVP*vec4(a.xyz,1.); float s=a.w*uPx/gl_Position.w; vSz=max(1.,floor(s+.5)); gl_PointSize=vSz; gl_Position.z-=b.w*gl_Position.w*.0006; vB=b; }`;
export const PART_FS = HEAD + `
in vec4 vB; flat in float vSz; out vec4 o; // b: kind, life 0..1, seed, bias
void main(){ vec2 q=(floor(gl_PointCoord*vSz)+.5)/vSz*2.-1.;
  if(vSz<3.){ o=vec4(foam(.95-.35*vB.y,gl_FragCoord.xy),1.); return; }
  float n=texture(uNoise,q*.16+vB.z).a, r=length(q)+(n-.5)*1.1;
  if(r>1.-vB.y*.75) discard;
  if(vB.x>.5&&bayer(gl_FragCoord.xy)+.5>1.15-vB.y) discard;
  float l=.80-q.y*.30+q.x*uDir*.12+(n-.5)*.75-vB.x*.05; o=vec4(foam(l,gl_FragCoord.xy),1.); }`;
export const TRK_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; out vec4 vA;
void main(){ gl_Position=uVP*vec4(a.xyz,1.); gl_Position.z-=gl_Position.w*.0012; vA=vec4(a.w,b.xyz); }`;
// the cut in the face: a smooth dark groove, a lit bank, foam peeling off both edges and breaking into lace as it ages
export const TRK_FS = HEAD + `in vec4 vA; out vec4 o;
void main(){ vec2 fc=gl_FragCoord.xy; float a=vA.x, f=vA.y, k=vA.z, l=vA.w;
  float n=texture(uNoise,vec2(l*.11,a*.06+.3)).a, web=texture(uNoise,vec2(l*.17,a*.10+.7)).b, fine=texture(uNoise,vec2(l*.41,a*.22)).a, e=abs(a)+(n-.5)*.55;
  float fade=1.-f, edge=smoothstep(.34+.2*f,.86,e)*(1.-smoothstep(1.02,1.2,e)), fo=edge*(.24+.62*k)*pow(fade,.8)*(.55+.9*n)+k*.42*smoothstep(.16,.0,f)*step(.001,f)+.16*k*fade;
  if(web*.6+fine*.5>1.-fo){ o=vec4(foam(.60+.5*fine+.12*fade-.45*uTube,fc),1.); return; }
  float g=(1.-smoothstep(.3,.75,e))*fade*fade; if(g>.12+bayer(fc)*.2){ o=vec4(W[4]*.8/255.,.45*g); return; }
  if(edge*fade>.35+bayer(fc)*.4){ o=vec4(W[8]/255.,.42*fade); return; } discard; }`;
export const SPR_VS = `#version 300 es
layout(location=0) in vec2 a; uniform vec4 uR; uniform float uZ; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(uR.xy+a*uR.zw,uZ,1.); }`;
export const SPR_FS = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uGhost;
void main(){ vec4 c=texture(uTex,vec2(v.x,1.-v.y)); if(c.a<.5) discard;
  if(uGhost>.5){ if(bayer(gl_FragCoord.xy)>.18) discard; o=vec4(mix(c.rgb,W[2]/255.,.45),1.); return; }
  c.rgb=min(c.rgb*uAmb,1.); float d=uTube*.5; vec3 k=mix(c.rgb,c.rgb*vec3(.45,.85,.95)+vec3(0.,.05,.07),d); o=vec4(k,1.); }`;
export const POST_FS = HEAD + `in vec2 v; out vec4 o; uniform float uFlash;
void main(){ float r=length(v*vec2(.95,1.05)); float k=smoothstep(.62,1.35,r)*uTube; 
  float b=bayer(gl_FragCoord.xy)+.5; if(uFlash>b) { o=vec4(1.,1.,1.,.55); return; }
  float a=floor(k*5.+b-.5)/5.; if(a<=0.) discard; o=vec4(.01,.08,.16,a*.72); }`;
