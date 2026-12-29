/** Shared by the sky and by everything lit by the disc. One horizon radius is 1; the disc lies at y = 0. */
export const COMMON = `
const float DIN=1.9, DOUT=9.;
uniform sampler2D uNoise; uniform float uTime;
float ang(vec3 p){ return atan(-p.z,p.x)*.15915494; }
vec3 heat(float t){                                          // from deep ember to blue-white
  vec3 a=vec3(.55,.055,.012), b=vec3(1.,.27,.05), c=vec3(1.,.62,.26), d=vec3(1.,.93,.82), e=vec3(.72,.84,1.);
  return t<.25?mix(a*.35,a,t*4.):t<.5?mix(a,b,t*4.-1.):t<.75?mix(b,c,t*4.-2.):t<1.?mix(c,d,t*4.-3.):mix(d,e,min(1.,t-1.)); }
// gas in rings that turn faster the closer they are; two copies fade into each other so it never winds up
float gas(float r,float an,float lod){
  float w=.32/(r*sqrt(r)), s=0.;
  for(int k=0;k<2;k++){ float f=fract(uTime*.05+.5*float(k)), h=an-w*(f-.5)*20.*.35+float(k)*.37, m=1.-abs(2.*f-1.);
    float n=textureLod(uNoise,vec2(h*3.,r*.21+h*0.),lod).r*.55+textureLod(uNoise,vec2(h*9.,r*.83+.3),lod+.6).g*.3+textureLod(uNoise,vec2(h*31.,r*2.9),lod+1.2).b*.2;
    s+=n*m; }
  return s; }
// colour and thickness of the disc where a ray meets it
vec4 disc(vec3 p,vec3 dir,float lod,float near){
  float r=length(p.xz); if(r<DIN-.25||r>DOUT) return vec4(0.);
  float an=ang(p), g=gas(r,an,lod);
  if(near>0.) g+=near*((textureLod(uNoise,vec2(an*22.,r*6.1),max(0.,lod-1.)).r-.5)*.42+(textureLod(uNoise,vec2(an*64.,r*21.),max(0.,lod-1.)).g-.5)*.26);
  float edge=smoothstep(DIN-.22,DIN+.35,r+(g-.5)*.35)*smoothstep(DOUT,DOUT-4.5,r+(g-.5)*2.);
  float lane=smoothstep(.24,.8,g), body=mix(.22,1.45,lane*lane);
  vec3 v=normalize(vec3(-p.z,0.,p.x))*vec3(-1.,1.,-1.)*(.62/sqrt(r));   // the gas moves the way you fly
  float shift=sqrt(max(.05,1.-1.35/r))/(1.+dot(v,dir)*1.15);             // toward you: brighter and bluer
  float t=1.12*pow(DIN/r,.5)*shift*(.72+.42*lane);
  vec3 c=heat(t)*body*pow(shift,2.6)*(2.05*pow(DIN/r,.95)+.36);
  return vec4(c*edge,edge*clamp(.35+lane*.8,0.,.97)); }
`;
export const QUAD_V = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
/** Every pixel follows one ray of light backwards through the curved space round the hole. */
export const SKY_F = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec3 uCam; uniform mat3 uRay; uniform vec2 uTan; uniform float uSteps, uBlue; ${COMMON}
float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 stars(vec3 d){
  vec3 s=vec3(0.);
  for(int k=0;k<3;k++){ float n=k==0?38.:k==1?84.:170.; vec3 q=d*n,i=floor(q); float r=h1(i+float(k)*31.);
    if(r>(k==2?.965:.975)){ vec3 c=i+.5+(vec3(h1(i+3.),h1(i+5.),h1(i+9.))-.5)*.55, e=q-c; e-=d*dot(e,d); float m=h1(i+4.); s+=mix(vec3(1.,.76,.5),vec3(.62,.78,1.),h1(i+2.))*exp(-dot(e,e)*(k==2?26.:70.))*(k==0?3.2*m*m:k==1?1.4*m*m:.5*m); } }
  // a band of far stars and dust, tilted against the disc
  vec3 ax=normalize(vec3(.42,.78,-.46)); float b=dot(d,ax), u=atan(dot(d,normalize(cross(ax,vec3(0.,1.,0.)))),dot(d,normalize(cross(cross(ax,vec3(0.,1.,0.)),ax))))*.159155;
  float n=texture(uNoise,vec2(u*4.,b*1.3)).r*.6+texture(uNoise,vec2(u*11.,b*3.7)).g*.4, dust=smoothstep(.42,.72,texture(uNoise,vec2(u*6.+.3,b*2.6+.2)).b+.18-abs(b)*1.2);
  s+=(mix(vec3(.16,.20,.42),vec3(.62,.46,.36),n)*exp(-b*b*13.)*n*n*1.25*(1.-dust*.8))+vec3(.012,.013,.03)*(1.+n);
  s+=vec3(.10,.03,.13)*pow(max(0.,dot(d,normalize(vec3(-.5,.45,.74)))),6.)*n*1.6+vec3(.02,.07,.12)*pow(max(0.,dot(d,normalize(vec3(.7,.3,.5)))),5.)*n*1.6;
  return s; }
