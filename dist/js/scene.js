'use strict';
// The horizon. One landscape, many palettes; --rise (0 to 1) lifts the sun and fades the night.
(() => {
  // sky top, sky low, sun, far hill, middle hill, near hill, foreground
  const palettes = App.PALETTES = {
    adults: ['#9cc4b4', '#fbe9b7', '#fff6c9', '#8fb3a0', '#5e9180', '#2f6a5f', '#143d36'],
    teens: ['#f0a98c', '#ffe3ae', '#fff0bf', '#dd8a63', '#b9584a', '#7d3a48', '#43223a'],
    kids: ['#8fd3ee', '#fff3cf', '#ffe27a', '#8fd6bd', '#4fb39f', '#23828f', '#134e63'],
    dawn: ['#e9b99a', '#fdebc0', '#fff4cc', '#d3a383', '#a06f62', '#6b4a55', '#352a3c'],
    river: ['#9fc6d8', '#f1eccd', '#fff7d6', '#8db0b8', '#5a8794', '#2f5f73', '#173a4c'],
    gold: ['#e6c98a', '#fdf1cc', '#fffbe3', '#cfa764', '#a57c3d', '#6f5227', '#3a2c17'],
    rose: ['#e5a9ab', '#fce6d3', '#fff3df', '#cf8a90', '#a35d6c', '#703d52', '#3c2134'],
    indigo: ['#8f9fd0', '#f3dfc8', '#fff2d3', '#8089b4', '#566093', '#37406f', '#1c2244'],
    forest: ['#a9cfa6', '#f6efc3', '#fff9d3', '#85b083', '#55875c', '#306045', '#16382b'],
    ember: ['#ee9f7a', '#ffe0a6', '#fff0bd', '#d47b52', '#ab4f3b', '#74302f', '#3b1820'],
    sky: ['#8fc1e6', '#eef3df', '#fffad9', '#8db3c9', '#5b8bab', '#34648a', '#17375a'],
    harvest: ['#efbd72', '#fff0c2', '#fff8d9', '#cf9448', '#a26730', '#6d4224', '#382213'],
    plum: ['#c4a0cf', '#f8e2cf', '#fff1d9', '#a583b3', '#765688', '#4c3560', '#271b37'],
    night: ['#6f86ad', '#eed9b6', '#fff3d1', '#6b7f9f', '#435a7c', '#27395a', '#111d36']
  };
  const hills = App.HILLS = [
    'M0 150 46 122 70 132 104 110 158 140 206 114 232 126 262 106 330 142 390 112V250H0z',
    'M0 160Q52 138 104 158T214 150T312 164T390 142V250H0z',
    'M0 184Q70 158 142 182T280 176T390 172V250H0z',
    'M0 214Q92 184 196 208T390 200V250H0z'
  ];
  let count = 0;
  App.scene = (name, {rise = 0.75, still = false, kids = false} = {}) => {
    const p = palettes[name] || palettes.adults, id = 'sky' + (++count);
    const rainbow = kids ? '<g class="rainbow">' + ['#f0705c', '#f8a63a', '#f6d65c', '#53bd97', '#6d82d6'].map((c, i) => '<circle pathLength="100" cx="236" cy="190" r="' + (128 - i * 9) + '" stroke="' + c + '"/>').join('') + '</g>' : '';
    return App.el('div.scene' + (still ? '.still' : ''), {aria: {hidden: 'true'}, style: {'--rise': rise}, html:
      '<svg class="heaven" viewBox="0 0 390 240" preserveAspectRatio="none"><defs><linearGradient id="' + id + '" x2="0" y2="1"><stop stop-color="' + p[0] + '"/><stop offset=".78" stop-color="' + p[1] + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'n" x2="0" y2="1"><stop stop-color="' + p[6] + '"/><stop offset=".6" stop-color="' + p[5] + '"/><stop offset="1" stop-color="' + p[3] + '"/></linearGradient></defs>' +
      '<rect width="390" height="240" fill="url(#' + id + ')"/><rect class="dusk" width="390" height="240" fill="url(#' + id + 'n)"/></svg>' +
      '<svg class="lights" viewBox="0 0 390 240" preserveAspectRatio="xMidYMax">' +
      '<g class="stars" fill="#fffbe8">' + [[38, 42, 1.3], [92, 24, 1], [146, 58, 1.4], [304, 30, 1.2], [352, 62, 1.5], [262, 70, 1], [60, 88, 1], [-46, 30, 1.3], [-104, 66, 1], [-150, 24, 1.4], [432, 26, 1], [486, 60, 1.4], [540, 34, 1.1]].map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>').join('') + '</g>' +
      rainbow + '<g class="sun"><circle class="halo" cx="205" cy="74" r="58" fill="' + p[2] + '"/><circle cx="205" cy="74" r="31" fill="' + p[2] + '"/></g>' +
      '<g class="birds" fill="none" stroke="' + p[6] + '" stroke-width="1.6" stroke-linecap="round"><path d="M96 66q6-5 9 1 4-6 10-2"/><path d="M126 50q5-4 7 1 3-5 8-2"/><path d="M82 86q4-3 6 1 3-4 7-2"/></g></svg>' +
      '<svg class="land" viewBox="0 0 390 240" preserveAspectRatio="none">' + hills.map((d, i) => '<path d="' + d + '" fill="' + p[i + 3] + '"/>').join('') + '</svg>'});
  };
  const wrap = (c, text, width) => {
    const lines = [''];
    for (const word of text.split(' ')) {
      const line = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(line).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = line;
    }
    return lines;
  };
  // Draws a verse on the horizon as a 1080 × 1350 picture.
  App.verseImage = async (text, ref, name) => {
    await Promise.all(['italic 500 60px Fraunces', '700 34px Manrope'].map(f => document.fonts.load(f, text + ref)));
    const canvas = App.el('canvas', {width: 1080, height: 1350}), c = canvas.getContext('2d'), p = palettes[name] || palettes.adults;
    const sky = c.createLinearGradient(0, 0, 0, 800);
    sky.addColorStop(0, p[0]); sky.addColorStop(1, p[1]);
    c.fillStyle = sky; c.fillRect(0, 0, 1080, 1350);
    c.save(); c.scale(1080 / 390, 1080 / 390);
    c.fillStyle = p[2]; c.globalAlpha = 0.4; c.beginPath(); c.arc(205, 74, 58, 0, 7); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(205, 74, 31, 0, 7); c.fill();
    hills.forEach((d, i) => { c.fillStyle = p[i + 3]; c.fill(new Path2D(d)); });
    c.restore();
    c.fillStyle = p[6]; c.fillRect(0, 660, 1080, 690);
    let size = 66, lines;
    do { size -= 2; c.font = `italic 500 ${size}px Fraunces`; lines = wrap(c, text, 900); } while (lines.length * size * 1.34 > 470 && size > 22);
    c.fillStyle = '#fffaf0'; c.textBaseline = 'top';
    let y = 700 + Math.max(0, (470 - lines.length * size * 1.34) / 2);
    for (const line of lines) { c.fillText(line, 90, y); y += size * 1.34; }
    c.font = '700 34px Manrope'; c.fillStyle = p[1]; c.fillText(ref, 90, 1212);
    c.font = '500 26px Manrope'; c.fillStyle = 'rgba(255,250,240,.72)'; c.fillText(App.t('appName'), 90, 1268);
    return new Promise(done => canvas.toBlob(done, 'image/png'));
  };
  App.download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    App.el('a', {href: url, download: name}).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  App.shareVerse = async (text, ref, name) => {
    const blob = await App.verseImage(text, ref, name);
    const file = new File([blob], ref.replace(/[^\p{L}\d]+/gu, '-') + '.png', {type: 'image/png'});
    if (navigator.canShare?.({files: [file]})) {
      try { await navigator.share({files: [file], text: '“' + text.replace(/^[“"«]|[”"»]$/g, '') + '” ' + ref}); return; } catch (error) { if (error.name === 'AbortError') return; }
    }
    App.download(blob, file.name);
    App.say(App.t('downloaded'));
  };
})();
