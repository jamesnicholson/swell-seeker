const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uNoise; uniform float uT, uScroll, uTube, uH, uClose; uniform vec3 uCam; uniform float uDir;
const vec3 SUN = normalize(vec3(.42,.30,-.86));
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.-.5; }
const vec3 W[12]=vec3[12](vec3(4,16,42),vec3(5,28,64),vec3(6,44,88),vec3(8,63,112),vec3(9,85,134),vec3(12,110,153),vec3(20,137,168),vec3(38,164,180),vec3(74,190,190),vec3(120,214,200),vec3(172,234,212),vec3(222,250,232));
const vec3 F[7]=vec3[7](vec3(44,98,138),vec3(78,136,170),vec3(118,172,196),vec3(162,206,218),vec3(204,231,234),vec3(236,248,244),vec3(255,255,255));
vec3 water(float v,vec2 p){ return W[int(clamp(floor(v*12.+bayer(p)*.75),0.,11.))]/255.; }
vec3 foam(float v,vec2 p){ return F[int(clamp(floor(v*7.+bayer(p)*.6),0.,6.))]/255.; }
`;
export const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aS;
uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec4 vS;
void main(){ vP=aP; vN=aN; vS=aS; gl_Position=uVP*vec4(aP,1.); }`;

// open-sea colour, shared by the backdrop and the flat parts of the mesh so the seam never shows
const SEA = `
float seaV(vec3 p, float dist){
  float z=p.z-uScroll, near=1.-smoothstep(12.,70.,dist);
  float a=texture(uNoise,vec2(p.x*.021+uT*.006,z*.085)).r, b=texture(uNoise,vec2(p.x*.06-uT*.01,z*.21+uT*.02)).r;
  float swell=sin(z*.16+uT*.35+sin(p.x*.02)*1.5)*.5+.5;
  return .20+.13*smoothstep(10.,120.,dist)+(a-.5)*(.34*near+.10)+(b-.5)*.26*near+swell*.05;
}
vec3 seaCol(vec3 p,float dist,vec2 fc){
  float v=seaV(p,dist), z=p.z-uScroll;
  float g=texture(uNoise,vec2(p.x*.05+uT*.013,z*.30-uT*.02)).r;
  vec3 dir=normalize(p-uCam); float path=smoothstep(.93,1.,dot(normalize(vec2(dir.x,dir.z)),normalize(SUN.xz)));
  v+=path*.13;
  vec3 c=water(v,fc);
  if(g>.80-path*.17) c=W[8]/255.;
  if(g>.86-path*.18) c=mix(vec3(1.,.93,.78),W[10]/255.,1.-path);
  return c;
}`;
export const MESH_FS = HEAD + SEA + `
in vec3 vP; in vec3 vN; in vec4 vS; out vec4 o; uniform float uWhite;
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
  v+=pow(1.-ndv,3.)*.16;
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
  float thr=1.-fa;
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
in vec2 v; out vec4 o; uniform mat3 uRay; uniform vec2 uFoc;
const vec3 S[9]=vec3[9](vec3(255,226,176),vec3(255,206,160),vec3(246,190,166),vec3(214,190,190),vec3(172,196,212),vec3(130,190,218),vec3(94,170,212),vec3(66,144,198),vec3(48,118,180));
void main(){
  vec2 fc=gl_FragCoord.xy; vec3 r=normalize(uRay*vec3(v.x*uFoc.x*uDir,v.y*uFoc.y,-1.));
  float az=atan(r.x,-r.z), el=r.y;
  if(el<-.0005){ float d=uCam.y/-r.y; vec3 p=uCam+r*d; o=vec4(d>900.?vec3(98,168,186)/255.:mix(seaCol(p,d,fc),vec3(98,168,186)/255.,step(.6+bayer(fc)*.6,smoothstep(120.,620.,d))),1.); return; }
  float sd=acos(clamp(dot(r,SUN),-1.,1.));
  float s=pow(el,.62)*13.-exp(-sd*2.6)*2.6; vec3 c=S[int(clamp(floor(s+bayer(fc)*.55),0.,8.))]/255.;
  if(sd<.17+bayer(fc)*.05) c=mix(c,vec3(1.,.93,.74),.55);
  if(sd<.055) c=vec3(1.,.985,.90);
  // clouds: lit tops, violet bellies
  float q=el*3.2; vec2 cp=vec2(az*.42+uT*.0012,q*.62);
  float n=texture(uNoise,cp).a*.62+texture(uNoise,cp*2.7).a*.38, up=texture(uNoise,cp+vec2(.0,.035)).a*.62+texture(uNoise,cp*2.7+vec2(0.,.05)).a*.38;
  float cov=.57-.10*exp(-pow((el-.17)/.09,2.))+smoothstep(.3,.7,el)*.12;
  if(n>cov){ float l=(n-up)*5.+exp(-sd*2.)*.5+.45+bayer(fc)*.25; c=l>.75?vec3(255,246,224)/255.:l>.5?vec3(250,218,196)/255.:l>.25?vec3(214,186,196)/255.:vec3(160,164,196)/255.; }
  // headlands
  float far=.030*smoothstep(.2,.75,az+.0)*(.7+.6*texture(uNoise,vec2(az*.6,.3)).a)*smoothstep(2.2,1.,az)+.05*smoothstep(-.35,-1.,az)*(.5+texture(uNoise,vec2(az*.7,.7)).a);
  if(el<far){ float k=texture(uNoise,vec2(az*4.,el*9.)).a+el*5.; c=el>far-.004?vec3(150,186,150)/255.:k>.62?vec3(92,146,136)/255.:vec3(70,122,132)/255.; }
  if(el<.003) c=vec3(226,240,226)/255.;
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
export const SPR_VS = `#version 300 es
layout(location=0) in vec2 a; uniform vec4 uR; uniform float uZ; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(uR.xy+a*uR.zw,uZ,1.); }`;
export const SPR_FS = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uGhost;
void main(){ vec4 c=texture(uTex,vec2(v.x,1.-v.y)); if(c.a<.5) discard;
  if(uGhost>.5){ if(bayer(gl_FragCoord.xy)>.18) discard; o=vec4(mix(c.rgb,W[2]/255.,.45),1.); return; }
  float d=uTube*.5; vec3 k=mix(c.rgb,c.rgb*vec3(.45,.85,.95)+vec3(0.,.05,.07),d); o=vec4(k,1.); }`;
export const POST_FS = HEAD + `in vec2 v; out vec4 o; uniform float uFlash;
void main(){ float r=length(v*vec2(.95,1.05)); float k=smoothstep(.62,1.35,r)*uTube; 
  float b=bayer(gl_FragCoord.xy)+.5; if(uFlash>b) { o=vec4(1.,1.,1.,.55); return; }
  float a=floor(k*5.+b-.5)/5.; if(a<=0.) discard; o=vec4(.01,.08,.16,a*.72); }`;
