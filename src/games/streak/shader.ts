// Fire, beam or white gold: a line around a card, or filling the number's pill. The
// same waves as in the bar of a lesson (lesson/flames/shader.ts), bent around a
// rounded box, with a glow on either side.

import { css, type Rgb } from "../../fire/palette.ts";
import { makeProgram, type Program } from "../../fire/program.ts";

export type Look = {
  colors: Rgb[];
  beam: number; // 0: fire, 1: beam
  time: number;
  beat: number; // 0 to 1
  halo: number; // how strong the glow is
};
export type Line = {
  width: number; // px
  start: number; // px from the right end of the top edge: where the race starts
  share: number; // of the way around that the race has come; 1: all
  old: Pick<Look, "colors" | "beam"> | null; // what it replaces
  flash: number;
  tint: number; // of the card inside it, 0 to 1
};

const FRAGMENT = `precision highp float;
uniform float D,T,R,W,beam,flash,share,fill,beat,halo,room,had,was,start,tint;uniform vec2 B;uniform vec3 c[6],o[6];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// How far around p is, clockwise from the left end of the top edge.
float along(vec2 p,vec2 I){
  float w=2.*I.x,h=2.*I.y,a=1.5708*R;
  if(p.x>I.x&&p.y>I.y)return w+atan(p.x-I.x,p.y-I.y)*R;
  if(p.x>I.x&&p.y<-I.y)return w+a+h+atan(-(p.y+I.y),p.x-I.x)*R;
  if(p.x<-I.x&&p.y<-I.y)return 2.*w+2.*a+h+atan(-(p.x+I.x),-(p.y+I.y))*R;
  if(p.x<-I.x&&p.y>I.y)return 2.*w+3.*a+2.*h+atan(p.y-I.y,-(p.x+I.x))*R;
  vec2 e=B-abs(p);
  if(e.y<e.x)return p.y>0.?p.x+I.x:w+2.*a+h+(I.x-p.x);
  return p.x>0.?w+a+(I.y-p.y):2.*w+3.*a+h+(p.y+I.y);}
void main(){
  vec2 p=gl_FragCoord.xy/D-B-room,I=B-R,q=abs(p)-I;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-R;
  // The card inside the line, all at once: old color to new while the race is on.
  float k=min(share,1.);
  vec3 inner=mix(mix(o[2],o[1],was),mix(c[2],c[1],beam),k);
  float t=tint*mix(had,1.,k)*(1.-smoothstep(-1.,0.,d));
  gl_FragColor=vec4(inner*t,t);
  if(fill<.5&&d<-W-60.)return; // the middle of the card
  float whole=4.*(I.x+I.y)+6.2832*R;
  float s=fill>.5?p.x+B.x:mod(along(p,I)-(2.*I.x-start),whole);
  float v=fill>.5?(p.y+B.y)/(2.*B.y):clamp((d+W)/W,0.,1.);
  float mask=fill>.5?smoothstep(.6,-.6,d):smoothstep(.6,-.6,abs(d+W*.5)-W*.5);
  // Behind the front is the new look (c), ahead of it the one it replaces (o), if any.
  float front=share>=1.?whole+99.:whole*share;
  float isNew=fill>.5?1.:1.-smoothstep(front-1.,front+1.,s),on=max(isNew,had);
  vec3 c1=mix(o[1],c[1],isNew),c2=mix(o[2],c[2],isNew),c3=mix(o[3],c[3],isNew),c4=mix(o[4],c[4],isNew),c5=mix(o[5],c[5],isNew);
  // The waves fit a whole number of times, so there is no seam.
  float apart=fill>.5?130.:whole/floor(whole/150.+.5),far=fill>.5?190.:whole/floor(whole/300.+.5);
  float heat=.5+.5*sin(s*.026-T*2.1+v*1.3);
  float cloud=noise(vec2(s*.042-T*2.2+.55*sin(v*3.+T*1.7),v*1.2+T*.6));
  vec3 fire=mix(c1,c2,.2+.6*heat);
  fire=mix(fire,c3,.75*smoothstep(.25,.95,cloud));
  float push=fract(T*.75-(s+7.*sin(v*3.6+T*2.6)+10.*(cloud-.5))/apart);
  fire=mix(fire,c4,.7*exp(-pow((push-.18)/.11,2.))*(fill>.5?exp(-pow((v-.5)/.45,2.)):1.));
  float a=.5+.5*sin(s*.021-T*1.5+v*.9),b=.5+.5*sin(s*.034-T*2.2-v*1.2+1.7);
  float run=fract(T*.55-s/far);
  vec3 ray=mix(mix(c5,c1,a),c2,b*.7);
  ray=mix(ray,c4,exp(-pow((run-.18)/.1,2.))*(fill>.5?.5*exp(-pow((v-.5)/.42,2.)):.85));
  vec3 col=mix(fire,ray,mix(was,beam,isNew));
  // The race: white hot in front, with a tail. The glow has a round nose: the
  // further out, the further behind.
  float racing=fill<.5&&share<1.?1.:0.,out_=max(d,0.),in_=max(-d-W,0.);
  float hot=racing*smoothstep(front-110.,front,s)*isNew;
  col=mix(col,vec3(1.),hot*hot*.95);
  col=mix(col,c[4],flash*.85);
  float nose=1.-smoothstep(front-26.,front+2.,s+(out_+in_)*1.1);
  float head=racing*smoothstep(front-120.,front-30.,s)*nose;
  float near=d>-W*.5?exp(-out_/(5.5+6.*beat*beam+9.*flash+9.*head))*.55:exp(-in_/(5.5+5.*beat*beam+12.*flash+7.*head))*.4;
  float g=(halo+head*.6)*mix(1.,max(had,nose),racing)*near*(.5+.5*max(beat,head));
  if(fill>.5)g=halo*exp(-out_/(3.+4.*beat))*.55;
  float m=mask*on;
  g*=(1.-m)*(1.-smoothstep(room*.45,room,out_));
  float soft=1.-smoothstep(front-24.,front+16.,s);
  vec3 glow=mix(mix(o[1],c[1],soft),mix(o[2],c[2],soft),.5);
  glow=mix(glow,racing>.5?vec3(1.):col,racing>.5?.45*head:.35);
  float a2=min(1.,m+g);
  gl_FragColor=vec4(col*m+glow*g+gl_FragColor.rgb*(1.-a2),a2+t*(1.-a2));}`;