void main(){
  vec3 p=uCam, v=normalize(uRay*vec3((uv*2.-1.)*uTan,1.)), d0=v, col=vec3(0.); float left=1., h2=dot(cross(p,v),cross(p,v)), gone=0., path=0.;
  int N=int(uSteps);
  for(int i=0;i<N;i++){
    float r2=dot(p,p), r=sqrt(r2); if(r<1.){ gone=1.; break; } if(r>13.&&dot(p,v)>0.) break;
    float s=clamp(.13*r,.05,1.6); if(abs(p.y)<.5&&r<DOUT) s=min(s,.09+.5*abs(p.y)+.03*r);
    vec3 a=-1.5*h2*p/(r2*r2*r); vec3 v2=v+a*s, q=p+(v+v2)*.5*s;
    // light scattered in the haze just over the disc
    float rr=length(p.xz), hz=exp(-abs(p.y)*7.)*smoothstep(DIN-.3,DIN+.8,rr)*smoothstep(DOUT,3.,rr);
    if(hz>.01) col+=left*heat(.95*pow(DIN/rr,.6))*hz*s*.13;
    if(p.y*q.y<0.){ float k=p.y/(p.y-q.y); vec3 c=mix(p,q,k); float far=path+s*k; vec4 e=disc(c,normalize(v),clamp(log2(far*1.4+.35)+.4,0.,5.),smoothstep(3.2,.1,far)); col+=left*e.rgb; left*=1.-e.a; if(left<.02) break; }
    p=q; v=v2; path+=s; }
  if(gone<.5&&left>.02) col+=left*stars(normalize(v))*mix(vec3(1.),vec3(.8,1.05,1.5),uBlue)*(1.+uBlue*.8);
  o=vec4(min(col,vec3(40.)),1.); }`;

export const MESH_V = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aM;
uniform mat4 uVP; uniform mat3 uRot; uniform vec3 uAt; uniform vec3 uSize; out vec3 vP,vN,vL; flat out float vM;
void main(){ vec3 p=uRot*(aP*uSize)+uAt; vP=p; vL=aP; vN=normalize(uRot*(aN/uSize)); vM=aM; gl_Position=uVP*vec4(p,1.); }`;
export const MESH_F = `#version 300 es
precision highp float; in vec3 vP,vN,vL; flat in float vM; out vec4 o; uniform vec3 uCam; uniform vec4 uGlow; uniform float uKind,uFade,uSeed,uPower; ${COMMON}
// what a direction sees: the disc below, darkness at the hole, a little starlight above
vec3 around(vec3 p,vec3 d,float blur){
  vec3 c=vec3(.03,.04,.075)*(1.+d.y); 
  if(d.y<-.02){ float k=p.y/-d.y; vec3 q=p+d*k; float r=length(q.xz); if(k<9.){ vec3 e=disc(q,d,blur,0.).rgb; c+=min(e,vec3(3.))*exp(-k*.25); } }
  vec3 to=-p; float b=length(p-d*dot(p,d)), t=dot(to,d); if(t>0.) c*=smoothstep(.7,1.3,b);
  return c; }
void main(){
  vec3 n=normalize(vN), v=normalize(vP-uCam); float r=length(vP.xz); if(dot(n,v)>0.) n=-n;
  if(uKind<.5){                                             // the ship
    float m=vM; vec3 base=vec3(.50,.52,.56); float gloss=.45, metal=.5;
    float px=abs(fract(vL.z*9.)-.5), py=abs(fract(vL.x*7.+.25)-.5); float line=smoothstep(.0,.03,px)*smoothstep(0.,.03,py);
    if(m<.5){ base*=mix(.62,1.,line)*(.86+.24*step(.5,fract(sin(floor(vL.z*9.)*7.1+floor(vL.x*7.+.25)*13.7)*43.))); if(vL.z<-.62) base=vec3(.95,.36,.09); }
    else if(m<1.5){ base=vec3(.17,.18,.21)*mix(.7,1.,line); gloss=.6; }
    else if(m<2.5){ base=vec3(.012,.018,.03); gloss=1.; metal=.0; }
    else if(m<3.5){ o=vec4(mix(vec3(.25,.65,1.4),vec3(2.4,3.,3.6),uPower)*(2.2+uPower*2.6),1.); return; }
    else { base=vec3(1.,.38,.10); gloss=.35; }
    vec3 rf=reflect(v,n); float fr=pow(1.-max(0.,dot(-v,n)),5.); vec3 spec=around(vP,rf,m>1.5&&m<2.5?1.:3.2), dif=around(vP,normalize(n+vec3(0.,-.25,0.)),4.6);
    vec3 sun=normalize(vec3(.35,.85,.2)); float key=max(0.,dot(n,sun));
    vec3 c=base*(dif*1.1+vec3(.62,.72,1.)*key*.40+vec3(.03,.035,.07))+spec*mix(vec3(1.),base*1.6,metal)*(gloss*.55+fr*.9);
    c+=vec3(.75,.85,1.)*pow(max(0.,dot(rf,sun)),60.)*gloss*1.6; o=vec4(c+uGlow.rgb*uGlow.a,1.); return; }
  if(uKind<1.5){                                            // a rock
    vec3 w=abs(vL); w/=w.x+w.y+w.z; vec3 q=vL*.55+uSeed; float a=texture(uNoise,q.yz).r*w.x+texture(uNoise,q.xz).r*w.y+texture(uNoise,q.xy).r*w.z, b=texture(uNoise,q.yz*3.1).g*w.x+texture(uNoise,q.xz*3.1).g*w.y+texture(uNoise,q.xy*3.1).g*w.z;
    vec3 dx=dFdx(vP),dy=dFdy(vP); float hgt=a*.6+b*.4, sc=.016; vec3 g=cross(dy,n)*dFdx(hgt)+cross(n,dx)*dFdy(hgt); float det=dot(dx,cross(dy,n)); vec3 nn=normalize(abs(det)*n-sign(det)*g*sc);
    vec3 base=mix(vec3(.10,.085,.08),vec3(.34,.29,.26),smoothstep(.25,.75,hgt));
    vec3 c=base*(around(vP,normalize(nn+vec3(0.,-.4,0.)),4.4)*1.7+vec3(.55,.68,1.)*max(0.,dot(nn,normalize(vec3(.35,.85,.2))))*.75+vec3(.035,.045,.08)); 
    float crack=smoothstep(.045,.0,abs(a-.5))*smoothstep(.45,.7,b); c+=heat(.52)*crack*2.2*smoothstep(4.5,1.8,r);
    c+=vec3(.35,.5,.9)*pow(1.-max(0.,dot(-v,nn)),4.)*.3; o=vec4(c*uFade,uFade); return; }
  // things that shine by themselves: data, cores, repair kits, the gate
  float fr=pow(1.-abs(dot(v,n)),2.); vec3 c=uGlow.rgb*(.55+2.4*fr+.6*max(0.,n.y)); if(uKind>2.5) c*=.75+.5*sin(ang(vL.xzy)*6.2832*12.-uTime*5.);
  o=vec4(c*uGlow.a*uFade,uFade); }`;

