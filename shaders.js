/* Шейдеры сцены: игрушки, голова и плашка, облака, выход на экран. */
(function () {
  'use strict';

  const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

  // Плоские вставки: голова, плашка с именем и подпись
  const CARD_VS = HEAD + `
uniform mat4 uVP;
uniform vec3 uPos, uTilt; // наклон: влево-вправо, вверх-вниз, по кругу
uniform vec2 uHalf;
out vec2 q;
void main(){
  q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.;
  vec3 p = vec3(q*uHalf, 0.), c = cos(uTilt), s = sin(uTilt);
  p.xy = vec2(p.x*c.z - p.y*s.z, p.x*s.z + p.y*c.z);
  p = vec3(p.x, p.y*c.y, p.y*s.y);
  p = vec3(p.x*c.x + p.z*s.x, p.y, p.z*c.x - p.x*s.x);
  gl_Position = uVP*vec4(uPos + p, 1.);
}`;
  const CARD_FS = HEAD + `
in vec2 q;
out vec4 o;
uniform sampler2D uTex;
uniform int uHead;    // 1 голова, 0 плашка или подпись как есть
uniform float uWink;
uniform vec4 uGlass; uniform float uRound; uniform sampler2D uBack; // стеклянная плашка: половины картинки и самой плашки, скругление, что за ней
uniform vec4 uEat; // рот открыт, жуёт, высунул язык, поднял бровь
// голова: шесть кадров, 3 в ряд — обычный, подмигивание, рот открыт, жуёт, высунул язык, поднял бровь
vec4 photo(vec2 g, float n){ g = clamp(g, .002, .998); return texture(uTex, vec2((g.x + mod(n, 3.))/3., (g.y + 1. - floor(n/3.))/2.)); }
void main(){
  vec2 g = q*.5+.5;
  vec4 t = uHead==1 ? mix(mix(mix(mix(mix(photo(g,0.), photo(g,1.), uWink), photo(g,5.), uEat.w), photo(g,3.), uEat.y), photo(g,2.), uEat.x), photo(g,4.), uEat.z) : texture(uTex, g);
  if(uGlass.x > 0.){ // стекло: под плашкой размытый фон
    vec2 d = abs(q*uGlass.xy) - uGlass.zw + uRound; float e = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uRound;
    float a = 1. - smoothstep(-.5, .5, e/fwidth(e));
    if(a > 0.){
      vec2 size = vec2(textureSize(uBack, 0)); vec3 c = vec3(0.); float all = 0.;
      for(int i = 0; i < 56; i++){
        float r = sqrt((float(i)+.5)/56.), w = exp(-2.2*r*r), n = float(i)*2.39996;
        c += textureLod(uBack, (gl_FragCoord.xy + vec2(cos(n), sin(n))*r*size.y*.042)/size, 0.).rgb*w; all += w;
      }
      c /= all; c = clamp(mix(vec3(dot(c, vec3(.213,.715,.072))), c, 1.3), 0., 1.);
      t += (1. - t.a)*vec4(c, 1.)*a;
    }
  }
  if(t.a < .004) discard;
  o = t;
}`;

  // Облака: луч идёт сквозь объём, плотность из трёхмерного шума, солнце слева сверху. Считаются в уменьшенном размере.
  const CLOUD_FS = HEAD + `
precision highp sampler3D;
in vec2 uv; out vec4 o;
uniform sampler3D uNoise;
uniform vec2 uAspect, uShift;
uniform float uTime, uDive;
float dens(vec3 p, float lod){
  vec3 w = p + vec3(uTime*.10, 0., uTime*.03);
  vec4 a = textureLod(uNoise, w*.036, lod);
  float side = smoothstep(1.5, 9., abs(p.x));                // по центру чище, там голова
  float cover = .60 - .20*side - .24*smoothstep(-1.2, -5.2, p.y) + .20*smoothstep(1.2, 5.5, p.y);
  float d = a.r*.62 + a.g*.38 - cover;
  if(d < -.10) return 0.;
  vec4 b = textureLod(uNoise, w*.125 + .31, lod);
  d -= (1.-b.g)*.17 + (1.-b.b)*.08;
  return smoothstep(.0, .30, d);
}
void main(){
  vec2 q = (uv*2.-1.)*uAspect;
  vec3 ro = vec3(uShift*.9, -uDive), rd = normalize(vec3(q*.62 + vec2(0.,.02), -1.));
  const vec3 sun = normalize(vec3(-.55,.72,.42));
  float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  float T = 1.; vec3 c = vec3(0.);
  float t = 5.;
  for(int i=0;i<44;i++){
    float dt = .28 + t*.030;
    vec3 p = ro + rd*(t + dt*j);
    float d = dens(p, 0.);
    if(d > .01){
      float s = dens(p+sun*.45, 0.)*.55 + dens(p+sun*1.1, 1.)*.8 + dens(p+sun*2.4, 1.)*1.2;
      float lit = exp(-s*1.25)*.80 + exp(-s*.25)*.20;
      float up = clamp(.5 + p.y*.10, 0., 1.);
      vec3 col = vec3(1.0,.965,.91)*lit*.80 + mix(vec3(.32,.44,.68), vec3(.38,.56,.82), up)*.60;
      col = mix(col, vec3(.55,.75,.95), 1.-exp(-t*.012)); // дымка вдаль
      float a = 1.-exp(-d*dt*1.9);
      c += T*a*col; T *= 1.-a;
      if(T < .02) break;
    }
    t += dt;
  }
  o = vec4(c, 1.-T);
}`;
  const SKY_FS = HEAD + `
in vec2 uv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uPx;
void main(){
  float y = uv.y + .06*(1.-length(uv-vec2(.5,.45))); // у горизонта светлее
  vec3 sky = mix(vec3(.74,.90,.99), vec3(.47,.76,.97), smoothstep(.10,.62,y));
  sky = mix(sky, vec3(.24,.55,.90), smoothstep(.55,1.15,y));
  sky += vec3(.22,.18,.10)*exp(-3.2*length((uv-vec2(.12,1.02))*vec2(1.3,1.)));
  sky = pow(sky, vec3(2.2));
  vec4 k = texture(uTex, uv)*.20;
  k += (texture(uTex, uv+uPx*vec2(1.,.5))+texture(uTex, uv+uPx*vec2(-.5,1.))+texture(uTex, uv+uPx*vec2(-1.,-.5))+texture(uTex, uv+uPx*vec2(.5,-1.)))*.12;
  k += (texture(uTex, uv+uPx*vec2(2.,-.6))+texture(uTex, uv+uPx*vec2(.6,2.))+texture(uTex, uv+uPx*vec2(-2.,.6))+texture(uTex, uv+uPx*vec2(-.6,-2.)))*.08;
  vec3 c = pow(sky*(1.-k.a) + k.rgb, vec3(1./2.2));
  o = vec4(c, 1.);
}`;
  // Готовый кадр выходит на экран
  const SHOW_FS = HEAD + `
in vec2 uv; out vec4 o;
uniform sampler2D uTex;
uniform vec4 uMouth; uniform vec3 uDark;    // пролёт в рот: середина и полуоси в пикселях; наклон, тень из глубины рта, общая темнота
float h(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
void main(){
  vec3 c = textureLod(uTex, uv, 0.).rgb;
  if (uDark.z > 0. || uDark.y > 0.) { // вплотную к языку: мягкая тень идёт из горла и накрывает весь экран
    vec2 q = gl_FragCoord.xy-uMouth.xy; float k = cos(uDark.x), s = sin(uDark.x);
    float d = length(vec2(k*q.x+s*q.y, k*q.y-s*q.x)/uMouth.zw - vec2(-.05,.55));
    c = mix(c, vec3(10., 6., 8.)/255., 1. - (1.-uDark.z)*(1. - uDark.y*(1. - smoothstep(.1, 1.7, d))));
  }
  o = vec4(c + (h(gl_FragCoord.xy)-.5)*.010, 1.);
}`;

  const OBJ_VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
uniform mat4 uVP, uM;
uniform mat3 uR;
out vec3 vP, vN, vO, vON;
void main(){
  vec4 w = uM*vec4(aPos,1.);
  vP = w.xyz; vN = uR*aNor; vO = aPos; vON = aNor;
  gl_Position = uVP*w;
}`;
  const OBJ_FS = HEAD + `
in vec3 vP, vN, vO, vON;
uniform vec3 uCam;
// в глянце отражаются небо, облака внизу и солнце
vec3 env(vec3 rd){
  vec3 c = mix(vec3(.86,.93,1.), vec3(.10,.36,.82), smoothstep(.0,.75,rd.y));
  c = mix(c, vec3(.74,.80,.92), smoothstep(.02,-.25,rd.y));
  return c + vec3(1.6,1.45,1.2)*smoothstep(.90,.99,dot(rd, normalize(vec3(-.42,.70,.50))));
}
uniform float uFront;
uniform vec4 uMouth;  // середина рта и его наклон
uniform vec3 uBite;   // полуширина и полувысота рта, насколько игрушка уже внутри 0..1
// Маска рта: всё, что уже внутри, видно только в его отверстии, губы и зубы остаются поверх
float inMouth(vec3 p){
  vec2 q = uCam.xy + (p.xy-uCam.xy)*(uCam.z-uMouth.z)/max(uCam.z-p.z, .1) - uMouth.xy;
  float c = cos(uMouth.w), s = sin(uMouth.w);
  return 1. - smoothstep(.86, 1.02, length(vec2(c*q.x+s*q.y, c*q.y-s*q.x)/uBite.xy));
}
out vec4 o;
// Блеск у всех фигур один и тот же.
uniform int uPat;       // 0 гладкий, 1 клетка вдоль тела, 2 клетка по кольцу, 3 ромашка, 4 пачка денег, 5 самолётик, 6 бомбочка
uniform int uFace;      // 0 нет, 1 мишка, 2 звезда
uniform vec3 uA, uB;    // цвет сверху и снизу
uniform float uHot, uBlink;
uniform vec2 uLook;

float ed(vec2 p, vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
float aa(float d){ return smoothstep(.012,-.012,d); }

void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vP), R = reflect(-V, n);
  float nv = clamp(dot(n,V),0.,1.);
  float g = clamp(vO.y*.45+.5 + n.y*.12, 0., 1.);
  vec3 base = mix(uB, uA, smoothstep(0.,1.,g));
  if(uPat==3) base = mix(uB, uA, smoothstep(.365,.385,length(vO.xy)))*(.80+.20*smoothstep(0.,.05,abs(length(vO.xy)-.375)));
  else if(uPat==4){
    // купюры стопкой: полоски по торцу, рамка, жёлтая лента и кружок со знаком доллара
    vec2 q = vO.xy; float top = smoothstep(.55,.8,abs(vON.z)), e = .012;
    base = mix(uB, uA, .35 + .30*top);
    base *= mix(.62 + .38*smoothstep(-.35,.35,sin((vO.z+.10*q.x*q.x)*42.)), 1., top);
    vec2 f = abs(q) - vec2(.84,.41);
    base = mix(base, uA*1.15, top*smoothstep(.030,.018,abs(max(f.x,f.y))));
    base = mix(base, vec3(1.,.74,.16), smoothstep(.215,.200,abs(q.x)));
    float l = length(q);
    base = mix(base, uB*.55, top*smoothstep(.335+e,.335-e,l));
    base = mix(base, uA*1.15, top*smoothstep(.295+e,.295-e,l));
    vec2 a = q - vec2(0.,.074), b = q + vec2(0.,.074);
    float u = max(abs(length(a)-.074)-.022, min(a.x, -a.y)), w = max(abs(length(b)-.074)-.022, min(-b.x, b.y));
    float d = min(min(u, w), max(abs(q.x)-.018, abs(q.y)-.205));
    base = mix(base, uB*.40, top*smoothstep(e,-e*.3,d));
  }
  else if(uPat==6){
    // чёрный шар, серое горлышко, фитиль и горячая искра
    vec2 q = vO.xy + vec2(.06,.24); float v = q.y*.94 + q.x*.34, k = length(vO - vec3(.76,.90,0.));
    base = mix(uB, uA, smoothstep(-.9,.9,q.y));
    base = mix(base, vec3(.13,.13,.15), smoothstep(.735,.75,v));
    base = mix(base, vec3(.72,.46,.20)*(.75+.25*smoothstep(-.3,.3,sin((vO.x+vO.y)*52.))), smoothstep(1.005,1.02,v));
    base = mix(base, mix(vec3(1.2,.72,.04), vec3(1.1,.13,.0), smoothstep(.12,.30,k)), step(k,.36)*step(.60,vO.x));
  }
  else if(uPat==5) base = mix(uA, uB, max(max(smoothstep(.33,.35,abs(vO.z)), smoothstep(.86,.88,vO.x)), smoothstep(.36,.38,vO.y)*step(vO.x,-.5)));
  else if(uPat>0){
    // шахматная клетка обтекает форму; швы чуть утоплены, как на надувной игрушке
    vec2 q = uPat==1 ? vec2(vO.x*2.7, atan(vO.y, vO.z)*1.90986)
                     : vec2(atan(vO.y, vO.x)*2.54648, atan(vO.z, length(vO.xy)-.64)*1.27324);
    vec2 w = max(fwidth(vec2(vO.x, vO.y))*4., vec2(.02)), k = sin(q*3.14159);
    vec2 e = clamp(k/(w*1.6), -1., 1.);
    base = mix(uB, uA, .5+.5*e.x*e.y);
    base *= .86 + .14*smoothstep(0., .14, min(abs(k.x),abs(k.y)));
  }
  // тело: свет чуть проходит насквозь, края светлее, толща насыщеннее
  float thin = pow(1.-nv, 1.8), F = pow(1.-nv, 4.);
  float key = max(dot(n, normalize(vec3(-.45,.75,.55))),0.);
  float exit = smoothstep(.1, 1., dot(n, normalize(vec3(.45,-.70,.45))));
  vec3 deep = base*mix(base, vec3(1.), .55), c;
  c = base*(mix(vec3(.86,.84,.88), vec3(.74,.84,1.), n.y*.5+.5)*.86 + vec3(1.15,1.02,.84)*key*.80 + .28*thin) + deep*exit*.25;
  // глянец: у всех один и тот же софтбокс, малый блик снизу, отражение неба и светлая кромка
  float hl = max(dot(R, normalize(vec3(-.42,.55,.75))),0.), h2 = max(dot(R, normalize(vec3(.55,-.50,.70))),0.);
  c += vec3(1.,.98,1.)*(smoothstep(.955,.985,hl)*.62 + pow(hl,16.)*.13 + smoothstep(.985,.997,h2)*.16);
  float er = .05 + .40*F;
  c += env(R)*er + mix(base, vec3(1.), .5)*thin*.07;
  c *= 1. + uHot*.3;

  if(uFace>0 && vON.z>0.){
    vec2 p = vO.xy;
    vec3 ink = vec3(.018,.008,.03);
    if(uFace==1){
      ink = mix(ink, base*base*.12, .5);
      vec2 sh = uLook*vec2(.045,.03);
      vec2 e = vec2(abs(p.x-sh.x), p.y-sh.y) - vec2(.235,.80);
      float m = aa(ed(e, vec2(.062,.068*max(uBlink,.14))));
      c = mix(c, ink, m);
      vec2 k = p - sh - vec2(sign(p.x-sh.x)*.235,.80) - vec2(-.018,.022);
      c = mix(c, vec3(1.3), aa(length(k)-.016)*m*step(.5,uBlink));
      vec2 s = p - sh*.6 - vec2(0.,.60);
      c = mix(c, ink, .8*aa(max(abs(length(s)-.10)-.014, s.y+.035)));
    } else {
      // своя мордочка: довольные глаза-дужки, румянец, улыбка
      vec2 sh = uLook*vec2(.06,.05), q = vec2(abs(p.x-sh.x), p.y-sh.y);
      c = mix(c, vec3(1.35,.34,.16), .8*smoothstep(.13,.02,length((q-vec2(.33,-.05))*vec2(.8,1.2))));
      vec2 e = q - vec2(.20,.08);
      float open = step(.5,uBlink);
      float arc = max(abs(length(e)-.085)-.030, open>.5 ? -e.y-.005 : e.y+.005);
      c = mix(c, ink, aa(arc));
      vec2 s = vec2(p.x-sh.x, p.y-sh.y) - vec2(0.,-.04);
      c = mix(c, ink, aa(max(abs(length(s)-.085)-.028, s.y+.02)));
    }
  }
  c = pow(1.-exp(-max(c,0.)*1.35), vec3(1./2.2));
  o = vec4(max(c,0.)*(1.-.75*uBite.z*uBite.z), 1.)*mix(1., inMouth(vP), smoothstep(0.,.25,uBite.z))*(1.-smoothstep(.75,1.,uBite.z))*uFront;
}`;
  const FULL_VS = HEAD + `
out vec2 uv;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv = p; gl_Position = vec4(p*2.-1.,0.,1.); }`;

  window.Shaders = { OBJ_VS, OBJ_FS, CARD_VS, CARD_FS, CLOUD_FS, SKY_FS, SHOW_FS, FULL_VS };
})();
