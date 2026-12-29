// All lengths are metres, y is up, the stack stands on the origin. Positions reach the GPU relative to the eye.
import { WIN } from './scene.js';
const v3 = a => `vec3(${a.map(x => x.toFixed(4)).join(',')})`;
const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float sq(float x){ return x*x; }
`;
const FRAME = `
uniform vec3 uCam,uSun,uSunC,uUp,uDn; uniform float uT,uTop,uHole,uRoof,uFrame; uniform vec2 uRes;
uniform sampler2D uSky,uNz; uniform sampler3D uN3; uniform sampler2DShadow uSA,uSB; uniform mat4 uMA,uMB; uniform vec2 uBox; uniform float uSunAz,uDip,uNight;
vec3 skyL(vec3 d){ float e=asin(clamp(d.y,-1.,1.))+uDip; return textureLod(uSky,vec2((atan(d.z,d.x)-uSunAz)/(2.*PI),.5+.5*sign(e)*sqrt(min(1.,abs(e)/1.5708))),0.).rgb+uNight*(vec3(.0028,.0046,.0105)+vec3(.004,.012,.012)*exp(-sq((e-.045)/.05))*step(0.,e)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec4 nz(vec2 p){ return texture(uNz,p); }
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;
const CLOUD = `
#define B0 900.
#define B1 1900.
uniform float uThin; uniform vec2 uWind;
float dens(vec3 p,float lod,bool fine){
  float h=(p.y-B0)/(B1-B0); if(h<0.||h>1.) return 0.;
  vec2 w=p.xz; float r=length(w); w+=uWind; p.xz=w;
  float clear=uCam.y>4000.?smoothstep(4000.,14000.,uCam.y)*smoothstep(15000.,7000.,length(w-uWind-vec2(-23000.,-11200.))):0.;
  float big=textureLod(uN3,vec3(w/11000.+.31,.37),0.).r, mid=textureLod(uN3,vec3(w/4300.+.17,.71),0.).g;
  float far=smoothstep(1500.,9000.,r), cov=.50+.17*far+.44*(big-.5)+.26*(mid-.5)+.42*exp(-r*r/(420.*420.))-uThin;
  float tw=smoothstep(.62,.86,textureLod(uN3,vec3(w/7300.+.57,.13),0.).r)*smoothstep(900.,2600.,r);
  float ht=mix(.36+.26*mid,.99,tw*.9); ht=mix(ht,.56,exp(-r*r/(700.*700.)));
  float prof=smoothstep(0.,.05,h)*(1.-smoothstep(ht*.35,ht,h));
  vec4 n=textureLod(uN3,p/vec3(1900.,1500.,1900.),lod);
  if(uCam.y>4000.){ float g=smoothstep(4000.,14000.,uCam.y); vec2 z=mat2(.8,.6,-.6,.8)*w; float a=textureLod(uN3,vec3(z/61000.,.21),0.).r,c=textureLod(uN3,vec3(z/23000.,.63),0.).r; cov=clamp(cov+g*((a-.5)*2.6+(c-.5)*1.5-.03)-clear*.8,.02,1.); n=mix(n,textureLod(uN3,vec3(z.x,p.y,z.y)/vec3(4300.,1900.,4300.),lod),.55*g); }
  float b=n.r*.62+n.g*.25+n.b*.13;
  float d=sat((b*prof*1.25-(1.-cov))/cov);
  if(fine&&d>0.){ vec4 e=textureLod(uN3,p/310.+vec3(.2,.5,.1),lod+1.); float f=e.g*.6+e.b*.28+e.a*.12; vec4 e2=textureLod(uN3,p/73.,lod+1.); f=f*.72+.28*(e2.g*.6+e2.b*.4); d=sat((d-(1.-f)*.56*(1.-.6*d))/.66); }
  return d*.055;
}
`;
const PANE = `
const vec3 W0=${v3([WIN.x, WIN.y0, WIN.z0])}, W1=${v3([WIN.x, WIN.y1, WIN.z1])};
float bar(float x,float w,float p){ return smoothstep(-w-p,-w+p,x)-smoothstep(w-p,w+p,x); }
float sunWin(vec3 P){ float t=(W0.x-.065-P.x)/uSun.x; if(t<=0.) return 0.; vec3 q=P+uSun*t; float p=.0047*t+.0015;
  vec2 a=smoothstep(W0.yz-p,W0.yz+p,q.yz)*(1.-smoothstep(W1.yz-p,W1.yz+p,q.yz));
  return a.x*a.y*(1.-bar(q.z-${WIN.mz.toFixed(4)},.018,p))*(1.-bar(q.y-${WIN.my.toFixed(4)},.014,p)); }
`;
const SHADE = PANE + `
float boxT(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 i=1./d,x=(a-o)*i,y=(b-o)*i,m=min(x,y),M=max(x,y); float n=max(max(m.x,m.y),m.z),f=min(min(M.x,M.y),M.z); return n<f&&n>.0004?n:-1.; }
float shA(vec3 rel){ vec3 s=(uMA*vec4(rel,1.)).xyz; if(any(greaterThan(abs(s-.5),vec3(.497)))) return 1.; float r=0.,a=ign(gl_FragCoord.xy)*6.283; for(int i=0;i<8;i++){ float k=(float(i)+.5)/8.,t=float(i)*2.4+a; r+=texture(uSA,vec3(s.xy+vec2(cos(t),sin(t))*sqrt(k)*.0016,s.z)); } return r/8.; }
float shB(vec3 w){ vec3 s=(uMB*vec4(w,1.)).xyz; if(any(greaterThan(abs(s-.5),vec3(.495)))) return 1.; float r=0.; for(int i=0;i<4;i++) r+=texture(uSB,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.0009,s.z)); return r/4.; }
vec3 outsideL(vec3 d){ return d.y>0.?mix(vec3(1.5,1.6,1.65),vec3(.55,.9,1.5),sat(d.y*1.4)):vec3(.42,.52,.24)*mix(1.,.6,sat(-d.y*2.)); }
float ggx(vec3 N,vec3 V,vec3 L,float r){ vec3 h=normalize(V+L); float a=r*r,a2=a*a,nh=sat(dot(N,h)),nl=sat(dot(N,L)),nv=sat(dot(N,V))+1e-3,d=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(PI*d*d)/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 fres(vec3 f,float c,float r){ return f+(max(vec3(1.-r),f)-f)*pow(1.-sat(c),5.); }
bool inRoom(vec3 P){ return P.x>-1.36&&P.x<2.31&&P.z>-1.76&&P.z<2.21&&P.y<2.605&&P.y>-.05; }
// Light inside the room: the sun through the window, the sky in the window, and what the bright desk throws back.
vec3 room(vec3 P,vec3 rel,vec3 N,vec3 V,vec3 al,float ro,vec3 f0,float ao,bool glossy){
  float ns=ign(gl_FragCoord.xy+uFrame*5.588), nl=dot(N,uSun);
  float s=nl>0.?sunWin(P)*shA(rel+N*.0025):0.; vec3 E=uSunC*s*max(nl,0.);
  vec3 bl=vec3(-uBox.x,.721,-uBox.y),bh=vec3(uBox.x,uTop,uBox.y), sky=vec3(0);
  float area=(W1.y-W0.y)*(W1.z-W0.z);
  for(int i=0;i<12;i++){ vec2 u=fract(vec2(.7548777,.5698403)*float(i)+vec2(ns,fract(ns*7.31+.37))); vec3 q=vec3(W0.x,mix(W0.yz,W1.yz,u)),L=q-P; float d2=dot(L,L)+.01; L/=sqrt(d2); float c=dot(N,L)*-L.x; if(c>0.){ float v=boxT(P+N*.002,L,bl,bh)>0.||(glossy&&abs(P.x)<bh.x&&abs(P.z)<bh.z)?0.:1.; if(P.y<.68&&boxT(P,L,vec3(-.86,.685,-.44),vec3(.98,.72,.47))>0.) v=0.; sky+=outsideL(L)*c/d2*v; } }
  E+=sky*area/12.*ao;
  float hl=0.; if(uHole>0.){ vec3 L=vec3(0,2.6,0)-P; float d2=dot(L,L)+.3; L/=sqrt(d2); hl=uHole*max(dot(N,L),0.)*max(L.y,0.)*3.5/d2; E+=hl*vec3(1.,1.15,1.35)*ao; }
  // bounce from the sunlit desk and floor
  vec3 bp=vec3(.12,.72,.02)-P; float bd=dot(bp,bp)+.12; bp/=sqrt(bd); vec3 bo=vec3(1.,.70,.42)*uSunC.r*.085*max(dot(N,bp),0.)*max(-bp.y,0.)*.9/bd;
  vec3 am=vec3(.86,.72,.56)*(.78+.12*N.y-.22*N.x)+bo*2.2; vec3 e=min(min(P.x-W0.x,2.3-P.x),min(P.z+1.75,2.2-P.z))*vec3(1); float cr=.45+.55*sat(min(e.x,min(P.y+.05,2.62-P.y))/.5+.15);
  E+=am*ao*cr;
  vec3 c=E*al/PI, R=reflect(-V,N), F=fres(f0,dot(N,V),ro);
  if(s>0.) c+=uSunC*s*nl*ggx(N,V,uSun,ro)*F;
  float t=(W0.x-P.x)/R.x; vec3 rf=(f0.r>.5?vec3(.62,.56,.46)*(.55+.45*sat(R.y)):vec3(.10,.085,.065))*ao;
  if(t>0.){ vec3 q=P+R*t; float w=ro*t*.75+.01; vec2 a=smoothstep(W0.yz-w,W0.yz+w,q.yz)*(1.-smoothstep(W1.yz-w,W1.yz+w,q.yz)); float m=(1.-bar(q.z-${WIN.mz.toFixed(4)},.02,w)*.02/(.02+w))*(1.-bar(q.y-${WIN.my.toFixed(4)},.016,w)*.016/(.016+w)); rf=mix(rf,outsideL(R)*1.2,a.x*a.y*m); }
  if(glossy){ float b=boxT(P+N*.001,R,bl,bh); if(b>0.){ vec3 q=P+R*b; vec4 k=nz(vec2(floor(q.y/.015)*.137,.3)); rf=mix(rf,mix(vec3(.25),k.rgb,.6)*(.10+.5*sat(-R.x))*1.1,exp(-b*ro*6.)); } }
  return c+rf*F*mix(1.,.35,ro);
}
vec3 open(vec3 P,vec3 rel,vec3 N,vec3 V,vec3 al,float ro,vec3 f0,float ao,float sh){
  float nl=dot(N,uSun),s=nl>0.?sh:0.; vec3 E=uSunC*s*max(nl,0.)+PI*mix(uDn,uUp,.5+.5*N.y)*ao;
  vec3 R=reflect(-V,N),F=fres(f0,dot(N,V),ro); vec3 rf=mix(skyL(normalize(R+N*ro)),mix(uDn,uUp,.5+.5*R.y),ro)*ao;
  return E*al/PI+(s>0.?uSunC*s*nl*ggx(N,V,uSun,ro)*F:vec3(0))+rf*F*mix(1.,.4,ro);
}
vec3 lit(vec3 P,vec3 rel,vec3 N,vec3 V,vec3 al,float ro,vec3 f0,float ao,bool g){
  if(inRoom(P)) return room(P,rel,N,V,al,ro,f0,ao,g);
  bool attic=P.x>-1.52&&P.x<2.46&&abs(P.z-.25)*.66<4.60-P.y&&P.y>2.6&&P.y<4.7;
  if(attic){ float d=length(P.xz); vec3 L=normalize(vec3(-P.x,2.2-P.y,-P.z)); vec3 E=vec3(1.5,1.08,.70)*(.30+.9*max(dot(N,L),0.))/(.55+.35*d*d+.4*(P.y-2.6))+vec3(.16,.14,.13); vec3 S=PI*vec3(.62,.86,1.15)*(.35+.65*sat(N.y*.5+.5))*uRoof*(.30+1.2*exp(-d*d*.45)); return (E+S)*al/PI*ao; }
  return open(P,rel,N,V,al,ro,f0,ao,shA(rel+N*.0025)*(P.y<40.?shB(P+N*.03):1.));
}
`;
const AIR = `
uniform sampler2D uCl,uClD; uniform float uHasCl;
vec3 haze(vec3 c,vec3 rel){ float d=length(rel); vec3 v=rel/d; float a=uCam.y,b=a+rel.y,hm=abs(b-a)<1.?exp(-a/7000.):7000.*(exp(-min(a,b)/7000.)-exp(-max(a,b)/7000.))/abs(b-a);
  float mi=abs(b-a)<1.?exp(-a/1100.):1100.*(exp(-min(a,b)/1100.)-exp(-max(a,b)/1100.))/abs(b-a);
  vec3 T=exp(-d*(vec3(5.0,10.5,23.)*1e-6*hm+vec3(1.9e-5)*mi)); return c*T+mix(skyL(normalize(vec3(v.x,max(v.y,.03),v.z)))*(1.-T),skyL(v)*(1.-T)/max(1.-exp(-vec3(5.0,10.5,23.)*8e-3/max(-v.y,.02)*.75),vec3(.02)),smoothstep(2600.,6000.,uCam.y)*step(v.y,0.)); }
// Seen from high up the small cloud picture is drawn out with a cubic curve, so its own pixels do not show.
vec4 cl4(vec2 u){ vec2 n=vec2(textureSize(uCl,0)),p=u*n-.5,f=fract(p),i=floor(p)+.5,g=1.-f; vec2 a=g*g*g/6.,b=2./3.-.5*f*f*(2.-f),d=f*f*f/6.,c=1.-a-b-d,s0=a+b,s1=c+d,t0=(i-1.+b/s0)/n,t1=(i+1.+d/s1)/n; return (texture(uCl,t0)*s0.x+texture(uCl,vec2(t1.x,t0.y))*s1.x)*s0.y+(texture(uCl,vec2(t0.x,t1.y))*s0.x+texture(uCl,t1)*s1.x)*s1.y; }
vec3 overCloud(vec3 c,float d){ if(uHasCl<.5) return c; vec2 u=gl_FragCoord.xy/uRes;
#ifdef HIGH
  vec4 k=cl4(u);
#else
  vec4 k=texture(uCl,u);
#endif
  float t=texture(uClD,u).r/max(1.-k.a,1e-4); return mix(c,c*k.a+k.rgb,smoothstep(.72,.95,d/max(t,1.))); }
`;

// How closely people live, 0..1: only seen once it is dark.
const TOWN = `
float sn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNz,(i+f+.5)/256.,0.).r; }
float town(vec2 p){ float r=length(p),a=sn(p/6100.+1.7)*.55+sn(p/2300.+8.3)*.28+sn(p/19000.+4.1)*.34; return smoothstep(.56,.98,a)*smoothstep(700.,3200.,r); }
`;
export const vsFull = `${H} out vec2 vUv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; vUv=p*.5+.5; gl_Position=vec4(p,1.,1.); }`;

export const fsNoise2 = `${H} in vec2 vUv; out vec4 o; uvec3 h3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
void main(){ uvec2 p=uvec2(gl_FragCoord.xy); uvec3 a=h3(uvec3(p,1u)),b=h3(uvec3(p,2u)); o=vec4(vec3(a>>8u)/16777216.,float(b.x>>8u)/16777216.); }`;

export const fsNoise3 = `${H} in vec2 vUv; out vec4 o; uniform float uZ;
vec3 h(ivec3 c,int f){ c=((c%f)+f)%f; uvec3 v=uvec3(c)+uvec3(f*131); v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v>>8u)/16777216.; }
float wo(vec3 p,int f){ p*=float(f); ivec3 c=ivec3(floor(p)); float m=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ ivec3 q=c+ivec3(x,y,z); vec3 d=vec3(q)+h(q,f)-p; m=min(m,dot(d,d)); } return 1.-min(sqrt(m),1.); }
float gr(vec3 p,int f){ p*=float(f); ivec3 c=ivec3(floor(p)); vec3 u=p-vec3(c),s=u*u*u*(u*(u*6.-15.)+10.); float r=0.; for(int i=0;i<8;i++){ ivec3 k=ivec3(i&1,(i>>1)&1,i>>2); vec3 g=h(c+k,f)*2.-1.; vec3 w=mix(1.-s,s,vec3(k)); r+=dot(g,u-vec3(k))*w.x*w.y*w.z; } return r; }
void main(){ vec3 p=vec3(vUv,uZ); float a=0.,k=1.; int f=4; for(int i=0;i<5;i++){ a+=gr(p,f)*k; k*=.52; f*=2; } a=sat(a*.75+.5);
  float w1=wo(p,4)*.625+wo(p,8)*.25+wo(p,16)*.125,w2=wo(p,8)*.625+wo(p,16)*.25+wo(p,32)*.125,w3=wo(p,16)*.625+wo(p,32)*.375; o=vec4(sat((a-(w1-1.)*.55)/(1.+.55*.5)-.12),w1,w2,w3); }`;

export const fsSky = `${H} in vec2 vUv; out vec4 o; uniform float uAlt,uDip; uniform vec3 uSun;
const float R=6371e3,A=6471e3; const vec3 bR=vec3(5.802,13.558,33.1)*1e-6,bO=vec3(.65,1.881,.085)*1e-6; const float bM=5e-6;
float sph(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c; return q<0.?-1.:(-b+sqrt(q)); }
float hit(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c; return q<0.||b>0.?-1.:(-b-sqrt(q)); }
vec3 dn(float h){ return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 ext(vec3 k){ return bR*k.x+bM*1.1*k.y+bO*k.z; }
vec3 Ts(vec3 p){ if(hit(p,uSun,R)>0.) return vec3(0); float t=sph(p,uSun,A); vec3 k=vec3(0); float q=0.; for(int i=0;i<8;i++){ float e=pow(float(i+1)/8.,2.)*t,m=(q+e)*.5; k+=dn(length(p+uSun*m)-R)*(e-q); q=e; } return exp(-ext(k)); }
void main(){ float az=vUv.x*2.*PI,s=vUv.y*2.-1.,el=clamp(sign(s)*s*s*1.5708-uDip,-1.5707,1.5707); float sh=length(uSun.xz); vec3 S=vec3(sh,uSun.y,0.);
  vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)),p=vec3(0,R+max(uAlt,20.),0);
  // work in a frame where the sun lies towards +x
  float t=sph(p,d,A),g=hit(p,d,R); if(g>0.) t=g; float mu=dot(d,S); float pr=3./(16.*PI)*(1.+mu*mu),pm=.75*(1.-.64)/(4.*PI*pow(1.64-1.6*mu,1.5))+.25*(1.-.09)/(4.*PI*pow(1.09-.6*mu,1.5)); vec3 L=vec3(0),T=vec3(1); float q=0.;
  int NO=uAlt>2300.?48:28,NI=uAlt>2300.?14:6; for(int i=0;i<NO;i++){ float e=pow(float(i+1)/float(NO),2.)*t,ds=e-q; vec3 x=p+d*(q+ds*.5); q=e; vec3 k=dn(length(x)-R),X=ext(k); vec3 x2=vec3(x.x,x.y,x.z);
    float tt=sph(x2,S,A); vec3 kk=vec3(0); float qq=0.; for(int j=0;j<NI;j++){ float ee=pow(float(j+1)/float(NI),2.)*tt,m=(qq+ee)*.5; kk+=dn(length(x2+S*m)-R)*(ee-qq); qq=ee; } vec3 tS=exp(-ext(kk));
    vec3 sc=bR*k.x*(tS*pr+.055*tS)+bM*k.y*(tS*pm+.045*tS); vec3 a=exp(-X*ds); L+=T*sc*(1.-a)/max(X,vec3(1e-9)); T*=a; }
  o=vec4(L*22.,1.); }`;

export const fsCloud = `${H} ${FRAME} ${CLOUD} ${TOWN} in vec2 vUv; uniform float uAmb; layout(location=0) out vec4 o; layout(location=1) out vec4 oD; uniform mat4 uInv,uPrevVP; uniform vec3 uMove; uniform sampler2D uH0,uH1; uniform float uKeep,uFine;
float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
void main(){ vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w); float y=uCam.y; const float R=6371e3;
  o=vec4(0,0,0,1); oD=vec4(0,0,0,1);
  // entry and exit of the layer, with the curve of the earth
  float b=(R+y)*d.y, r2=(R+y)*(R+y); float c0=r2-(R+B0)*(R+B0),c1=r2-(R+B1)*(R+B1),q0=b*b-c0,q1=b*b-c1,t0,t1;
  if(y<B0){ t0=-b+sqrt(q0); t1=-b+sqrt(q1); if(d.y<-.002) return; }
  else if(y>B1){ if(q1<0.||b>0.) return; t0=-b-sqrt(q1); t1=q0>0.?-b-sqrt(q0):-b+sqrt(q1); }
  else { t0=0.; t1=(q0>0.&&b<0.)?-b-sqrt(q0):-b+sqrt(q1); }
  float hi=smoothstep(3500.,12000.,y); if(t0>mix(70000.,520000.,hi)) return; t1=min(t1,t0+mix(42000.,120000.,hi));
  float jit=fract(ign(gl_FragCoord.xy)+uFrame*.61803), mu=dot(d,uSun),t=t0,T=1.,wd=0.,ws=0.; vec3 L=vec3(0); float st=0.; int idle=0;
  vec3 cu=uUp*1.0,cd=mix(uDn,vec3(.55,.6,.62)*uAmb,.5);
  bool in_=y>B0-260.&&y<B1+40.; float base=in_?30.:uFine>.5?13.:24., gr=in_?.045:uFine>.5?.0095:.016, l0=in_?95.:26., lg=in_?5.2:1.9; int NS=in_?48:uFine>.5?190:120, NL=in_?2:5; gr*=1.-.62*hi; base*=1.+2.*hi;
  t+=jit*max(base,t0*mix(.012,gr,hi));
  for(int i=0;i<NS;i++){ if(t>t1||T<(in_?.05:.012)) break; st=max(base,t*gr); vec3 p=vec3(uCam.xz+d.xz*t,0.).xzy; p.y=y+d.y*t+t*t*(1.-d.y*d.y)/(2.*R); float lod=log2(max(t*mix(.0016,.00042,hi),1.)*.6);
    if(idle>3){ float c=dens(p,lod+1.,false); if(c<=0.){ t+=st*2.2; continue; } t-=st*1.4; idle=0; continue; }
    float k=dens(p,lod,t<mix(14000.,900000.,hi))*(1.-hi*smoothstep(80000.,320000.,t)); if(k>0.){ idle=0;
      float od=0.,ls=l0,x=0.; for(int j=0;j<NL;j++){ x+=ls; od+=dens(p+uSun*(x-ls*.5),lod+float(j)*.4,j<2&&t<5000.)*ls; ls*=lg; } if(in_) od*=mix(2.3,1.,sat((y-B0+260.)/380.));
      float h=(p.y-B0)/(B1-B0); vec3 sL=vec3(0); float A=1.,B=1.,C=1.; for(int m=0;m<3;m++){ sL+=B*exp(-od*A)*mix(hg(mu,-.18*C),hg(mu,.78*C),.62); A*=.32; B*=.62; C*=.45; }
      vec3 town_=uNight>0.?vec3(1.,.62,.30)*pow(town(p.xz),1.6)*uNight*.045:vec3(0); float pw=1.-.55*exp(-k*90.*2.); vec3 amb=mix(cd*.8+town_,cu*1.2+town_*.25,sat(h*2.2))*.62*(.55+.45*exp(-k*30.));
      vec3 S=uSunC*sL*pw*3.1+amb; float a=exp(-k*st); L+=T*(1.-a)*S; wd+=T*(1.-a)*t; ws+=T*(1.-a); T*=a; } else idle++;
    t+=st; }
  if(ws<.001) return; float D=wd/ws; vec3 rel=d*D;
  float hm=exp(-min(y,1500.)/7000.); float mm=exp(-min(y,1300.)/1100.); if(hi>0.){ hm=mix(hm,7000.*(.819-exp(-y/7000.))/(y-1400.),hi); mm=mix(mm,310./(y-1400.),hi); } vec3 X=exp(-D*(vec3(5.8,13.5,33.1)*1e-6*hm+vec3(1.4e-5)*mm)); float al=1.-T; L=L*X+mix(skyL(normalize(vec3(d.x,max(d.y,.02),d.z)))*(1.-X),skyL(d)*.85,hi)*al; T=mix(T,smoothstep(0.,1.,T),.3);
  if(any(isnan(L))||any(isinf(L))||isnan(T)) return; o=vec4(L,T);
  vec4 pc=uPrevVP*vec4(rel+uMove,1.); vec2 u=pc.xy/pc.w*.5+.5; if(uKeep>0.&&pc.w>0.&&all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){ vec4 h=texture(uH0,u); float hd=texture(uH1,u).r/max(1.-h.a,1e-4); if(hd>0.&&!any(isnan(h))) o=mix(o,h,uKeep*exp(-abs(hd-D)/D*1.5)); }
  oD=vec4(D*(1.-o.a),0,0,1);
}`;

const TERR = `
uniform sampler2D uT0,uT1,uT2,uT3;
#define SEA -26.
#ifdef HIGH
float tH(vec2 p){ float r=max(abs(p.x),abs(p.y)); return mix(textureLod(uT2,p/90000.+.5,0.).r,textureLod(uT3,p/1400000.+.5,0.).r,smoothstep(40000.,44500.,r)); }
#else
float tH(vec2 p){ float r=max(abs(p.x),abs(p.y)); float a=textureLod(uT0,p/1200.+.5,0.).r,b=textureLod(uT1,p/9000.+.5,0.).r,c=textureLod(uT2,p/90000.+.5,0.).r; float q=mix(mix(a,b,smoothstep(450.,560.,r)),c,smoothstep(3400.,4200.,r)); return r<40000.?q:mix(q,textureLod(uT3,p/1400000.+.5,0.).r,smoothstep(40000.,44500.,r)); }
#endif
`;
export const fsTerrain = `${H} in vec2 vUv; out vec4 o; uniform float uSpan;
float h1(ivec2 p){ uvec2 v=uvec2(p)*uvec2(1597334677u,3812015801u); uint n=(v.x^v.y)*1597334677u; n^=n>>15u; n*=2246822519u; return float(n>>8u)/16777216.; }
float vn(vec2 p){ ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+ivec2(1,0)),f.x),mix(h1(i+ivec2(0,1)),h1(i+1),f.x),f.y); }
float fb(vec2 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.3; a*=.5; } return s; }
void main(){ vec2 p=(vUv-.5)*uSpan; float r=length(p); vec2 w=p+140.*vec2(fb(p/900.,3),fb(p/900.+40.,3));
  bool big=uSpan>2e5; float hill=pow(fb(w/2600.+3.1,big?3:8),1.6)*520.-40., soft=(fb(p/210.,5)-.48)*26.; float inland=dot(p,normalize(vec2(.62,.78)));
  float d=inland+620.+230.*(fb(p/700.+9.,5)-.5)*2.+420.*(fb(p/3600.+2.,4)-.5)*2.; d+=smoothstep(26000.,120000.,r)*(150000.*(fb(p/170000.+5.3,5)-.47)*2.); float land=smoothstep(-160.,big?2400.:360.,d);
  float h=mix(0.,hill*smoothstep(300.,2600.,r)*smoothstep(0.,1800.,d+400.),smoothstep(200.,1500.,r))+soft*smoothstep(22.,190.,r); h=mix(-60.,h,land); { vec2 m=p-vec2(-23000.,-11200.); float a=atan(m.y,m.x),q=length(m)*(1.+.05*sin(a*3.+1.)+.03*sin(a*7.)); float rid=fb(vec2(a*5.5,q/9000.),5)-.5; float c=4137.*pow(max(0.,1.-q/17000.),2.5); c-=smoothstep(1000.,250.,q)*330.; h=max(h,c+rid*1500.*smoothstep(500.,4500.,q)*smoothstep(15000.,6000.,q)-30.); } o=vec4(h,0,0,1); }`;
export const vsLand = `${H} ${FRAME} ${TERR} layout(location=0) in vec2 aP; uniform mat4 uVP; out vec3 vW; out vec3 vRel;
void main(){ vec3 w=vec3(aP.x,0.,aP.y); w.y=max(tH(aP),SEA); if(length(aP)<14.) w.y=min(w.y,0.)-.04; vW=w; vRel=w-uCam; vRel.y-=dot(aP,aP)/(2.*6371e3); gl_Position=uVP*vec4(vRel,1.); }`;
// HIGH: the ground as seen from 9 km up and more, where a field is smaller than a pixel; night falls only there.
export const fsLand = high => `${H}${high ? '#define HIGH\n' : ''} ${FRAME} ${CLOUD} ${TOWN} ${SHADE} ${AIR} ${TERR} in vec3 vW,vRel; out vec4 o;
vec3 cell(vec2 p){ vec2 c=floor(p); vec3 b=vec3(9.,0,0); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 q=c+vec2(x,y); vec4 r=textureLod(uNz,(q+.5)/256.,0.); vec2 d=q+.15+.7*r.xy-p; float l=dot(d,d)/(.55+.6*r.z); if(l<b.x) b=vec3(l,r.w,r.z); } return b; }
#ifdef HIGH
// roads run along the edges between towns, so they are straight and they meet
float road(vec2 p,float w){ vec2 c=floor(p); float a=9.,b=9.; vec2 A=vec2(0),B=vec2(0); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 q=c+vec2(x,y),d=q+.1+.8*textureLod(uNz,(q+.5)/256.,0.).xy-p; float l=dot(d,d); if(l<a){ b=a; B=A; a=l; A=d; } else if(l<b){ b=l; B=d; } } float e=(b-a)*.5/max(length(B-A),1e-3); return exp(-sq(e/w)); }
float grain(vec2 p,float s,float t){ vec2 u=p/s,i=floor(u); vec4 k=textureLod(uNz,(i+.5)/256.,0.); vec2 q=u-i-.3-.4*k.xy; return step(1.-t,k.z)*exp(-dot(q,q)*22.)*(.25+5.*k.w*k.w*k.w*k.w); }
vec3 lamps(vec2 p,float h,float px){
  float t=town(p),a=t*1.05+(sn(p/830.+11.)-.5)*.42*smoothstep(0.,.35,t)+(sn(p/270.+31.)-.5)*.30*smoothstep(0.,.35,t); a=sat(a)*smoothstep(420.,160.,h)*smoothstep(SEA+2.,SEA+9.,h); float dry=smoothstep(420.,200.,h)*smoothstep(SEA+2.,SEA+9.,h);
  float w1=max(16.,px*.55),w2=max(9.,px*.45); float R=road(p/5200.+3.7,w1/5200.)*16./w1*dry*(.05+1.1*sqrt(a)+.16*sat(sn(p/9000.+8.)*3.-1.2)), Q=a>.02?road(p/1150.+9.1,w2/1150.)*9./w2*a:0.;
  float L=log2(max(px*3.2,24.)/24.),l=floor(L),f=L-l,s=24.*exp2(l); mat2 m=mat2(.8,.6,-.6,.8);
  float d=.10+.80*a,g=mix(grain(p,s,d)+.6*grain(m*p,s*2.7,d*.7),grain(p,s*2.,d)+.6*grain(m*p,s*5.4,d*.7),f);
  vec3 lc=mix(vec3(1.,.50,.17),vec3(1.,.84,.62),sat(a*1.1+.5*(sn(p/1700.+60.)-.5)));
  return lc*(a*a*.16+a*a*a*.42+g*(a*1.9+.05*dry*step(.55,sn(p/2600.+80.)))+R*1.5+Q*1.7); }
#endif
void main(){ vec2 p=vW.xz; float r=length(p),dist=length(vRel),px=dist*.0011/max(-normalize(vRel).y,.12); vec3 V=-normalize(vRel);
  float e=max(1.5,min(px*2.,r>40000.?2200.:400.)),h=tH(p); vec3 N=normalize(vec3(tH(p-vec2(e,0))-tH(p+vec2(e,0)),2.*e,tH(p-vec2(0,e))-tH(p+vec2(0,e)))); float slope=1.-N.y;
  vec3 c;
  float cs=1.,sy=max(uSun.y,.14); { vec3 q=vec3(p.x,h,p.y); float od=0.; 
#ifdef HIGH
    for(int i=0;i<2;i++){ float y=1020.+float(i)*280.; od+=dens(q+uSun*(y-h)/sy,2.,false)*280./sy; }
#else
    for(int i=0;i<4;i++){ float y=950.+float(i)*140.; od+=dens(q+uSun*(y-h)/sy,2.,false)*140./sy; }
#endif
     cs=.16+.84*exp(-od*.8); }
  if(h<SEA+.02){ float dep=sat((SEA-h)/16.); vec2 q=p*.05+uT*.02; float f=sat(1.5-px*.35); vec3 n=normalize(vec3((sn(p*.35+uT*.6)+sn(p*.9-uT*.8)*.6-.8)*.05*f+(sn(q)-.5)*.04,1.,(sn(p*.35+31.-uT*.5)+sn(p*.9+7.+uT*.7)*.6-.8)*.05*f+(sn(q+9.)-.5)*.04)); vec3 R=reflect(-V,n); R.y=abs(R.y); float F=.02+.98*pow(1.-sat(dot(n,V)),5.);
    vec3 body=mix(vec3(.10,.34,.33),vec3(.012,.075,.13),dep)*(uSunC.g*.10*cs*sat(uSun.y*4.)+.5*uUp.b/.78)*mix(1.,.30,uNight); c=mix(body,skyL(normalize(R+vec3(0,.03,0))),F)+uSunC*cs*ggx(n,V,uSun,.16+.1*sat(px*.02))*F*uSun.y*1.2;
    float foam=smoothstep(.5,.9,sn(p*.12+uT*.1)+(1.-dep*5.)*.5)*(1.-smoothstep(0.,.2,dep)); c=mix(c,vec3(.75)*(uSunC*cs*.35+uUp),foam*.7*sat(1.4-px*.06));
  } else {
    float n1=sn(p/37.),n2=sn(p/9.),n3=sn(p/310.+5.),n4=sn(p/120.+2.); float wood=smoothstep(.50,.56,n3*.55+n4*.35+n1*.14+slope*2.2-.35*exp(-r*r/9000.));
#ifdef HIGH
    c=mix(vec3(.25,.32,.078)*(.8+.4*n1),vec3(.29,.32,.10)*(.8+.4*n4),smoothstep(.055,.02,slope)*smoothstep(.44,.38,n3*.55+n4*.35+n1*.14)); c=mix(c,vec3(.082,.138,.032)*(.85+.3*n4),wood); float ao=1.-.38*wood; vec3 M=N;
#else
    vec3 g=mix(vec3(.17,.27,.055),vec3(.33,.38,.10),n1*.6+n2*.5-.05); float f=sat(1.2-px*3.); g*=1.+f*(1.1*(sn(p*3.1)*.6+sn(p*vec2(9.,7.))*.4-.5)); g*=.78+.44*sn(p/2.3+9.)*sat(1.4-px)+.2*n2; g=mix(g,vec3(.30,.27,.12),smoothstep(.62,.8,sn(p/17.+40.))*.35);
    // small fields between the woods
    float ang=.38+.5*floor(sn(p/900.+3.)*4.)*.6; vec2 q=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*(p+9.*vec2(n1,n4)); q/=vec2(62.,27.); q.x+=.5*mod(floor(q.y),2.); vec2 id=floor(q),fr=q-id; vec4 k=textureLod(uNz,(id+.5)/256.,0.); float edge=min(min(fr.x,1.-fr.x)*62.,min(fr.y,1.-fr.y)*27.);
    vec3 fc=k.x<.35?vec3(.19,.33,.07):k.x<.6?vec3(.36,.43,.09):k.x<.78?vec3(.52,.45,.15):k.x<.9?vec3(.33,.24,.14):vec3(.14,.27,.08); fc*=.88+.24*k.y; fc*=1.+.14*sin(q.y*27./1.6*6.283*(.8+.4*k.z))*sat(1.3-px*2.); fc=mix(vec3(.17,.17,.075),fc,smoothstep(.7,.7+max(1.3,px*1.5),edge));
    float farm=smoothstep(130.,240.,r)*smoothstep(.055,.02,slope)*smoothstep(.44,.38,n3*.55+n4*.35+n1*.14); c=mix(g,fc,farm);
    // footpath from the door
    vec2 pp=p-vec2(.3,0.); float pw=abs(pp.x-6.*sin(pp.y*.045)-2.*sin(pp.y*.11)); if(p.y>2.) c=mix(c,vec3(.36,.29,.19)*(.8+.4*n2),smoothstep(1.1,.6,pw+.5*sn(p*1.7))*smoothstep(260.,200.,p.y)*(1.-wood));
    c=mix(c,vec3(.20,.17,.115)*(.8+.5*sn(p*2.)),smoothstep(4.6,3.4,max(abs(p.x-.47)-.6,abs(p.y-.25)))*.8);
    float ao=1.; vec3 M=N;
    if(wood>.01){ vec2 u=p/7.5; vec3 k0=cell(u); float fd=sat(1.6-px*.35),E=.07; float dx=cell(u+vec2(E,0)).x-k0.x,dy=cell(u+vec2(0,E)).x-k0.x; vec3 cn=normalize(N+vec3(dx,0.,dy)/E*.62*fd); vec3 cc=mix(vec3(.045,.10,.024),vec3(.13,.19,.042),k0.y)*(.85+.3*n4); if(k0.z>.93) cc=vec3(.15,.13,.04); float dome=mix(.62,1.05-.75*smoothstep(.05,.75,k0.x),fd); c=mix(c,cc,wood); M=normalize(mix(N,cn,wood)); ao=mix(1.,dome,wood); }
#endif
    c=mix(c,vec3(.52,.45,.32),smoothstep(SEA+5.,SEA+1.8,h+2.*n2)); c=mix(c,vec3(.23,.215,.19),smoothstep(.22,.34,slope+.08*n2));
    if(h>1300.){ float a=atan(p.y+11200.,p.x+23000.); float sn1=smoothstep(1750.,2250.,h+1100.*(nz(vec2(a*.055,h*.00004)).r-.5)+500.*(nz(vec2(a*.21,h*.00009)).g-.5)); c=mix(vec3(.11,.105,.12),vec3(.86,.88,.93),sn1); ao=1.; M=N; }
    
#ifdef HIGH
    float sh=cs;
#else
    float sh=cs*shB(vW+vec3(0,.05,0));
#endif
    c=c/PI*(uSunC*max(dot(M,uSun),0.)*sh*mix(1.,ao,.75)+PI*uUp*(h>1300.?1.5:1.)*(.6+.4*M.y)*ao*(.6+.4*cs));
#ifdef HIGH
    if(uNight>0.){ c*=mix(1.,h>1300.?2.2:.55,uNight); if(h<420.) c+=uNight*lamps(p,h,px); }
#endif
  }
  c=overCloud(haze(c,vRel),dist); if(any(isnan(c))) c=vec3(0); o=vec4(c,1.); }`;

export const vsSky = `${H} uniform mat4 uInv; out vec3 vD; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; vec4 f=uInv*vec4(p,1.,1.); vD=f.xyz/f.w; gl_Position=vec4(p,1.,1.); }`;
export const fsSkyDraw = `${H} ${FRAME} ${AIR} uniform mat3 uGal; in vec3 vD; out vec4 o; void main(){ vec3 d=normalize(vD); vec3 c=skyL(d); float m=dot(d,uSun); if(uNight>0.){ vec3 g=uGal*d; float b=asin(clamp(g.z,-1.,1.)),n=textureLod(uN3,g*.62+.2,0.).r,n2=textureLod(uN3,g*1.9+.4,0.).g,n3=.5*textureLod(uN3,g.zxy*3.1+.7,0.).r+.5*textureLod(uN3,g.yzx*1.3+.1,0.).g; float w=exp(-b*b/.045)*(.35+.65*sat(g.x*.5+.6)); float du=smoothstep(.42,.75,n2*.6+n*.5-.10*abs(b)*8.)*exp(-b*b/.012); c+=uNight*mix(vec3(.026,.032,.050),vec3(.072,.063,.060),exp(-b*b/.010))*w*(.30+2.1*n*n3)*(1.-.78*du); } c+=uSunC*14.*smoothstep(.99995,.99999,m)+uSunC*(.10*pow(max(m,0.),3500.)+.022*pow(max(m,0.),300.)+.006*pow(max(m,0.),40.)); o=vec4(min(overCloud(c,1e7),vec3(400.)),1.); }`;

// The stars: true places for the bright ones, chance for the rest.
export const vsStar = `${H} layout(location=0) in vec4 aS; layout(location=1) in vec3 aC; uniform mat4 uVP; uniform float uNight,uPx,uT,uDip; out vec3 vC; void main(){ gl_Position=aS.y<-sin(uDip)?vec4(2.,2.,2.,1.):uVP*vec4(aS.xyz*4e5,1.); float s=sqrt(aS.w); float r=clamp(1.15+s*.55,1.2,3.6)*uPx; gl_PointSize=r*4.; vC=aC*aS.w*uNight*(1.44/(r*r))*uPx*uPx*4.6; }`;
export const fsStar = `${H} in vec3 vC; out vec4 o; void main(){ vec2 q=gl_PointCoord*4.-2.; o=vec4(vC*exp(-dot(q,q)*1.6),0.); }`;

// Books -------------------------------------------------------------------------------------------------
export const vsBook = `${H} ${FRAME} ${CLOUD} layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in vec4 aN; layout(location=3) in vec3 iP; layout(location=4) in vec4 iQ; layout(location=5) in vec3 iD; layout(location=6) in vec3 iC; layout(location=7) in vec3 iI;
uniform mat4 uVP; out vec3 vL,vN,vRel; flat out vec3 vD,vC,vI; flat out vec4 vQ; flat out float vPart; flat out float vFog;
void main(){ vec3 l=aA*iD+aB; vL=l; vD=iD; vC=iC; vI=iI; vQ=iQ; vPart=aN.w; vN=aN.xyz; vRel=iP+qr(iQ,l); vFog=dens(uCam+iP*.5,0.,true); gl_Position=uVP*vec4(vRel,1.); }`;
export const vsBookSh = `${H} layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=3) in vec3 iP; layout(location=4) in vec4 iQ; layout(location=5) in vec3 iD; uniform mat4 uVP;
void main(){ vec3 l=aA*iD+aB; vec3 p=iP+l+2.*cross(iQ.xyz,cross(iQ.xyz,l)+iQ.w*l); gl_Position=uVP*vec4(p,1.); }`;
export const fsNone = `${H} void main(){}`;
export const fsBook = `${H} ${FRAME} ${SHADE} ${AIR} in vec3 vL,vN,vRel; flat in vec3 vD,vC,vI; flat in vec4 vQ; flat in float vPart; flat in float vFog; uniform sampler2D uSpine,uFront,uCover; uniform float uSpill; out vec4 o;
void main(){ int part=int(vPart+.5); vec3 l=vL,n=normalize(vN),c=vC; float hard=step(.5,fract(vI.z)*2.),seed=fract(floor(vI.z)*.137+.31),ro=mix(.34,.72,hard),mt=0.,ao=1.; vec3 f0=vec3(.04); bool one=vI.y<-.5,blank=vI.x<-.5; if(one) hard=1.; float glow=max(0.,vI.y-100.); vec3 em=vec3(0); if(blank) seed=.5;
  float fw=length(fwidth(l)); vec4 w=nz(l.xz*3.1+seed*7.),w2=nz(l.xy*vec2(5.,23.)+seed*3.);
  if(part==2){ float k=l.y*3300.; vec4 a=nz(vec2(l.x*1.3+l.z*1.7+seed,l.y*46.)),b=nz(vec2(l.x*.4+l.z*.6+seed*5.,l.y*11.)); float f=sat(1.3-fw*1500.); c=vec3(.80,.72,.57)*(1.-.34*f*(a.r-.35)-.16*(b.g-.5)); c=mix(c,vec3(.55,.40,.24),.35*seed*(.4+.6*b.b)); if(blank){ c=mix(c,vec3(.88),.8); em=vec3(.66,.66,.67)*.56*uNight*(1.-.5*f*(a.r-.35)); } ro=.95; n.y+=(a.g-.5)*.8*f; ao=.55+.45*smoothstep(0.,.006,min(l.y,vD.y-l.y)); if(glow>0.) em=vec3(1.,.58,.23)*glow*1.55*(.45+1.5*sat(min(l.y,vD.y-l.y)*160.))*(1.-.42*f*(a.r-.35)-.2*(b.g-.5)); }
  else {
    float lum=dot(c,vec3(.3,.6,.1)); vec3 ink=lum>.22?vec3(.03,.026,.024):vec3(.82,.77,.66);
    if(part==1){ float u=.5-l.x/vD.x,s=min(1.,vD.y/.0125),y=(l.y-vD.y*.5)/(.174*s)*1024.; if(seed<.3){ float b=step(u,.055)+step(.945,u); c=mix(c,ink,b*.75); } else if(seed>.78) c=mix(c,vec3(.80,.75,.64),step(.72,u)*step(u,.965)*.9);
      if(abs(y)<37.&&!one&&!blank){ float k=vI.x,col=floor(k/46.); vec2 uv=vec2((u+col)/3.,((k-46.*col)*88.+44.+y)/(46.*88.)); float a=texture(uSpine,uv).r; vec3 ik=seed>.78&&u>.72?vec3(.03):ink; if(hard>.5&&seed>.3&&lum<.22){ mt=a; c=mix(c,vec3(.62,.42,.16),a); } else c=mix(c,ik,a*.94); }
      if(one){ float b=step(abs(u-.06),.004)+step(abs(u-.94),.004); mt=b; c=mix(c,vec3(.62,.42,.16),b); } }
    if(part==0){ vec2 uv=vec2(.5+l.z/vD.z,.5-l.x/vD.x); if(one){ float a=texture(uFront,uv).r; mt=a; } else if(vI.y<28.){ vec2 q=(vec2(mod(vI.y+.5,7.)-.5,floor((vI.y+.5)/7.))+clamp(uv,.004,.996))/vec2(7.,4.); c=pow(texture(uCover,q).rgb,vec3(2.2)); if(vI.y>22.5) em=c*.42*uNight; } }
    if(hard>.5){ float f=sat(1.4-fw*2600.); vec2 q=(part==1?l.xy:l.xz)*6283./.62; n+=(part==1?vec3(cos(q.x)*.16,sin(q.y)*.16,0.):vec3(cos(q.x)*.16,0.,sin(q.y)*.16))*f*(1.-mt); c*=1.-.22*f*(1.-mt)*(.5+.5*sin(q.x)*sin(q.y)); float j=(part==0||part==3)?exp(-sq((l.z-vD.z*.5+.0095)/.0016)):0.; ao*=1.-.45*j; }
    // rubbed edges
    vec3 h=vec3(vD.x*.5-abs(l.x),min(l.y,vD.y-l.y),vD.z*.5-abs(l.z)); float ed=part==1?h.x:min(h.x,h.z); c=mix(c,mix(c,vec3(.72,.68,.6),.55),smoothstep(.0022,.0002,ed)*smoothstep(.45,.75,nz(l.xz*.09+l.y+seed).r)*(one?.16:.6)); c*=.93+.14*w.g; ro=clamp(ro+(w2.b-.5)*.12,.2,1.);
    if(part==1) ao*=.62+.38*smoothstep(0.,.0035,min(l.y,vD.y-l.y));
    if(part==4) ao*=.75;
    if(glow>0.) em=(c*1.35+.02)*vec3(1.,.70,.40)*glow*(part==1?1.5*(.55+.45*sin(3.14159*sat(l.y/vD.y)))*(.8+.4*w2.g):.42); if(blank) em=vec3(.66,.67,.70)*(part==0?.80:.58)*uNight*(.9+.2*w2.g);
  }
  if(mt>0.){ vec3 gd=vec3(1.,.74,.36); f0=mix(f0,gd,mt); c*=1.-mt*.93; ro=mix(ro,.27+.12*w.b,mt); }
  if(one&&part!=1) ao=1.;
  vec3 N=normalize(qr(vQ,n)),V=-normalize(vRel),P=uCam+vRel; if(dot(N,V)<0.) N=normalize(N-V*(dot(N,V)-.02));
  if(P.z<-1.4&&P.y<2.45) ao*=.8;
  vec3 r=lit(P,vRel,N,V,c,ro,f0,ao,false); float d=length(vRel); r=mix(uUp*1.1+uSunC*.045,r,exp(-vFog*d)); r+=em+c*vec3(1.,.62,.30)*uSpill*(.35+.65*ao)*(blank?.55-.45*N.y:1.); o=vec4(r,1.); }`;

// The stack where single books are too small to draw: a long box with one stripe per book.
export const vsFar = `${H} ${FRAME} layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; uniform mat4 uVP; uniform vec4 uSpan; uniform float uPxA; out vec3 vRel; out vec2 vN; out float vY,vCov;
void main(){ float s=sign(aP.y),k=abs(aP.y),lim=s>0.?uSpan.y:uSpan.x,y=uSpan.z+(lim-uSpan.z)*pow(k,5.); if(lim<uSpan.z) y=lim; float dd=length(vec3(uCam.x,y,uCam.z)),wk=max(1.,mix(.80,1.7,min(1.,uNight*3.))*uPxA*dd/.0575); vCov=1./wk; vRel=vec3(aP.x*.0815*wk,s*y,aP.z*.0575*wk)-vec3(uCam.x,0.,uCam.z); vY=uCam.y+s*y; vN=aN; gl_Position=uVP*vec4(vRel,1.); }`;
export const fsFar = `${H} ${FRAME} ${CLOUD} ${SHADE} ${AIR} in vec3 vRel; in vec2 vN; in float vY,vCov; uniform sampler2D uStripe; uniform float uBlur; uniform vec3 uWave; out vec4 o;
void main(){ float d=length(vRel),b=(vY-.72)/.015, w=max(fwidth(b),uBlur); vec2 q=vec2((floor(b)+.5)/4096.,.5); vec3 c=mix(textureLod(uStripe,q,0.).rgb,textureLod(uStripe,vec2(b/4096.,.5),clamp(log2(w)+1.,0.,9.)).rgb,sat(w*1.2)); float hi=b,ph=.42*sin(hi/520.)+.33*sin(hi/2900.+1.)+.9*sin(hi/17000.+2.); vec3 hu=.42+.40*cos(6.2832*(vec3(0.,.36,.68)+ph)); c=mix(c,hu*hu*1.15,.24*smoothstep(300.,1500.,hi)); c*=1.+(.75*(nz(vec2((abs(vN.x)>.5?vRel.z:vRel.x)*1.9+uCam.x,uT*3.7)).r-.5)+.5*(nz(vec2((abs(vN.x)>.5?vRel.z:vRel.x)*5.3,uT*2.1)).g-.5))*sat(w*.03);
  float f=fract(b),g=mix(.62+.38*smoothstep(0.,.22,min(f,1.-f)),.86,sat(w)); if(abs(vN.x)>.5) c=mix(c,vec3(.80,.72,.58),.5); 
  vec3 N=normalize(vec3(vN.x,0.,vN.y)),V=-normalize(vRel); vec3 P=vec3(uCam.x+vRel.x,vY,uCam.z+vRel.z); vec3 r=lit(P,vRel,N,V,c,.7,vec3(.04),g,false); r=haze(r,vRel);
  float od=0.; vec3 e=vRel; float y0=uCam.y,y1=vY; float a=sat((clamp(B0,min(y0,y1),max(y0,y1))-y0)/(y1-y0+1e-3)),z=sat((clamp(B1,min(y0,y1),max(y0,y1))-y0)/(y1-y0+1e-3)); float t0=min(a,z),t1=max(a,z); if(t1>t0){ float j=ign(gl_FragCoord.xy); for(int i=0;i<14;i++) od+=dens(uCam+vRel*mix(t0,t1,(float(i)+j)/14.),1.,true); od*=(t1-t0)*d/14.; }
  float k=exp(-od); r=r*k+(uUp*1.05+uSunC*.05)*(1.-k); vec3 em=vec3(0);
  if(uWave.x>0.){ float age=uWave.x-uWave.z*pow(clamp(vY/uWave.y,1e-6,1.),.7); if(age>0.){ float l=mix(step(.5,textureLod(uStripe,q,0.).a),textureLod(uStripe,vec2(b/4096.,.5),clamp(log2(w)+1.,0.,9.)).a,sat(w*1.2)); l*=.80+.55*nz(vec2(b*.00021,.3)).r*nz(vec2(b*.0000137,.7)).g*2.2; em=l*vec3(1.,.66,.33)*(c*.9+.75)*1.7*sat(age*5.)*(1.+5.*exp(-age*5.))*(.25+.75*k); } }
  if(any(isnan(r))) r=vec3(0); if(any(isnan(em))) em=vec3(0); o=vec4((r+vec3(.10,.095,.115)*min(1.,uNight*3.)*(1.-.5*vCov))*pow(vCov,mix(1.,.10,min(1.,uNight*3.)))+em*1.9*pow(vCov,.06),vCov); }`;

// Boxes, tiles, trees ------------------------------------------------------------------------------------
const FLY = `
uniform float uBreak,uBreakR; float h1(float n){ return fract(sin(n)*43758.5453); }
vec3 fly(vec3 p,inout vec4 q,float brk,out float gone){ gone=0.; if(brk<.5) return p; float r=length(p.xz),R=1.22+.38*h1(p.x*7.1+p.z*3.3); if(r>R||p.y<2.55) return p; bool roof=p.y>3.; float t0=(roof?uBreakR:uBreak)+r*.022; float t=uT-t0; if(t<0.) return p; gone=1.;
  float a=h1(p.x*13.7+p.z*5.1),b=h1(p.x*3.9+p.z*17.3),c=h1(p.y*9.+p.x*31.); vec2 o=p.xz/max(r,.08); vec3 v=vec3(o.x*(1.6+3.2*a)+(c-.5)*1.6,2.4+6.8*b*exp(-r*.6),o.y*(1.6+3.2*a)+(b-.5)*1.6); if(roof) v*=1.35; p+=v*t; p.y-=4.9*t*t; vec3 ax=normalize(vec3(a-.5,c-.5,b-.5)+.001); float an=t*(5.+16.*c); vec4 k=vec4(ax*sin(an*.5),cos(an*.5)); q=vec4(k.w*q.xyz+q.w*k.xyz+cross(k.xyz,q.xyz),k.w*q.w-dot(k.xyz,q.xyz)); return p; }
`;
export const vsSolid = `${H} ${FRAME} ${FLY} layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=3) in vec3 iP; layout(location=4) in vec4 iQ; layout(location=5) in vec3 iH; layout(location=6) in vec3 iC; layout(location=7) in vec2 iM;
uniform mat4 uVP; uniform float uShadow; out vec3 vL,vN,vRel,vW; flat out vec3 vH,vC; flat out vec4 vQ; flat out float vM,vGone;
void main(){ vec4 q=iQ; float g; vec3 p=fly(iP,q,iM.y,g); vL=aP*iH; vH=iH; vC=iC; vQ=q; vM=iM.x; vGone=g; vN=normalize(aN/iH); vW=p+qr(q,vL); vRel=vW-uCam; gl_Position=uVP*vec4(uShadow>.5?vW:vRel,1.); if(uShadow>.5&&g>.5) gl_Position=vec4(9.,9.,9.,1.); }`;
export const fsSolid = `${H} ${FRAME} ${SHADE} ${AIR} in vec3 vL,vN,vRel,vW; flat in vec3 vH,vC; flat in vec4 vQ; flat in float vM,vGone; out vec4 o;
void main(){ vec3 n=normalize(vN),c=vC; int m=int(vM+.5); float ro=.8,ao=1.; vec3 f0=vec3(.04); bool glossy=false;
  if(m!=3){ float b=min(.0022,min(vH.x,min(vH.y,vH.z))*.5); vec3 a=abs(vL); vec3 k=max(a-(vH-b),0.)*sign(vL); if(dot(k,k)>1e-12) n=normalize(k); }
  if(m==1||m==4){ // timber, grain along the longest side
    vec3 l=vL,h=vH; vec2 u=h.x>=h.z?l.xz:l.zx; if(abs(n.y)<.5) u.y=u.y+l.y*1.3; float id=fract(dot(vC,vec3(91.7,37.1,57.3))+(m==1&&vH.x>.8&&vH.z>.4?floor((vL.z+.44)/.1525)*.37:0.)); u+=id*vec2(3.7,1.9);
    float fw=length(fwidth(u)),s=sat(1.35-fw*600.); float wv=nz(vec2(u.x*.0016,u.y*.021)).r*1.6+nz(vec2(u.x*.004+.3,u.y*.05)).g*.5; float rg=.5+.5*sin((u.y*70.+wv*30.)*2.); rg=rg*rg*(3.-2.*rg); float fi=nz(vec2(u.x*.014,u.y*.9)).a*.6+nz(vec2(u.x*.03+.4,u.y*2.1)).r*.4,po=nz(vec2(u.x*.10,u.y*4.6)).b;
    c*=.93+.17*(rg-.5)*sat(1.2-fw*90.)+.26*(fi-.5)+.10*(nz(u*vec2(.003,.012)).r-.5); c*=1.-.34*s*smoothstep(.74,.95,po)*(.4+.6*rg); c=pow(c,vec3(1.,1.03,1.08)); ro=.33+.16*fi+.25*s*smoothstep(.72,.93,po); if(m==4) ro=.6; glossy=vH.x>.8&&vH.z>.4&&n.y>.5;
    if(glossy){ float sm=(vL.z+.44)/.1525,fs=abs(fract(sm+.5)-.5)*.1525; c*=1.-.5*smoothstep(.0011,.0003,fs); n.xz+=(nz(u*vec2(.4,.9)).rg-.5)*.012; } else ro=.62; }
  if(m==2){ vec4 a=nz(vW.xy*.21+vW.z*.17),b=nz(vW.zy*1.7+vW.x); c*=.93+.09*a.r+.05*b.g; n+=(b.rgb-.5)*.05; ro=.95; if(!inRoom(vW)&&vW.y<1.05) c=vec3(.075,.050,.034)*(.8+.4*nz(vec2(floor((vW.x+vW.z)/.16)*.31,vW.y*.02)).r); }
  if(m==3){ ro=.42; f0=vec3(.055); c*=.85+.3*nz(vL.xz*1.3+vC.xy*50.).r; ao=.55+.45*smoothstep(-.15,-.06,vL.z)*1.; }
  vec3 N=normalize(qr(vQ,n)),V=-normalize(vRel); if(!gl_FrontFacing&&m==3) N=-N; if(m!=3&&vW.y<2.4&&vW.z<-1.5&&inRoom(vW)) ao*=.5+.5*sat((vW.z+1.75)/.27);
  if(vW.z<-1.4&&vW.y<2.4&&m==2) ao*=.6;
  vec3 P=vW; vec3 r; if(vGone>.5){ float up=smoothstep(2.4,3.0,P.y)*(P.y>4.3?1.:.35+.65*uRoof); r=mix(room(vec3(P.x,min(P.y,2.55),P.z),vRel,N,V,c,ro,f0,1.,false),open(P,vRel,N,V,c,ro,f0,1.,P.y>4.4?1.:0.),up); } else r=lit(P,vRel,N,V,c,ro,f0,ao,glossy);
  if(!inRoom(P)) r=overCloud(haze(r,vRel),length(vRel)); o=vec4(r,1.); }`;

export const vsTree = `${H} ${FRAME} layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=3) in vec4 iP; layout(location=4) in vec2 iS; uniform mat4 uVP; uniform float uShadow; out vec3 vN,vRel,vW,vO; flat out float vS;
void main(){ float c=cos(iS.x),s=sin(iS.x); mat3 r=mat3(c,0.,s,0.,1.,0.,-s,0.,c); vec3 p=r*aP*iP.w; p.x+=.02*iP.w*sin(uT*1.3+iP.x)*aP.y; vW=iP.xyz+p; vO=aP; vN=r*aN; vS=iS.y; vRel=vW-uCam; gl_Position=uVP*vec4(uShadow>.5?vW:vRel,1.); }`;
export const fsTree = `${H} ${FRAME} ${SHADE} ${AIR} in vec3 vN,vRel,vW,vO; flat in float vS; out vec4 o;
void main(){ vec4 a=textureLod(uN3,vO*.9+vS,0.),b=textureLod(uN3,vO*2.7+vS,0.); float k=a.g*.5+b.b*.5; vec3 N=normalize(normalize(vN)+(b.rgb-.45)*1.3+(a.gba-.45)*1.1); vec3 c=mix(vec3(.045,.10,.02),vec3(.20,.29,.055),smoothstep(.25,.75,k))*(.8+.45*vS); float ao=(.35+.65*smoothstep(.4,2.2,vO.y))*(.45+.75*smoothstep(.25,.6,k)); float sh=shB(vW+N*.25);
  vec3 r=c/PI*(uSunC*sh*(max(dot(N,uSun),0.)*.85+.13)*ao+PI*mix(uDn,uUp,.5+.5*N.y)*ao); o=vec4(overCloud(haze(r,vRel),length(vRel)),1.); }`;

// Dust in the sunbeam, and the dust the stack throws up
export const vsDust = `${H} ${FRAME} ${PANE} uniform mat4 uVP; uniform float uPx; out float vA; float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float i=float(gl_VertexID); vec3 b=vec3(h(i),h(i+.37),h(i+.71)),p=vec3(-1.2,.75,-1.)+b*vec3(2.2,1.5,2.); p+=.05*vec3(sin(uT*.31+i),sin(uT*.23+i*2.)-uT*.1,cos(uT*.27+i*3.)); vec3 r=p-uCam; gl_Position=uVP*vec4(r,1.); float d=length(r); gl_PointSize=clamp(uPx*(.0011+.0012*b.x)/d,1.,5.); vA=sunWin(p)*(.25+.75*b.y)*smoothstep(.12,.4,d)*min(1.,uPx*.0018/d); }`;
export const fsDust = `${H} uniform vec3 uSunC; in float vA; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; o=vec4(uSunC*.075*vA*smoothstep(1.,.1,dot(q,q)),0.); }`;
export const vsPuff = `${H} ${FRAME} uniform mat4 uVP; uniform vec3 uR,uU; uniform float uBreak,uBreakR; out vec2 vQ; out float vA; flat out float vK; float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float i=float(gl_InstanceID); bool roof=gl_InstanceID>=34; float t=uT-(roof?uBreakR:uBreak); vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=q; vK=i; if(t<0.||t>3.5){ gl_Position=vec4(9.); return; } float a=h(i)*6.283,s=.25+1.5*h(i+.3); float k=1.-exp(-t*3.2); vec3 p=vec3(cos(a)*(.25+s*1.5*k),(roof?4.55:2.62)+(.15+1.5*h(i+.6))*k-.12*t,sin(a)*(.25+s*1.5*k)); float R=(.16+.6*k)*(.7+.8*h(i+.9)); vA=(roof?.30:.34)*exp(-t*1.7)*smoothstep(0.,.05,t); vec3 r=p-uCam+(uR*q.x+uU*q.y)*R; vA*=smoothstep(.25,.9,length(p-uCam)); gl_Position=uVP*vec4(r,1.); }`;
export const fsPuff = `${H} ${FRAME} in vec2 vQ; in float vA; flat in float vK; out vec4 o; void main(){ float n=nz(vQ*.012+vK*.13).r*.6+nz(vQ*.03+vK*.31).g*.4; float a=vA*smoothstep(1.,.15,length(vQ)+.55*(n-.4)); vec3 c=vK>33.5?vec3(.62,.58,.52)*(uUp*.9+uSunC*.13):vec3(.62,.52,.40)*(.42+uRoof*.8); o=vec4(c*a,a); }`;

// After the picture ----------------------------------------------------------------------------------------
const DEPTH = `uniform sampler2D uZ; uniform vec2 uNF; float dist(vec2 u){ float z=textureLod(uZ,u,0.).r; return z>.9999999?1e6:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }`;
export const fsCoc = `${H} ${DEPTH} in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec3 uLens; uniform vec2 uPix; float coc(float d){ return clamp(uLens.x*(d-uLens.y)/d,-uLens.z,uLens.z); }
void main(){ vec3 c=vec3(0); float s=0.,k=0.; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i&1,i>>1)-.5)*uPix; vec3 a=min(textureLod(uC,u,0.).rgb,vec3(30.)); float w=1./(1.+max(a.r,max(a.g,a.b))); float q=coc(dist(u)); c+=a*w; s+=w; k=abs(q)>abs(k)?q:k; } o=vec4(c/s,k); }`;
export const fsGather = `${H} in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec2 uPix; uniform float uMax; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec4 c=textureLod(uC,vUv,0.); vec3 s=c.rgb; float W=1.,near=max(-c.a,0.),j=ign(gl_FragCoord.xy)*6.283; const int N=56; float cov=0.; for(int i=0;i<N;i++){ float r=sqrt((float(i)+.5)/float(N))*uMax,a=float(i)*2.39996+j; vec4 q=textureLod(uC,vUv+vec2(cos(a),sin(a))*r*uPix,0.); float k=abs(q.a); if(q.a>c.a+.8) k=min(k,abs(c.a)); float w=smoothstep(r-1.,r+1.,k)/max(1.,k*k*.06+.6); s+=q.rgb*w; W+=w; cov+=smoothstep(r-1.,r+1.,-q.a); } o=vec4(s/W,max(abs(c.a),min(uMax,cov/float(N)*uMax*2.6))); }`;
export const fsMix = `${H} in vec2 vUv; out vec4 o; uniform sampler2D uC,uB; void main(){ vec2 h=1.1/vec2(textureSize(uB,0)); vec4 b=vec4(0); for(int i=0;i<9;i++){ vec2 k=vec2(i%3-1,i/3-1); b+=textureLod(uB,vUv+k*h,0.)*(k.x==0.?2.:1.)*(k.y==0.?2.:1.)/16.; } o=vec4(mix(min(textureLod(uC,vUv,0.).rgb,vec3(60.)),b.rgb,smoothstep(.35,1.3,b.a)),1.); }`;
export const fsMove = `${H} ${DEPTH} in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform mat4 uInv,uPrevVP; uniform vec3 uMove; uniform float uShut; uniform vec2 uPix; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float d=dist(vUv),rc=min(.025,length(uMove)*.5); if(rc>.004){ float q=fract(sin(dot(gl_FragCoord.xy,vec2(39.346,11.135)))*24634.6345); for(int i=0;i<10;i++) d=min(d,dist(clamp(vUv+vec2(0.,((float(i)+q)/10.*2.-1.)*rc),0.,1.))); } d=min(d,4000.); vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 v=normalize(f.xyz/f.w); vec4 fw=uInv*vec4(0.,0.,1.,1.); v/=dot(v,normalize(fw.xyz/fw.w)); vec4 p=uPrevVP*vec4(v*d+uMove,1.); vec2 u=p.w>.02?p.xy/p.w*.5+.5:vUv-vec2(0.,sign(uMove.y)*.5); vec2 m=(vUv-u)*uShut; float l=length(m); m*=min(1.,.05/max(l,1e-5)); vec3 c=textureLod(uC,vUv,0.).rgb; if(length(m/uPix)<.7){ o=vec4(c,1.); return; } vec2 e=abs(m)*.5, at=clamp(vUv,e,1.-e); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 s=vec3(0); for(int i=0;i<26;i++) s+=min(textureLod(uC,at+m*((float(i)+j)/26.-.5),0.).rgb,vec3(40.)); o=vec4(s/26.,1.); }`;
export const fsDown = `${H} in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec2 uPix; uniform float uFirst; void main(){ vec3 s=vec3(0); float W=0.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec3 a=textureLod(uC,vUv+vec2(x,y)*uPix,0.).rgb; if(any(isnan(a))) a=vec3(0); float w=(x==0?2.:1.)*(y==0?2.:1.); if(uFirst>.5) w/=1.+max(a.r,max(a.g,a.b))*.25; s+=a*w; W+=w; } o=vec4(s/W,1.); }`;
export const fsUp = `${H} in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec2 uPix; uniform float uK; void main(){ vec3 s=vec3(0); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++) s+=textureLod(uC,vUv+vec2(x,y)*uPix,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; o=vec4(s*uK,1.); }`;
export const fsOut = `${H} in vec2 vUv; out vec4 o; uniform sampler2D uC,uB; uniform float uExp,uBloom,uFrame,uFade; uniform vec2 uRes;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 agx(vec3 c){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104),B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=A*c; c=clamp(log2(max(c,1e-10)),-12.47393,4.026069); c=(c+12.47393)/16.5; vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(c,vec3(1.22)); c=l+1.28*(c-l)*1.; return B*c; }
void main(){ vec3 c=textureLod(uC,vUv,0.).rgb,b=textureLod(uB,vUv,0.).rgb; c=mix(c,b,uBloom); vec2 q=vUv-.5; c*=1.-.55*dot(q,q); c=sat(agx(c*uExp)); c+=(ign(gl_FragCoord.xy+uFrame*7.1)-.5)*.018*(1.-c*.6); o=vec4(c*uFade,1.); }`;