/** Flat things that always face you: halos, sparks, exhaust, plasma, the skin of the gate. */
export const CARD_V = `#version 300 es
precision highp float; layout(location=0) in vec4 aAt; layout(location=1) in vec4 aDir; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aKind;
uniform mat4 uVP; uniform vec3 uCam, uUp; out vec2 q0; out vec4 vC; flat out vec2 vK; out vec3 vW;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q0=c; vC=aCol; vK=aKind; vec3 look=normalize(aAt.xyz-uCam), L=aDir.xyz; float len=length(L);
  vec3 x=len>1e-5?L/len:normalize(cross(look,uUp)), y=normalize(cross(x,look)); if(len<=1e-5) y=normalize(cross(x,look));
  vec3 p=aAt.xyz+y*c.y*aAt.w+x*c.x*(len>1e-5?len:aAt.w); vW=p; gl_Position=uVP*vec4(p,1.); }`;
export const CARD_F = `#version 300 es
precision highp float; in vec2 q0; in vec4 vC; flat in vec2 vK; in vec3 vW; uniform vec3 uCam; out vec4 o; ${COMMON}
void main(){ vec2 q=clamp(q0,-1.,1.); float k=vK.x, a=0.; vec3 c=vC.rgb;                 // edges can be sampled just outside the card
  if(k<.5){ float r=dot(q,q); if(r>1.) discard; a=exp(-r*5.)*(1.-r)+.9*exp(-r*42.); }                                  // halo
  else if(k<1.5){ a=(1.-q.y*q.y)*(1.-q.y*q.y)*smoothstep(-1.,-.2,q.x)*smoothstep(1.,.75,q.x); }                         // streak
  else if(k<2.5){                                                                                                 // plasma thrown up from the disc; x runs upward
    float u=q.x*.5+.5, w=.46+.3*(1.-u)+.10*sin(u*9.-uTime*7.+vK.y), n=texture(uNoise,vec2(q.y*.16+vK.y,u*.55-uTime*.62)).r, m=texture(uNoise,vec2(q.y*.35+vK.y*2.,u*1.2-uTime*1.15)).g;
    float e=abs(q.y+(n-.5)*.75*u)/w; a=smoothstep(1.,.15,e+(m-.5)*.8)*smoothstep(1.,.55,u+(n-.5)*.5)*smoothstep(0.,.04,u); a*=smoothstep(.12,.7,distance(vW,uCam)); c=heat(.98-.62*e-.4*u+.6*(m-.5))*(1.1+1.1*m); }
  else if(k>3.5){ float u=q.x*.5+.5, w=mix(1.,.18,u), e=q.y/w; a=exp(-e*e*3.2)*pow(1.-u,1.7)*smoothstep(0.,.05,u)*(.8+.2*sin(u*26.-uTime*60.)); }                   // engine flame, thinning toward the tail
  else { float r=length(q); if(r>1.) discard; float an=atan(q.y,q.x)*.159155, n=texture(uNoise,vec2(an*3.+uTime*.05,r*.5-uTime*.22)).r; a=smoothstep(1.,.55,r)*.12+smoothstep(.5,.75,n)*smoothstep(1.,.8,r)*.5*r+pow(r,10.)*.5; }   // the gate's skin
  o=vec4(c*a*vC.a,0.); }`;

