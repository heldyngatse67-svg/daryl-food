/** Compact physically based WebGL2 renderer: GGX lighting, soft shadows, planar floor reflection, SSAO, bloom, ACES. */
import { Geo } from './geometry';
import { M4, V3, identity, mul, perspective, lookAt, ortho, trs, norm, add, scale as vscale, transformPoint } from './math';
import { texture } from './textures';

export interface Material {
  color?: string; rough?: number; metal?: number; emissive?: number; map?: string; tile?: number;
  alpha?: number; reflect?: number; cast?: boolean;
}
export interface Node { geo: Geo; mat: Material; model?: M4; visible?: boolean; roof?: boolean; glow?: V3; gpu?: { vao: WebGLVertexArrayObject; count: number; bufs: WebGLBuffer[] } }
export interface Light { pos: V3; color: V3; range: number }
export interface Scene {
  nodes: Node[]; lights: Light[];
  sunDir: V3; sunColor: V3; sky: V3; ground: V3;
  shadowCenter: V3; shadowSize: number;
  background: V3; exposure: number; envPower: number; fog: number;
}
export interface Camera { eye: V3; target: V3; fov: number }
export interface Quality { shadow: number; ssao: boolean; reflect: boolean; bloom: boolean; dpr: number; samples: number }
export const HIGH: Quality = { shadow: 2048, ssao: true, reflect: true, bloom: true, dpr: 1.5, samples: 4 };
export const LOW: Quality = { shadow: 1024, ssao: false, reflect: false, bloom: true, dpr: 1, samples: 0 };

