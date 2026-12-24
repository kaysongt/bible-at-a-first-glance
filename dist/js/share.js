'use strict';
// A verse on a painting, as a picture to send or save.
(() => {
  const {el, t} = App;
  const wrap = (c, text, width) => {
    const lines = [''];
    for (const word of text.split(' ')) {
      const line = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(line).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = line;
    }
    return lines;
  };
  const SHAPES = {post: [1080, 1350], story: [1080, 1920]};
  App.verseImage = async (canvas, text, ref, place, shape = 'post') => {
    const [W, H] = SHAPES[shape];
    const [img] = await Promise.all([App.loadPicture(place), ...['italic 500 60px Newsreader', '700 34px Manrope'].map(f => document.fonts.load(f, text + ref))]);
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
    c.drawImage(img, (W - w) * place.focus, (H - h) * 0.4, w, h);
    const pad = 84;
    let size = shape === 'story' ? 84 : 78, lines;
    const room = H * 0.52, lead = () => size * 1.2;
    do { size -= 2; c.font = `italic 500 ${size}px Newsreader`; lines = wrap(c, text, W - pad * 2); } while (lines.length * lead() > room && size > 26);
    const foot = shape === 'story' ? 250 : 92, tall = lines.length * lead(), top = H - foot - 128 - tall;
    const [r, g, b] = place.tones[1].match(/\w\w/g).map(x => Math.round(parseInt(x, 16) * 0.3 + 4)), shade = a => `rgba(${r},${g},${b},${a})`;
    const dark = c.createLinearGradient(0, Math.max(0, top - 330), 0, H);
    const at = y => Math.min(1, Math.max(0, (y - Math.max(0, top - 330)) / (H - Math.max(0, top - 330))));
    dark.addColorStop(0, shade(0)); dark.addColorStop(at(top - 60), shade(0.58)); dark.addColorStop(at(top + tall * 0.5), shade(0.8)); dark.addColorStop(1, shade(0.94));
    c.fillStyle = dark; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fffaf0'; c.textBaseline = 'top';
    lines.forEach((line, i) => c.fillText(line, pad, top + i * lead()));
    c.font = '700 34px Manrope'; c.fillText(ref, pad, H - foot - 76);
    c.font = '500 25px Manrope'; c.fillStyle = 'rgba(255,250,240,.78)'; c.fillText(t('appName') + ', bible.thekti.org', pad, H - foot - 24);
  };
  App.download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    el('a', {href: url, download: name}).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  App.shareVerse = (text, ref, place) => {
    const set = App.placeSet(place.kids ? 'kids' : 'adults'), from = set.indexOf(place);
    const choices = Array.from({length: Math.min(12, set.length)}, (_, i) => set[(from + i * (place.kids ? 1 : 5)) % set.length]).filter((p, i, a) => a.indexOf(p) === i);
    let shape = 'post', turn = 0;
    const canvas = el('canvas.share-preview', {role: 'img', aria: {label: text + ' ' + ref}});
    const draw = async () => { const mine = ++turn, next = el('canvas'); await App.verseImage(next, text, ref, place, shape); if (mine !== turn) return; canvas.width = next.width; canvas.height = next.height; canvas.getContext('2d').drawImage(next, 0, 0); };
    let ready = draw();
    const send = async event => {
      const button = event.currentTarget; button.disabled = true;
      try {
        await ready;
        const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.92)), file = new File([blob], ref.replace(/[^\p{L}\d]+/gu, '-') + '.jpg', {type: 'image/jpeg'});
        if (canShare) { try { await navigator.share({files: [file], text: '“' + text.replace(/^[“"«]|[”"»]$/g, '') + '” ' + ref}); App.closeSheet(); return; } catch (error) { if (error.name === 'AbortError') return; } }
        App.download(blob, file.name); App.say(t('downloaded'));
      } catch { App.say(t('loadFailed')); } finally { button.disabled = false; }
    };
    let canShare = false;
    try { canShare = matchMedia('(pointer: coarse)').matches && navigator.canShare?.({files: [new File([''], 'a.jpg', {type: 'image/jpeg'})]}); } catch { /* saving still works */ }
    const pick = el('fieldset.thumbs', null, el('legend.sr', null, t('choosePicture')), choices.map(p => el('label', null,
      el('input', {type: 'radio', name: 'share-place', checked: p === place, aria: {label: p.name[App.langIndex()]}, onchange: () => { place = p; ready = draw(); }}), App.picture(p, {small: true}))));
    const shapes = el('fieldset.segments', null, el('legend.sr', null, t('shape')), ['post', 'story'].map(s => el('label', null, el('input', {type: 'radio', name: 'share-shape', checked: s === shape, onchange: () => { shape = s; ready = draw(); }}), el('span', null, t(s)))));
    App.sheet(t('shareImage'), [el('div.share-stage', null, canvas), pick, shapes, el('button.button.primary.full', {type: 'button', onclick: send}, App.glyph(canShare ? 'share' : 'download'), t(canShare ? 'share' : 'savePicture'))]).classList.add('share-sheet');
  };
})();