export const BLUR_F = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uT; uniform vec2 uD; uniform float uCut; out vec4 o;
vec3 s(vec2 p){ vec3 c=min(texture(uT,p).rgb,vec3(30.)); float l=max(c.r,max(c.g,c.b)); return c*max(0.,l-uCut)/max(l,1e-4); }
void main(){ vec2 a=uD*1.385,b=uD*3.231; o=vec4(s(uv)*.227+(s(uv+a)+s(uv-a))*.316+(s(uv+b)+s(uv-b))*.0702,1.); }`;
export const SHOW_F = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uT,uB1,uB2,uB3; uniform vec4 uHurt; uniform float uSeed,uSplit; out vec4 o;
vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 c=uv-.5; float d=dot(c,c); vec2 k=c*d*(.012+uSplit*.09);
  vec3 a=vec3(texture(uT,uv+k).r,texture(uT,uv).g,texture(uT,uv-k).b); a+=texture(uB1,uv).rgb*.30+texture(uB2,uv).rgb*.26+texture(uB3,uv).rgb*.30;
  a*=1.-d*.75; a=mix(a,uHurt.rgb,uHurt.a*smoothstep(.02,.55,d)); a=film(a*.82); a=pow(a,vec3(1./2.05));
  float g=fract(sin(dot(gl_FragCoord.xy+uSeed,vec2(12.9898,78.233)))*43758.5453); o=vec4(a+(g-.5)*.018,1.); }`;
export const COPY_F = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uT; out vec4 o; void main(){ o=vec4(texture(uT,uv).rgb,1.); }`;