const MAX_LIGHTS = 20;
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uVP,uM,uLight; out vec3 vW,vN; out vec2 vU; out vec4 vS;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vN=mat3(uM)*aN; vU=aU; vS=uLight*w; gl_Position=uVP*w; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN; in vec2 vU; in vec4 vS; out vec4 o;
uniform vec3 uEye,uColor,uSunDir,uSunColor,uSky,uGround,uGlow,uBg;
uniform float uRough,uMetal,uEmissive,uAlpha,uTile,uHasMap,uReflect,uClip,uEnv,uFog,uTexel;
uniform int uCount; uniform vec4 uLP[${MAX_LIGHTS}]; uniform vec3 uLC[${MAX_LIGHTS}];
uniform sampler2D uMap,uRefl; uniform sampler2DShadow uShadow; uniform vec2 uRes;
const float PI=3.14159265;
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 alb,vec3 F0,float r){
  vec3 H=normalize(V+L); float nl=max(dot(N,L),0.), nv=max(dot(N,V),1e-3), nh=max(dot(N,H),0.), vh=max(dot(V,H),0.);
  float a=r*r, a2=a*a, d=nh*nh*(a2-1.)+1., D=a2/(PI*d*d+1e-5), k=(r+1.)*(r+1.)/8.;
  float G=nl/(nl*(1.-k)+k)*(nv/(nv*(1.-k)+k));
  vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  return (alb*(1.-uMetal)*(1.-F)/PI + min(D*G*F/(4.*nl*nv+1e-4),vec3(12.)))*nl*PI;
}
vec3 env(vec3 d,float r){
  vec3 c=mix(uGround,uSky,smoothstep(-.5,.7,d.y));
  float s=mix(120.,3.,r);
  c+=vec3(2.6,2.2,1.8)*pow(max(dot(d,normalize(vec3(.6,.7,.5))),0.),s);
  c+=vec3(1.6,.7,.3)*pow(max(dot(d,normalize(vec3(-.8,.25,-.3))),0.),s);
  c+=vec3(.5,.55,.7)*pow(max(dot(d,normalize(vec3(-.1,.4,.9))),0.),s);
  return c*uEnv;
}
void main(){
  if(uClip>0. && vW.y<.02) discard;
  vec3 N=normalize(vN), V=normalize(uEye-vW); if(dot(N,V)<0.) N=-N;
  vec3 alb=uColor;
  if(uHasMap>.5){ vec3 an=abs(vN); vec2 uv = uTile>0. ? (an.y>an.x&&an.y>an.z ? vW.xz : an.x>an.z ? vW.zy : vW.xy)*uTile : vU;
    vec3 t=texture(uMap,uv).rgb; alb*=pow(t,vec3(2.2));
    // micro relief derived from texture luminance
    float h=dot(t,vec3(.33)); vec3 dx=dFdx(vW), dy=dFdy(vW); vec3 r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1);
    N=normalize(abs(det)*N - sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*.012);
  }
  vec3 F0=mix(vec3(.04),alb,uMetal);
  vec3 sc=vS.xyz/vS.w*.5+.5; float sh=1.;
  if(sc.x>0.&&sc.x<1.&&sc.y>0.&&sc.y<1.&&sc.z<1.){
    float bias=max(.0028*(1.-dot(N,uSunDir)),.0009); sh=0.;
    for(int i=-1;i<=2;i++) for(int j=-1;j<=2;j++) sh+=texture(uShadow,vec3(sc.xy+(vec2(i,j)-.5)*uTexel*1.3,sc.z-bias));
    sh/=16.;
  }
  vec3 col=brdf(N,V,uSunDir,alb,F0,uRough)*uSunColor*sh;
  for(int i=0;i<uCount;i++){
    vec3 d=uLP[i].xyz-vW; float l=length(d), x=l/uLP[i].w; if(x>=1.) continue;
    float f=(1.-x*x*x*x); f=f*f/(1.+l*l*.55);
    col+=brdf(N,V,d/l,alb,F0,max(uRough,.18))*uLC[i]*f;
  }
  float hemi=N.y*.5+.5;
  col+=alb*(1.-uMetal)*mix(uGround,uSky,hemi);
  float nv=max(dot(N,V),0.);
  vec3 Fr=F0+(max(vec3(1.-uRough),F0)-F0)*pow(1.-nv,5.);
  col+=env(reflect(-V,N),uRough)*Fr*(1.-uRough*.75);
  if(uReflect>0.){
    vec2 s=gl_FragCoord.xy/uRes + N.xz*.015;
    vec3 rf=textureLod(uRefl,s,uRough*6.).rgb*.5+textureLod(uRefl,s,uRough*6.+1.5).rgb*.5;
    col+=rf*uReflect*(.25+.75*pow(1.-nv,3.));
  }
  col+=uColor*uEmissive+uGlow;
  col=mix(uBg,col,exp(-uFog*max(length(uEye-vW)-12.,0.)));
  float a=uAlpha; if(a<1.) a=clamp(a+pow(1.-nv,4.)*.6,0.,1.);
  o=vec4(col,a);
}`;
const QUAD = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); v=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 v; out vec4 o; `;
const SSAO = HEAD + `uniform sampler2D uDepth; uniform mat4 uProj; uniform vec2 uPx; uniform float uRadius;
vec3 pos(vec2 uv){ float z=texture(uDepth,uv).r*2.-1.; float vz=-uProj[3][2]/(z+uProj[2][2]); return vec3((uv*2.-1.)*-vz/vec2(uProj[0][0],uProj[1][1]),vz); }
void main(){ vec3 p=pos(v); if(-p.z>40.){o=vec4(1);return;}
  vec3 a=pos(v+vec2(uPx.x,0))-p, b=p-pos(v-vec2(uPx.x,0)), c=pos(v+vec2(0,uPx.y))-p, d=p-pos(v-vec2(0,uPx.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
  float rnd=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283, occ=0.;
  for(int i=0;i<16;i++){ float f=(float(i)+.5)/16.; float an=float(i)*2.39996+rnd;
    vec2 off=vec2(cos(an),sin(an))*sqrt(f)*uRadius*vec2(uProj[0][0],uProj[1][1])*.5/-p.z;
    vec3 q=pos(v+off)-p; float l=length(q);
    occ+=max(dot(n,q/(l+1e-4))-.08,0.)*smoothstep(uRadius*1.6,uRadius*.3,l); }
  o=vec4(vec3(clamp(1.-occ/16.*2.1,0.,1.)),1); }`;
const DOWN = HEAD + `uniform sampler2D uT; uniform vec2 uPx; uniform float uThresh;
void main(){ vec3 c=vec3(0); for(int i=0;i<4;i++) c+=texture(uT,v+uPx*(vec2(i&1,i>>1)*2.-1.)).rgb; c*=.25;
  if(uThresh>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-uThresh,0.)/(l+1e-4); c=min(c,vec3(6.)); } o=vec4(c,1); }`;
const COMP = HEAD + `uniform sampler2D uScene,uAO,uB1,uB2,uB3; uniform vec2 uPx; uniform float uExposure,uAOn,uBloom,uAlphaOut,uSeed;
vec3 aces(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec4 s=texture(uScene,v); vec3 c=s.rgb;
  if(uAOn>.5){ float ao=0.; for(int i=-2;i<2;i++) for(int j=-2;j<2;j++) ao+=texture(uAO,v+(vec2(i,j)+.5)*uPx).r; c*=mix(1.,ao/16.,.85); }
  c+=(texture(uB1,v).rgb*.5+texture(uB2,v).rgb*.6+texture(uB3,v).rgb*.7)*uBloom;
  c=aces(c*uExposure); c=pow(c,vec3(1./2.2));
  vec2 q=v-.5; c*=1.-dot(q,q)*.38*(1.-uAlphaOut);
  c+=(fract(sin(dot(v+uSeed,vec2(41.3,289.1)))*45758.5453)-.5)/255.;
  o=vec4(c,uAlphaOut>.5?s.a:1.); }`;

