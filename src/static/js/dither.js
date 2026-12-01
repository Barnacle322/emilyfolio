// Ordered (Bayer 8x8) dither of an animated light field, in brand ink + cream.
// One fragment shader, no libraries. Shows a still frame with prefers-reduced-motion.

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uCell; uniform float uIntro; uniform vec2 uCentre; uniform float uScale; uniform float uVig;
const vec3 INK = vec3(14.,14.,14.)/255.;
const vec3 CREAM = vec3(241.,236.,226.)/255.;

float bayer8(vec2 p){
  vec2 a = mod(p, 2.0), b = mod(floor(p/2.0), 2.0), c = mod(floor(p/4.0), 2.0);
  float v = 0.0;
  v += (2.0*abs(a.x-a.y) + a.y) * 16.0;
  v += (2.0*abs(b.x-b.y) + b.y) * 4.0;
  v += (2.0*abs(c.x-c.y) + c.y);
  return (v + 0.5) / 64.0;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }

void main(){
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  vec2 frag = cell * uCell + uCell*0.5;
  float aspect = uRes.x / uRes.y;
  vec2 uv = (frag / uRes - uCentre) * vec2(aspect, 1.0) / uScale;
  float t = uTime;
  float r = length(uv) + 1e-4;

  // 4-point sparkle, slowly rotating + breathing
  float a = -0.49 + 0.08*sin(t*0.3);
  vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * uv;
  float breath = 1.0 + 0.12*sin(t*0.9);
  float ray = exp(-abs(q.y)*9.0) * exp(-abs(q.x)*0.9/breath) + exp(-abs(q.x)*9.0) * exp(-abs(q.y)*0.9/breath);

  // lit orb; the light follows the mouse
  vec2 o = uv - vec2(0.18, -0.12);
  float orad = 0.62;
  float d = length(o);
  float inside = step(d, orad);
  float nz = sqrt(max(orad*orad - d*d, 0.0)) / orad;
  vec3 L = normalize(vec3(uMouse * vec2(1.3, 1.0), 0.75));
  float shade = clamp(dot(vec3(o/orad, nz), L), 0.0, 1.0);
  float orb = inside * (0.12 + 0.88*pow(shade, 1.4));

  // tilted orbit ring
  float ra = t*0.15;
  vec2 ro = mat2(cos(ra),-sin(ra),sin(ra),cos(ra)) * o;
  float ringD = abs(length(ro / vec2(1.9, 0.55)) - 0.75);
  float ring = exp(-ringD*28.0) * (1.0 - inside*0.85);

  float glow = 0.75 * exp(-r*2.4);
  float f = max(max(ray*1.1, orb), max(glow, ring*0.9));
  float fall = exp(-r*0.55);
  f *= 0.35 + 0.65*fall;

  // particles + grain, kept calm in the corners
  float hs = hash(cell);
  float near = exp(-r*0.9);
  float star = step(0.989, hs) * 0.6 * exp(-r*0.45) * (0.75 + 0.25*sin(t*(0.4 + 0.8*near) + hs*80.0));
  float gt = floor(t*8.0) * step(0.35, near);
  float grain = (hash(cell + gt) - 0.5) * 0.09 * fall;
  f += star + grain;

  // keep the screen edges and corners black (hero only)
  vec2 sc = frag / uRes - uCentre;
  if (aspect < 1.0) sc *= vec2(0.8, 0.8 / aspect); // narrow screens: measure in screen widths
  float vig = smoothstep(0.54, 0.2, length(sc * vec2(1.0, 1.15)));
  // fade the top to black bit by bit so the nav stays easy to read
  float top = smoothstep(0.97, 0.76, frag.y / uRes.y);
  f *= mix(1.0, vig * top, uVig);

  // intro: dots gather from the outside in
  f *= smoothstep(uIntro*2.6, uIntro*2.6 - 0.6, r);

  float on = step(bayer8(cell), clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(mix(INK, CREAM, on), 1.0);
}`;

// [centreX, centreY (GL, y up), scale] for wide and narrow screens
// how much the edges fade to black
const VIGNETTE = { hero: 1, contact: 0.85 };
const SPEED = { hero: 1.6, contact: 1 }; // how fast the light moves

const LAYOUTS = {
    hero: { wide: [0.5, 0.6, 0.34], narrow: [0.5, 0.75, 0.2] },
    contact: { wide: [0.72, 0.5, 0.19], narrow: [0.6, 0.78, 0.1] },
};

export function initDither(canvas, mode = "hero") {
    if (!canvas || !canvas.isConnected) return null;
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) return null;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const layout = LAYOUTS[mode] || LAYOUTS.hero;
    const speed = SPEED[mode] || 1;

    const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const u = {
        res: U("uRes"), time: U("uTime"), mouse: U("uMouse"), cell: U("uCell"),
        intro: U("uIntro"), centre: U("uCentre"), scale: U("uScale"), vig: U("uVig"),
    };

    const cellSize = 2; // "fine" dots
    const mouse = [-0.55, 0.6];
    let target = [-0.55, 0.6];
    let visible = false;
    let introStart = null;
    let raf = 0;

    const params = () => (canvas.clientWidth / canvas.clientHeight > 1.1 ? layout.wide : layout.narrow);
    const resize = () => {
        const dpr = Math.min(devicePixelRatio, 2);
        canvas.width = Math.max(1, canvas.clientWidth * dpr);
        canvas.height = Math.max(1, canvas.clientHeight * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        if (reduceMotion || !visible) draw(performance.now());
    };
    const onMove = (e) => {
        target = [(e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)];
    };

    function draw(now) {
        // the intro starts the first time the canvas scrolls into view
        const t = introStart === null ? 0 : (now - introStart) / 1000;
        mouse[0] += (target[0] - mouse[0]) * 0.06;
        mouse[1] += (target[1] - mouse[1]) * 0.06;
        const lp = params();
        gl.uniform2f(u.res, canvas.width, canvas.height);
        gl.uniform1f(u.time, reduceMotion ? 0 : t * speed);
        gl.uniform2f(u.mouse, mouse[0], mouse[1]);
        gl.uniform1f(u.cell, cellSize * Math.min(devicePixelRatio, 2));
        gl.uniform2f(u.centre, lp[0], lp[1]);
        gl.uniform1f(u.scale, lp[2]);
        gl.uniform1f(u.vig, VIGNETTE[mode] || 0);
        gl.uniform1f(u.intro, reduceMotion ? 1 : Math.min(t / 1.8, 1));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const loop = (now) => {
        draw(now);
        raf = visible && !reduceMotion ? requestAnimationFrame(loop) : 0;
    };

    // only animate while on screen
    const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && introStart === null) introStart = performance.now();
        if (visible && !reduceMotion && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    addEventListener("resize", resize);
    addEventListener("pointermove", onMove);
    resize();
    draw(performance.now());

    return {
        destroy() {
            io.disconnect();
            cancelAnimationFrame(raf);
            removeEventListener("resize", resize);
            removeEventListener("pointermove", onMove);
        },
    };
}