const NUMBERS = ["D", "T", "R", "W", "beam", "flash", "share", "fill", "beat", "halo", "room", "had", "was", "start", "tint"] as const;
const UNIFORMS = [...NUMBERS, "B", "c", "o"] as const;
let made: Program<(typeof UNIFORMS)[number]> | null | undefined;

// Fits the canvas to its size on the page, and empties it.
export function clear(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  return g;
}

// The canvas reaches `room` px past the box on every side. Without a line, the box is filled.
export function drawFire(g: CanvasRenderingContext2D, room: number, radius: number, look: Look, line?: Line): void {
  const { width: w, height: h, clientWidth, clientHeight } = g.canvas;
  if (!w || !h) return;
  // An iPhone can take the context away while the app is in the background.
  if (made === undefined || made?.gl.isContextLost()) made = makeProgram(FRAGMENT, UNIFORMS);
  if (!made) {
    g.beginPath();
    g.roundRect(room, room, clientWidth - 2 * room, clientHeight - 2 * room, radius);
    g.fillStyle = g.strokeStyle = css(look.colors[2]);
    g.lineWidth = 3;
    if (line) g.stroke();
    else g.fill();
    return;
  }
  const { gl, canvas, at } = made;
  if (canvas.width < w) canvas.width = w;
  if (canvas.height < h) canvas.height = h;
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const values: Record<(typeof NUMBERS)[number], number> = {
    D: w / clientWidth,
    T: look.time % 600,
    R: radius,
    W: line?.width ?? 0,
    beam: look.beam,
    flash: line?.flash ?? 0,
    share: line?.share ?? 1,
    fill: line ? 0 : 1,
    beat: look.beat,
    halo: look.halo,
    room,
    had: line?.old ? 1 : 0,
    was: line?.old?.beam ?? 0,
    start: line?.start ?? 0,
    tint: line?.tint ?? 0,
  };
  for (const name of NUMBERS) gl.uniform1f(at[name], values[name]);
  gl.uniform2f(at.B, clientWidth / 2 - room, clientHeight / 2 - room);
  gl.uniform3fv(at.c, look.colors.flat());
  gl.uniform3fv(at.o, (line?.old?.colors ?? look.colors).flat());
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  g.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, clientWidth, clientHeight);
}
