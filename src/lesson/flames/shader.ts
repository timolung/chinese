// What is inside the bar: sage, fire that pushes from left to right, or a beam.
// Drawn on one WebGL canvas that is shared and copied from.

export type Rgb = [number, number, number];
export type Look = {
  time: number;
  filled: number; // px
  height: number; // px
  burning: number; // 0 to 1
  front: number; // px: the fire has reached back to here
  beam: number; // 0 to 1
  flash: number;
  sage: Rgb;
  colors: Rgb[]; // six: edge to core, and one the beam shifts to
};

export const TONGUES = { apart: 84, speed: 0.75 }; // px, and how many a second
export const PAD = 4; // px around the bar

const FRAGMENT = `precision highp float;
uniform float D,T,X,H,burning,front,beam,flash;uniform vec3 sage,c[6];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// A flame lying on its side, its tip to the right: 1 inside, fading out to its tail.
float tongue(float x,float v,float id,float size,float middle){
  float back=x*size,wide=.44*smoothstep(0.,.55,back)*(1.-.35*smoothstep(.55,1.,back));
  float sway=.16*sin(back*7.+T*3.+id*2.4)*back;
  return smoothstep(.1,-.1,abs(v-middle-sway)-wide)*smoothstep(1.,.35,back);}
void main(){
  vec2 p=gl_FragCoord.xy/D-${PAD}.;float r=H*.5,v=p.y/H;
  float d=length(p-vec2(clamp(p.x,r,max(X-r,r)),r))-r,inside=smoothstep(.6,-.6,d);
  float lit=burning*smoothstep(front-9.,front+9.,p.x);
  // Fire: as smooth as the beam, with a few tongues that push to the right.
  float glow=.5+.5*sin(p.x*.03-T*2.4+v*1.1);
  vec3 fire=mix(c[1],c[2],.15+.45*glow);
  float at=T*${TONGUES.speed}-p.x/${TONGUES.apart.toFixed(1)},id=floor(at),x=fract(at);
  float middle=.5+.2*(hash(vec2(id,1.))-.5);
  fire=mix(fire,c[3],.9*tongue(x,v,id,1.05,middle));
  fire=mix(fire,c[4],.85*tongue(x-.07,v,id,1.9,middle)*step(.07,x));
  // Beam: slow, smooth colors, with soft light running through.
  float a=.5+.5*sin(p.x*.021-T*1.5+v*.9),b=.5+.5*sin(p.x*.034-T*2.2-v*1.2+1.7);
  vec3 ray=mix(mix(c[5],c[1],a),c[2],b*.7);
  float run=fract(T*.55-p.x/190.);
  ray=mix(ray,c[4],exp(-pow((run-.18)/.1,2.))*.62*exp(-pow((v-.5)/.42,2.)));
  ray=mix(ray,c[4],.16*smoothstep(.5,1.,v));
  vec3 col=mix(mix(sage,fire,lit),ray,beam);
  col=mix(col,c[4],clamp(flash,0.,1.)*max(lit,beam));
  gl_FragColor=vec4(col,1.)*inside;}`;

const UNIFORMS = ["D", "T", "X", "H", "burning", "front", "beam", "flash", "sage", "c"] as const;
type Gl = {
  gl: WebGLRenderingContext;
  canvas: HTMLCanvasElement;
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
};
let made: Gl | null | undefined;

function make(): Gl | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}"],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(UNIFORMS.map((u) => [u, gl.getUniformLocation(program, u)])) as Gl["at"];
  return { gl, canvas, at };
}

// False where there is no WebGL. (x, y) is the left end of the bar's bottom edge.
export function drawInside(g: CanvasRenderingContext2D, x: number, y: number, dpr: number, look: Look): boolean {
  // An iPhone can take the context away while the app is in the background.
  if (made === undefined || made?.gl.isContextLost()) made = make();
  if (!made) return false;
  const { gl, canvas, at } = made;
  const w = Math.ceil((look.filled + 2 * PAD) * dpr);
  const h = Math.ceil((look.height + 2 * PAD) * dpr);
  if (canvas.width < w) canvas.width = w;
  if (canvas.height < h) canvas.height = h;
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(at.D, dpr);
  gl.uniform1f(at.T, look.time);
  gl.uniform1f(at.X, look.filled);
  gl.uniform1f(at.H, look.height);
  gl.uniform1f(at.burning, look.burning);
  gl.uniform1f(at.front, look.front);
  gl.uniform1f(at.beam, look.beam);
  gl.uniform1f(at.flash, look.flash);
  gl.uniform3fv(at.sage, look.sage);
  gl.uniform3fv(at.c, look.colors.flat());
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  g.drawImage(canvas, 0, canvas.height - h, w, h, x - PAD, y - h / dpr + PAD, w / dpr, h / dpr);
  return true;
}
