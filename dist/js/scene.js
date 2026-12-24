'use strict';
// Pictures that move. App.picture() is a plain image first. When it is on screen, and the reader has not asked for calm,
// a small WebGL layer fades in over it: near things shift more than far ones, clouds drift, water runs, leaves stir.
// `rise` runs from 0 (before dawn) to 1 (read): from 0.5 upward, light spreads across the picture from its own light source.
(() => {
  const {el} = App;
  const file = (place, kind = '') => {
    const small = 'media/places/' + place.id + '-s.webp';
    return App.media(globalThis.EMBEDDED_MEDIA && !kind ? small : 'media/places/' + place.id + kind + '.webp');
  };
  App.pictureFile = file;
  const loaded = new Map();
  App.loadPicture = (place, kind = '') => {
    const src = file(place, kind);
    if (!loaded.has(src)) {
      const img = new Image(); img.src = src;
      const job = img.decode().then(() => img);
      loaded.set(src, job); job.catch(() => loaded.delete(src));
    }
    return loaded.get(src);
  };
  // `live` pictures move; the rest are still. `sizes` tells the browser how wide the picture will be.
  App.picture = (place, {rise = 1, live = false, small = false, sizes = '100vw', lazy = false} = {}) => {
    const src = file(place, small ? '-s' : '');
    const img = el('img', {alt: '', decoding: 'async', loading: lazy ? 'lazy' : 'eager', ...(small || globalThis.EMBEDDED_MEDIA ? {} : {srcset: file(place, '-s') + ' 720w, ' + src + ' 1600w', sizes})});
    img.src = src;
    const box = el('div.picture' + (live ? '.live' : ''), {aria: {hidden: 'true'}, style: {'--rise': rise, '--look': 100 * place.focus + '%', '--sky': place.tones[0], '--ground': place.tones[1], '--lx': 100 * place.light[0] + '%', '--ly': 100 * place.light[1] + '%'}}, img);
    box.rise = value => { box.style.setProperty('--rise', value); if (box.motion) box.motion.rise = value; };
    box.camera = {zoom: 1.04, x: 0};
    if (live) { box.motion = {rise}; watch(box, place); }
    return box;
  };

  const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FRAGMENT = `precision highp float;
uniform sampler2D tex,map;uniform vec2 scale,offset,par,lamp,flow;uniform float t,rise,zoom,kind,look,stars;varying vec2 v;
vec4 parts(vec2 p){vec2 q=clamp(p,.005,.995)*.5;return vec4(texture2D(map,q).r,texture2D(map,q+vec2(.5,0.)).r,texture2D(map,q+vec2(0.,.5)).r,texture2D(map,q+.5).r);}
float deep(vec2 p){return texture2D(map,clamp(p,.005,.995)*.5).r;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=offset+v*scale,c=vec2(look,.45);p=(p-c)/zoom+c;
  vec2 q=p;for(int i=0;i<4;i++)q=p+par*(deep(q)-.3);
  p=q;vec4 m=parts(p);
  float night=step(.5,kind)*step(kind,1.5),fire=step(1.5,kind);
  vec2 s=vec2(noise(vec2(p.x*13.,p.y*70.-t*.8)+t*.2)-.5,(noise(vec2(p.x*22.+t*.3,p.y*50.-t*.6))-.5)*.4)*.0075*m.z*(.35+m.x);
  s.x+=(sin(t*1.25+p.x*13.+noise(p*7.)*5.)+.5*sin(t*2.3+p.y*19.))*.0012*m.w*(.35+m.x);
  float water=step(m.y,m.z),a=fract(t*mix(.035,.3,water)),b=fract(a+.5);
  vec2 go=m.y*vec2(.02,.003)*(1.-.8*step(.5,kind))+m.z*flow;
  vec3 col=mix(texture2D(tex,p+s-go*(a-.5)).rgb,texture2D(tex,p+s-go*(b-.5)).rgb,abs(a-.5)*2.);
  float lum=dot(col,vec3(.3,.59,.11));
  vec3 light=night>.5?vec3(.72,.84,1.):fire>.5?vec3(1.,.58,.24):vec3(1.,.83,.56);
  col+=light*smoothstep(.7,.96,noise(vec2(p.x*80.,p.y*230.)+vec2(t*.5,-t*1.5)))*smoothstep(.3,.75,lum)*m.z*.3;
  col*=1.+stars*m.y*smoothstep(.34,.7,lum)*(noise(p*vec2(150.,112.)+t*.9)-.5)*.9;
  float r=length((p-lamp)*vec2(1.333,1.)),k=smoothstep(.5,1.,rise),edge=k*2.05-.4,lit=smoothstep(-.4,0.,edge-r);
  vec3 before=col*mix(vec3(.52,.58,.72),vec3(.80,.85,.95),smoothstep(0.,.5,rise));
  vec3 after=col*vec3(1.03,1.01,.98),glow=vec3(0.);
  col=mix(before,after,lit);
  float breath=fire>.5?.75+.5*noise(vec2(t*3.1,2.)):1.+.12*sin(t*.55);
  glow+=light*exp(-r*r*mix(6.,34.,fire))*(.06+.16*lit+.05*rise)*breath;
  glow+=light*exp(-pow((r-edge)*4.5,2.))*.42*sin(3.1416*k)*(.3+lum);
  gl_FragColor=vec4(1.-(1.-min(col,1.))*(1.-min(glow,.9)),1.);
}`;
  // Falls run down, rivers run toward us, the sea only shimmers.
  const FLOWS = {engedi: [0, 0.05], jordan: [-0.006, 0.006], elah: [-0.012, 0.012], redsea: [0.012, 0.004], jericho: [-0.006, 0.006], babylon: [0, 0.004], 'k-garden': [-0.006, 0.008]};
  const pointer = {x: 0, y: 0};
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; } }, {passive: true});
  let level = null; // how the phone was held at first; tilting from there shifts the view
  addEventListener('deviceorientation', e => {
    if (e.gamma === null) return;
    level ??= {g: e.gamma, b: e.beta};
    const near = (now, base) => Math.max(-1, Math.min(1, (now - base) / 40));
    pointer.x = near(e.gamma, level.g) * 0.7; pointer.y = near(e.beta, level.b) * 0.5;
    level.g += (e.gamma - level.g) * 0.004; level.b += (e.beta - level.b) * 0.004;
  }, {passive: true});

  async function start(box, place) {
    const [img, map] = await Promise.all([App.loadPicture(place), App.loadPicture(place, '-m')]);
    if (!box.isConnected || !box.seen || box.stop) return;
    const canvas = el('canvas'), gl = canvas.getContext('webgl', {alpha: false, antialias: false, powerPreference: 'low-power'});
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    [img, map].forEach((source, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    });
    const u = name => gl.getUniformLocation(program, name), set = Object.fromEntries(['scale', 'offset', 'par', 'lamp', 'flow', 't', 'rise', 'zoom', 'kind', 'look', 'stars', 'tex', 'map'].map(n => [n, u(n)]));
    gl.uniform1i(set.tex, 0); gl.uniform1i(set.map, 1);
    gl.uniform2f(set.lamp, place.light[0], place.light[1]); gl.uniform2f(set.flow, ...(FLOWS[place.id] || [0, 0]));
    gl.uniform1f(set.kind, {sun: 0, moon: 1, fire: 2}[place.light[2]]); gl.uniform1f(set.look, place.focus); gl.uniform1f(set.stars, +/bethlehem|stars/.test(place.id));
    const size = () => {
      const w = box.clientWidth, h = box.clientHeight, dense = Math.min(devicePixelRatio || 1, 2, 1500 / Math.max(w, h, 1));
      canvas.width = Math.max(1, Math.round(w * dense)); canvas.height = Math.max(1, Math.round(h * dense));
      gl.viewport(0, 0, canvas.width, canvas.height);
      const shape = w / h, sx = Math.min(1, shape / (4 / 3)), sy = Math.min(1, 4 / 3 / shape);
      gl.uniform2f(set.scale, sx, sy); gl.uniform2f(set.offset, place.focus * (1 - sx), 0.4 * (1 - sy));
    };
    const resize = new ResizeObserver(size); resize.observe(box);
    const now = {rise: box.motion.rise, zoom: box.camera.zoom, x: 0, y: 0, turn: box.camera.x};
    let frame = 0, last = 0, begun = 0;
    const draw = time => {
      frame = requestAnimationFrame(draw);
      if (time - last < 30) return; // about 30 pictures a second is smooth for slow movement and easy on a battery
      const dt = Math.min(0.1, (time - last) / 1000); last = time; begun ||= time;
      const t = (time - begun) / 1000, ease = r => 1 - Math.exp(-dt * r), scrolled = box.getBoundingClientRect().top / innerHeight;
      const want = box.motion.rise - now.rise; now.rise += Math.sign(want) * Math.min(Math.abs(want), dt * 0.22);
      now.zoom += (box.camera.zoom - now.zoom) * ease(1.1); now.turn += (box.camera.x - now.turn) * ease(1.1);
      now.x += (pointer.x - now.x) * ease(3); now.y += (pointer.y - now.y) * ease(3);
      gl.uniform1f(set.t, t); gl.uniform1f(set.rise, now.rise); gl.uniform1f(set.zoom, now.zoom + 0.012 * (1 - Math.cos(t * 0.16)));
      gl.uniform2f(set.par, -now.x * 0.045 + now.turn + 0.008 * Math.sin(t * 0.31), -now.y * 0.022 + scrolled * 0.05 + 0.003 * Math.sin(t * 0.23));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!canvas.isConnected) { box.append(canvas); requestAnimationFrame(() => canvas.classList.add('on')); }
    };
    size();
    box.stop = () => { cancelAnimationFrame(frame); resize.disconnect(); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); box.stop = null; };
    canvas.addEventListener('webglcontextlost', () => box.stop?.());
    frame = requestAnimationFrame(draw);
  }
  const boxes = new WeakMap();
  const sync = box => {
    const go = box.seen && box.isConnected && !document.hidden && !App.calm();
    if (go && !box.stop && !box.starting) { box.starting = true; start(box, boxes.get(box)).catch(() => {}).finally(() => { box.starting = false; }); }
    if (!go) box.stop?.();
  };
  const eye = new IntersectionObserver(entries => { for (const e of entries) { e.target.seen = e.isIntersecting; e.target.met ||= e.isIntersecting; sync(e.target); } }, {rootMargin: '40px'});
  const onscreen = new Set();
  const watch = (box, place) => { boxes.set(box, place); onscreen.add(box); eye.observe(box); };
  const sweep = () => { for (const box of onscreen) if (box.isConnected) sync(box); else if (box.met) { box.stop?.(); eye.unobserve(box); onscreen.delete(box); } };
  App.restPictures = sweep; // called when a page has been replaced or the movement setting changes
  document.addEventListener('visibilitychange', sweep);

  // The wide picture at the top of a page, with the title on it.
  // Text sits on a shade of the picture's own ground colour. A picture that is dark there already needs less.
  App.veil = place => { const [r, g, b] = place.tones[1].match(/\w\w/g).map(x => parseInt(x, 16)); return (0.3 * r + 0.59 * g + 0.11 * b) < 34 ? 0.72 : 1; };
  App.hero = ({place, rise = 1, size = 'tall', tag = true, extra = '', copy}) => {
    const picture = App.picture(place, {rise, live: true});
    const node = el('header.hero.' + size, {style: {'--sky': place.tones[0], '--ground': place.tones[1], '--veil': App.veil(place)}}, picture, el('div.hero-copy', null, copy,
      (tag || extra) && el('div.hero-row', null, extra, tag && el('button.place-tag', {type: 'button', aria: {haspopup: 'dialog', label: App.t('aboutPicture') + ': ' + place.name[App.langIndex()]}, onclick: () => App.placeSheet(place)}, App.glyph('pin'), el('span', null, place.name[App.langIndex()])))));
    node.picture = picture;
    App.tint(place);
    return node;
  };
  App.tint = place => { document.body.style.setProperty('--h', place.hue); document.body.dataset.ground = place.tones[1]; };
  App.placeSheet = place => {
    const L = App.langIndex(), [b, c, v] = place.ref;
    const box = App.sheet(place.name[L], [App.picture(place, {live: true, sizes: '34rem'}), el('p.place-line', null, place.line[L]),
      el('a.button.primary.full', {href: '#/bible/' + b + '/' + c + '/' + v, onclick: App.closeSheet}, App.glyph('bible'), App.refName(b, c, App.lang, v)), el('p.hint', null, App.t('aboutPictures'))], {onclose: App.restPictures});
    box.classList.add('place-sheet');
  };
})();