interface Target { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number; depth?: WebGLTexture }

export class Renderer {
  gl: WebGL2RenderingContext;
  quality: Quality;
  private main: WebGLProgram; private depth: WebGLProgram; private ssao: WebGLProgram; private down: WebGLProgram; private comp: WebGLProgram;
  private locs = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private texs = new Map<string, WebGLTexture>();
  private shadow!: Target; private hdr!: Target; private msaa: WebGLFramebuffer | null = null; private rbs: WebGLRenderbuffer[] = [];
  private refl!: Target; private reflDepth!: WebGLRenderbuffer; private ao!: Target; private bloom: Target[] = [];
  private w = 0; private h = 0; private shadowScene: Scene | null = null; private empty: WebGLVertexArrayObject;
  private lightVP = identity(); viewProj = identity(); private proj = identity();
  transparentBackground = false;

  constructor(public canvas: HTMLCanvasElement, quality: Quality, preserve = false) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 indisponible');
    this.gl = gl; this.quality = quality;
    this.main = this.program(VS, FS);
    this.depth = this.program(VS, `#version 300 es\nprecision mediump float; void main(){}`);
    this.ssao = this.program(QUAD, SSAO); this.down = this.program(QUAD, DOWN); this.comp = this.program(QUAD, COMP);
    this.empty = gl.createVertexArray()!;
    this.makeShadow();
  }
  setQuality(q: Quality) { this.quality = q; this.w = 0; this.makeShadow(); }

  private program(vs: string, fs: string) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    return p;
  }
  private u(p: WebGLProgram, name: string) {
    let m = this.locs.get(p); if (!m) this.locs.set(p, m = new Map());
    let l = m.get(name); if (l === undefined) m.set(name, l = this.gl.getUniformLocation(p, name));
    return l;
  }
  private target(w: number, h: number, internal: number, mip = false, depth = false): Target {
    const gl = this.gl, tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, internal, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const t: Target = { fb, tex, w, h };
    if (depth) {
      t.depth = this.depthTex(w, h, false);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0);
    }
    return t;
  }
  private depthTex(w: number, h: number, compare: boolean) {
    const gl = this.gl, d = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    const f = compare ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    return d;
  }
  private drop(t?: Target) { if (!t) return; this.gl.deleteFramebuffer(t.fb); this.gl.deleteTexture(t.tex); if (t.depth) this.gl.deleteTexture(t.depth); }
  private makeShadow() {
    const gl = this.gl, n = this.quality.shadow;
    if (this.shadow) { gl.deleteFramebuffer(this.shadow.fb); gl.deleteTexture(this.shadow.tex); }
    const tex = this.depthTex(n, n, true), fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    this.shadow = { fb, tex, w: n, h: n }; this.shadowScene = null;
  }
  private resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    const gl = this.gl; this.w = w; this.h = h;
    [this.hdr, this.refl, this.ao, ...this.bloom].forEach(t => this.drop(t));
    this.rbs.forEach(r => gl.deleteRenderbuffer(r)); this.rbs = []; if (this.msaa) gl.deleteFramebuffer(this.msaa); this.msaa = null;
    this.hdr = this.target(w, h, gl.RGBA16F, false, true);
    const samples = Math.min(this.quality.samples, gl.getParameter(gl.MAX_SAMPLES));
    if (samples > 1) {
      this.msaa = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa);
      for (const [fmt, att] of [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
        const rb = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, rb); this.rbs.push(rb);
      }
    }
    this.refl = this.target(Math.max(1, w >> 1), Math.max(1, h >> 1), gl.RGBA16F, true);
    this.reflDepth = gl.createRenderbuffer()!; this.rbs.push(this.reflDepth);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.reflDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.refl.w, this.refl.h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.reflDepth);
    this.ao = this.target(Math.max(1, w >> 1), Math.max(1, h >> 1), gl.RGBA8);
    this.bloom = [1, 2, 3].map(k => this.target(Math.max(1, w >> (k + 1)), Math.max(1, h >> (k + 1)), gl.RGBA16F));
  }
  private upload(n: Node) {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const bufs: WebGLBuffer[] = [];
    [[n.geo.p, 3], [n.geo.n, 3], [n.geo.uv, 2]].forEach(([data, size], i) => {
      const b = gl.createBuffer()!; bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data as number[]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size as number, gl.FLOAT, false, 0, 0);
    });
    const ib = gl.createBuffer()!; bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(n.geo.i), gl.STATIC_DRAW);
    n.gpu = { vao, count: n.geo.i.length, bufs };
  }
  release(nodes: Node[]) {
    for (const n of nodes) if (n.gpu) { this.gl.deleteVertexArray(n.gpu.vao); n.gpu.bufs.forEach(b => this.gl.deleteBuffer(b)); n.gpu = undefined; }
    this.shadowScene = null;
  }
  private tex(name: string) {
    let t = this.texs.get(name);
    if (!t) {
      const gl = this.gl; t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture(name)); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.texs.set(name, t);
    }
    return t;
  }
  private draw(p: WebGLProgram, n: Node, material: boolean) {
    const gl = this.gl;
    if (!n.gpu) this.upload(n);
    gl.uniformMatrix4fv(this.u(p, 'uM'), false, n.model ?? identity());
    if (material) {
      const m = n.mat, hex = parseInt((m.color ?? '#ffffff').slice(1), 16);
      gl.uniform3f(this.u(p, 'uColor'), ((hex >> 16) / 255) ** 2.2, (((hex >> 8) & 255) / 255) ** 2.2, ((hex & 255) / 255) ** 2.2);
      gl.uniform1f(this.u(p, 'uRough'), m.rough ?? 0.6); gl.uniform1f(this.u(p, 'uMetal'), m.metal ?? 0);
      gl.uniform1f(this.u(p, 'uEmissive'), m.emissive ?? 0); gl.uniform1f(this.u(p, 'uAlpha'), m.alpha ?? 1);
      gl.uniform1f(this.u(p, 'uTile'), m.tile ?? 0); gl.uniform1f(this.u(p, 'uHasMap'), m.map ? 1 : 0);
      gl.uniform3fv(this.u(p, 'uGlow'), n.glow ?? [0, 0, 0]);
      gl.uniform1f(this.u(p, 'uReflect'), this.quality.reflect ? m.reflect ?? 0 : 0);
      if (m.map) { const t = this.tex(m.map); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); }
    }
    gl.bindVertexArray(n.gpu!.vao);
    gl.drawElements(gl.TRIANGLES, n.gpu!.count, gl.UNSIGNED_INT, 0);
  }
  private renderShadow(s: Scene) {
    const gl = this.gl, k = s.shadowSize;
    const view = lookAt(add(s.shadowCenter, vscale(norm(s.sunDir), k * 2)), s.shadowCenter, [0, 0, -1]);
    this.lightVP = mul(ortho(k, k, 0.1, k * 4), view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fb); gl.viewport(0, 0, this.shadow.w, this.shadow.h);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.depth);
    gl.uniformMatrix4fv(this.u(this.depth, 'uVP'), false, this.lightVP);
    for (const n of s.nodes) if (n.visible !== false && n.mat.cast !== false && (n.mat.alpha ?? 1) === 1) this.draw(this.depth, n, false);
  }
  private pass(s: Scene, vp: M4, eye: V3, w: number, h: number, mirror: boolean) {
    const gl = this.gl, p = this.main;
    gl.viewport(0, 0, w, h);
    const bg = s.background;
    gl.clearColor(bg[0], bg[1], bg[2], this.transparentBackground ? 0 : 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p);
    gl.uniformMatrix4fv(this.u(p, 'uVP'), false, vp); gl.uniformMatrix4fv(this.u(p, 'uLight'), false, this.lightVP);
    gl.uniform3fv(this.u(p, 'uEye'), eye);
    gl.uniform3fv(this.u(p, 'uSunDir'), norm(s.sunDir)); gl.uniform3fv(this.u(p, 'uSunColor'), s.sunColor);
    gl.uniform3fv(this.u(p, 'uSky'), s.sky); gl.uniform3fv(this.u(p, 'uGround'), s.ground); gl.uniform3fv(this.u(p, 'uBg'), bg);
    gl.uniform1f(this.u(p, 'uEnv'), s.envPower); gl.uniform1f(this.u(p, 'uFog'), s.fog);
    gl.uniform1f(this.u(p, 'uClip'), mirror ? 1 : 0); gl.uniform1f(this.u(p, 'uTexel'), 1 / this.shadow.w);
    gl.uniform2f(this.u(p, 'uRes'), w, h);
    const count = Math.min(s.lights.length, MAX_LIGHTS);
    gl.uniform1i(this.u(p, 'uCount'), count);
    if (count) {
      gl.uniform4fv(this.u(p, 'uLP[0]'), s.lights.slice(0, count).flatMap(l => [...l.pos, l.range]));
      gl.uniform3fv(this.u(p, 'uLC[0]'), s.lights.slice(0, count).flatMap(l => l.color));
    }
    gl.uniform1i(this.u(p, 'uMap'), 0); gl.uniform1i(this.u(p, 'uShadow'), 1); gl.uniform1i(this.u(p, 'uRefl'), 2);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadow.tex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mirror ? null : this.refl.tex);
    const clear: Node[] = [];
    for (const n of s.nodes) {
      if (n.visible === false || (mirror && n.mat.reflect)) continue;
      if ((n.mat.alpha ?? 1) < 1) clear.push(n); else this.draw(p, n, true);
    }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const n of clear) this.draw(p, n, true);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private quad(p: WebGLProgram, t: Target | null, textures: [string, WebGLTexture][]) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : this.w, t ? t.h : this.h);
    textures.forEach(([name, tex], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.u(p, name), i); });
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** jitter is in pixels and is used by the offline product-photo pipeline. */
  render(s: Scene, cam: Camera, jitter: [number, number] = [0, 0]) {
    const gl = this.gl, dpr = Math.min(window.devicePixelRatio || 1, this.quality.dpr);
    const w = Math.max(2, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.resize(w, h);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    if (this.shadowScene !== s) { this.renderShadow(s); this.shadowScene = s; }
    this.proj = perspective(cam.fov, w / h, 0.08, 120);
    this.proj[8] += (2 * jitter[0]) / w; this.proj[9] += (2 * jitter[1]) / h;
    this.viewProj = mul(this.proj, lookAt(cam.eye, cam.target));
    if (this.quality.reflect && s.nodes.some(n => n.mat.reflect)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.refl.fb);
      this.pass(s, mul(this.viewProj, trs([0, 0, 0], [0, 0, 0], [1, -1, 1])), [cam.eye[0], -cam.eye[1], cam.eye[2]], this.refl.w, this.refl.h, true);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.refl.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa ?? this.hdr.fb);
    this.pass(s, this.viewProj, cam.eye, w, h, false);
    if (this.msaa) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdr.fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    gl.disable(gl.DEPTH_TEST);
    const q = this.quality;
    if (q.ssao) {
      gl.useProgram(this.ssao);
      gl.uniformMatrix4fv(this.u(this.ssao, 'uProj'), false, this.proj);
      gl.uniform2f(this.u(this.ssao, 'uPx'), 1 / w, 1 / h);
      gl.uniform1f(this.u(this.ssao, 'uRadius'), s.shadowSize > 5 ? 0.55 : 0.22);
      this.quad(this.ssao, this.ao, [['uDepth', this.hdr.depth!]]);
    }
    if (q.bloom) {
      gl.useProgram(this.down);
      let src = this.hdr;
      this.bloom.forEach((t, i) => {
        gl.uniform2f(this.u(this.down, 'uPx'), 1 / src.w, 1 / src.h);
        gl.uniform1f(this.u(this.down, 'uThresh'), i === 0 ? 1.1 : 0);
        this.quad(this.down, t, [['uT', src.tex]]); src = t;
      });
    }
    const c = this.comp; gl.useProgram(c);
    gl.uniform2f(this.u(c, 'uPx'), 1 / this.ao.w, 1 / this.ao.h);
    gl.uniform1f(this.u(c, 'uExposure'), s.exposure); gl.uniform1f(this.u(c, 'uAOn'), q.ssao ? 1 : 0);
    gl.uniform1f(this.u(c, 'uBloom'), q.bloom && !this.transparentBackground ? 0.32 : 0);
    gl.uniform1f(this.u(c, 'uAlphaOut'), this.transparentBackground ? 1 : 0); gl.uniform1f(this.u(c, 'uSeed'), jitter[0]);
    this.quad(c, null, [['uScene', this.hdr.tex], ['uAO', this.ao.tex], ['uB1', this.bloom[0].tex], ['uB2', this.bloom[1].tex], ['uB3', this.bloom[2].tex]]);
    gl.bindVertexArray(null);
  }
  /** World point to CSS pixels, or null when behind the camera. */
  project(p: V3): [number, number] | null {
    const c = transformPoint(this.viewProj, p);
    if (c[3] <= 0.1) return null;
    return [(c[0] / c[3] * 0.5 + 0.5) * this.canvas.clientWidth, (0.5 - c[1] / c[3] * 0.5) * this.canvas.clientHeight];
  }
}
