const $ = (s, el = document) => el.querySelector(s);
const press = (b, on) => b.setAttribute('aria-pressed', on);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Headline: a selection box you can redraw with the mouse, like a real snip.
{
  const hero = $('.hero'), box = $('#snip');
  const label = (w, h) => $('.size', box).textContent = `${Math.round(w)} × ${Math.round(h)}`;
  const sides = (l, t, r, b) => Object.entries({ l, t, r, b }).forEach(([k, v]) => box.style.setProperty(`--${k}`, `${v}px`));
  new ResizeObserver(() => { sides(0, 0, 0, 0); label(box.offsetWidth, box.offsetHeight); }).observe(box);
  let from = null;
  hero.onpointerdown = e => {
    if (e.pointerType !== 'mouse' || e.button) return;
    hero.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY];
  };
  hero.onpointermove = e => {
    if (!from) return;
    const area = hero.getBoundingClientRect(), b = box.getBoundingClientRect();
    const x = Math.max(area.left - 14, Math.min(area.right + 14, e.clientX)), y = Math.max(area.top, Math.min(area.bottom, e.clientY));
    const w = Math.abs(x - from[0]), h = Math.abs(y - from[1]);
    if (w < 8 || h < 8) return;
    const l = Math.min(x, from[0]), t = Math.min(y, from[1]);
    sides(l - b.left, t - b.top, b.right - l - w, b.bottom - t - h); label(w, h);
  };
  hero.onpointerup = hero.onpointercancel = () => from = null;
}

// SnapClip: a small working picture editor.
{
  const demo = $('#snap'), canvas = $('canvas', demo), g = canvas.getContext('2d'), say = $('#snap-say');
  const { width: W, height: H } = canvas;
  const small = document.createElement('canvas');
  const code = { x: 496, y: 443, w: 72, h: 34 };
  const photo = new Image();
  let tool = 'pixelate', marks = [{ tool: 'pixelate', x: 334, y: 385, w: 232, h: 34 }], live = null;

  const scramble = ({ x, y, w, h }, cell, smooth) => {
    small.width = Math.max(1, Math.round(w / cell));
    small.height = Math.max(1, Math.round(h / cell));
    small.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, small.width, small.height);
    g.imageSmoothingEnabled = smooth;
    g.drawImage(small, x, y, w, h);
    g.imageSmoothingEnabled = true;
  };
  const arrow = ({ x, y, w, h }) => {
    const turn = Math.atan2(h, w), long = Math.hypot(w, h);
    g.save(); g.translate(x + w, y + h); g.rotate(turn);
    g.beginPath(); g.moveTo(-long, 0); g.lineTo(-Math.min(18, long), 0); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -12); g.lineTo(-24, 12); g.fill(); g.restore();
  };
  const upright = m => ({ ...m, x: Math.min(m.x, m.x + m.w), y: Math.min(m.y, m.y + m.h), w: Math.abs(m.w), h: Math.abs(m.h) });
  const paint = () => {
    g.drawImage(photo, 0, 0, W, H);
    g.strokeStyle = g.fillStyle = '#e5383b'; g.lineWidth = 5; g.lineCap = 'round';
    for (const m of live ? [...marks, live] : marks) {
      const b = upright(m);
      if (m.tool === 'arrow') arrow(m);
      else if (b.w < 2 || b.h < 2) continue;
      else if (m.tool === 'box') g.strokeRect(b.x, b.y, b.w, b.h);
      else if (m.tool === 'blackout') { g.save(); g.fillStyle = '#000'; g.fillRect(b.x, b.y, b.w, b.h); g.restore(); }
      else scramble(b, m.tool === 'blur' ? 16 : 12, m.tool === 'blur');
    }
  };
  const hidesCode = m => {
    const b = upright(m);
    return !['arrow', 'box'].includes(m.tool) && b.x <= code.x + 14 && b.y <= code.y + 10 && b.x + b.w >= code.x + code.w - 14 && b.y + b.h >= code.y + code.h - 10;
  };
  const add = m => {
    marks.push(m); paint();
    say.textContent = hidesCode(m) ? 'Door code hidden. Save the picture to keep your version.' : 'Nice. Save the picture or keep drawing.';
  };
  const point = e => {
    const r = canvas.getBoundingClientRect(), fit = (n, max) => Math.max(0, Math.min(max, n));
    return [fit((e.clientX - r.left) * W / r.width, W), fit((e.clientY - r.top) * H / r.height, H)];
  };

  canvas.onpointerdown = e => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = point(e); live = { tool, x, y, w: 0, h: 0 };
  };
  canvas.onpointermove = e => {
    if (!live) return;
    const [x, y] = point(e); live.w = x - live.x; live.h = y - live.y; paint();
  };
  canvas.onpointerup = () => { const m = live; live = null; if (m && Math.hypot(m.w, m.h) > 8) add(m); else paint(); };
  canvas.onpointercancel = () => { live = null; paint(); };

  demo.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) { tool = b.dataset.tool; demo.querySelectorAll('[data-tool]').forEach(t => press(t, t === b)); }
    if (b.dataset.do === 'undo') { say.textContent = marks.pop() ? 'Last change undone.' : 'Nothing left to undo.'; paint(); }
    if (b.dataset.do === 'show') add({ tool: ['arrow', 'box'].includes(tool) ? 'pixelate' : tool, ...code });
    if (b.dataset.do === 'save') canvas.toBlob(blob => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'snapclip-demo.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  };
  photo.onload = paint; photo.src = 'images/booking.webp';
}

// RefDrop: move the board, or reach through it to turn the cabin.
{
  const demo = $('#ref'), screen = $('.screen', demo), board = $('.board', demo), cabin = $('.cabin', demo), say = $('#ref-say');
  let view = 0, at = [0, 0];
  const turn = n => {
    view = Math.max(0, Math.min(8, n));
    const v = Math.round(view);
    cabin.style.backgroundPosition = `${v % 3 * 50}% ${Math.floor(v / 3) * 50}%`;
    cabin.setAttribute('aria-valuenow', v);
  };
  const drag = (el, begin) => {
    let move = null;
    el.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); move = begin(e); });
    el.addEventListener('pointermove', e => move?.(e));
    for (const end of ['pointerup', 'pointercancel']) el.addEventListener(end, () => move = null);
  };
  drag(cabin, e => { const x = e.clientX, from = view; return m => turn(from + (m.clientX - x) / screen.clientWidth * 16); });
  drag(board, e => {
    const [x, y] = at, s = screen.getBoundingClientRect(), b = board.getBoundingClientRect();
    const keep = (n, low, high) => Math.max(low, Math.min(high, n));
    return m => {
      at = [x + keep(m.clientX - e.clientX, s.left - b.left, s.right - b.right), y + keep(m.clientY - e.clientY, s.top - b.top, s.bottom - b.bottom)];
      board.style.transform = `translate(${at[0]}px,${at[1]}px)`;
    };
  });
  new ResizeObserver(() => { at = [0, 0]; board.style.transform = ''; }).observe(screen);
  cabin.onkeydown = e => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (step) { e.preventDefault(); turn(Math.round(view) + step); }
  };
  demo.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const on = demo.classList.toggle(b.dataset.do); press(b, on);
    if (b.dataset.do === 'through') say.textContent = on ? 'Now drag over the board. The cabin turns instead.' : 'Drag the board around.';
  };
}

// Ghost Notes: the same PC twice, once for you and once for viewers.
{
  const pine = (x, y, s, c) => `<path fill="${c}" d="M${x} ${y - 90 * s}l${26 * s} ${40 * s}h${-12 * s}l${24 * s} ${36 * s}h${-76 * s}l${24 * s} ${-36 * s}h${-12 * s}z"/>`;
  const row = (y, n, s, c, shift) => Array.from({ length: n }, (_, i) => pine(shift + i * 640 / n, y + i * 37 % 14, s * (0.85 + i * 7 % 5 / 12), c)).join('');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const source = [
    ['c', '// Send people back to the page they came from'], ['k', 'export async function ', 't', 'signIn(form) {'], ['k', '  const ', 't', 'user = ', 'k', 'await ', 't', 'check(form.email, form.code);'],
    ['k', '  if ', 't', '(!user) ', 'k', 'return ', 't', 'show(', 's', "'That code has expired.'", 't', ');'], [], ['k', '  const ', 't', 'next = form.next ?? ', 's', "'/home'", 't', ';'],
    ['t', '  session.start(user);'], ['t', '  location.assign(next);'], ['t', '}'], [], ['k', 'export function ', 't', 'signOut() {'], ['t', '  session.end();'], ['t', '  location.assign(', 's', "'/'", 't', ');'], ['t', '}']];
  const ink = { c: '#6f7899', k: '#c4a1ff', t: '#d7dcf0', s: '#8fdcb0' };
  const codeLines = source.map((l, i) => {
    let spans = '';
    for (let j = 0; j < l.length; j += 2) spans += `<tspan fill="${ink[l[j]]}">${esc(l[j + 1])}</tspan>`;
    return `<text x="150" y="${62 + i * 22}" fill="#4d5472" text-anchor="end">${i + 1}</text><text x="166" y="${62 + i * 22}">${spans}</text>`;
  }).join('');
  const programs = {
    game: { name: 'Pinewatch', tone: '#4ecb8d', lines: ['Key is under the east bridge', 'Save arrows for the bear', 'Feed the horse'], art: `
      <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#20386b"/><stop offset=".7" stop-color="#d98a6a"/></linearGradient>
      <radialGradient id="sun"><stop stop-color="#ffe2b0" stop-opacity=".7"/><stop offset="1" stop-color="#ffe2b0" stop-opacity="0"/></radialGradient>
      <linearGradient id="mist" x2="0" y2="1"><stop stop-color="#e9a58a" stop-opacity="0"/><stop offset="1" stop-color="#e9a58a" stop-opacity=".38"/></linearGradient>
      <radialGradient id="lamp"><stop stop-color="#ffc96b" stop-opacity=".55"/><stop offset="1" stop-color="#ffc96b" stop-opacity="0"/></radialGradient></defs>
      <path fill="url(#sky)" d="M0 0h640v400H0z"/><circle cx="215" cy="190" r="90" fill="url(#sun)"/><circle cx="215" cy="190" r="26" fill="#ffe9c4"/>
      <path fill="#4a4a78" d="M0 250l90-90 70 60 110-120 120 130 90-70 160 120v120H0z"/>
      <path fill="#383a66" d="M0 262l60-34 80 40 110-70 90 66 120-52 180 70v60H0z"/><path fill="url(#mist)" d="M0 170h640v120H0z"/>
      ${row(290, 13, .75, '#2c4260', 10)}${row(330, 10, 1.05, '#1d3045', -5)}
      <path fill="#132231" d="M0 315q200-30 640 5v80H0z"/>
      <path fill="#0c1622" d="M270 325v-38h80v38zM260 290l50-34 50 34z"/><circle cx="310" cy="308" r="62" fill="url(#lamp)"/><path fill="#ffc96b" d="M283 299h16v14h-16zM321 299h16v14h-16z"/>
      ${pine(60, 395, 1.9, '#0b151f')}${pine(585, 400, 2.1, '#0b151f')}
      <g><path fill="#0008" d="M22 22h150v12H22zM22 40h110v8H22z"/><path fill="#e5534b" d="M24 24h104v8H24z"/><path fill="#6fc3ff" d="M24 42h84v4H24z"/></g>
      <g fill="#0008" stroke="#fff6">${[0, 1, 2, 3, 4].map(i => `<path d="M${222 + i * 40} 352h34v34h-34z"/>`).join('')}</g>
      <g fill="none" stroke-linecap="round" stroke-width="3"><path stroke="#d9dde8" d="M231 378l16-17"/><path stroke="#b5804d" d="M271 377q14-3 15-17M271 377l15-17"/><path stroke="#ffb347" d="M319 380v-12"/><path stroke="#e5534b" d="M352 369h14v6h-14z"/></g><circle cx="319" cy="363" r="5" fill="#ffd27a"/>
      <text x="24" y="66" fill="#fff" font-size="12" font-family="system-ui">Day 14</text>` },
    code: { name: 'Code editor', tone: '#5aa9fa', lines: ['Fix the login on phones', 'Update the changelog', 'Test on a clean PC'], art: `
      <path fill="#191c29" d="M0 0h640v400H0z"/><path fill="#12141e" d="M0 0h640v30H0zM0 30h130v370H0z"/><path fill="#191c29" d="M130 6h110v24H130z"/>
      <g font-family="system-ui" font-size="11" fill="#9aa2c2">${['site', 'pages', 'sign-in.js', 'home.js', 'styles', 'readme.md'].map((n, i) => `<text x="${[16, 26, 36, 36, 26, 26][i]}" y="${56 + i * 22}"${i === 2 ? ' fill="#fff"' : ''}>${n}</text>`).join('')}<text x="146" y="21" fill="#fff">sign-in.js</text></g>
      <g font-family="Consolas,Menlo,monospace" font-size="11.5" xml:space="preserve">${codeLines}</g>
      <path fill="#0c5488" d="M0 382h640v18H0z"/>` },
    music: { name: 'Music maker', tone: '#a78bfa', lines: ['Kick is too loud in the drop', 'Bring the bass down 2 dB', 'Check it on headphones'], art: `
      <path fill="#23222e" d="M0 0h640v400H0z"/><path fill="#181720" d="M0 0h640v44H0z"/><path fill="#8df0c0" d="M22 13l18 9-18 9z"/><rect x="58" y="14" width="16" height="16" fill="#8a88a0"/><text x="92" y="27" fill="#d9d5ec" font-size="13" font-family="system-ui">140 bpm</text>
      ${[0, 1, 2, 3, 4, 5].map(r => `<rect x="20" y="${66 + r * 38}" width="82" height="26" rx="4" fill="#383648"/><text x="30" y="${83 + r * 38}" fill="#d9d5ec" font-size="12" font-family="system-ui">${['Kick', 'Clap', 'Hat', 'Keys', 'Bass', 'Vocal'][r]}</text>` + Array.from({ length: 16 }, (_, i) =>
        `<rect x="${116 + i * 31 + Math.floor(i / 4) * 5}" y="${66 + r * 38}" width="25" height="26" rx="4" fill="${['1000100010001000', '0000100000001000', '1010101010101011', '0010010000100100', '1000001000100000', '0000000100000001'][r][i] === '1' ? ['#f0b95b', '#f277b4', '#6fc3ff', '#8df0c0', '#a78bfa', '#f2706b'][r] : '#322f40'}"/>`).join('')).join('')}
      <path fill="#181720" d="M0 306h640v94H0z"/>${Array.from({ length: 78 }, (_, i) => { const h = 8 + Math.abs(Math.sin(i * .55) * Math.cos(i * .13)) * 62; return `<rect x="${20 + i * 7.7}" y="${353 - h / 2}" width="4" height="${h}" rx="2" fill="#a78bfa"/>`; }).join('')}` },
  };
  const demo = $('#ghost'), yours = $('#yours'), theirs = $('#theirs'), say = $('#ghost-say');
  const done = { game: [], code: [true], music: [] };
  let open = 'game', hidden = true;

  const note = (p, fresh) => `<div class="note${fresh ? ' new' : ''}" style="--tone:${p.tone}"><b>${p.name}</b>${p.lines.map((l, i) =>
    `<label><input type="checkbox" data-line="${i}"${done[open][i] ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const draw = fresh => {
    const p = programs[open], art = `<svg viewBox="0 0 640 400" role="img" aria-label="${p.name} open on a PC" preserveAspectRatio="xMidYMid slice">${p.art}</svg>`;
    yours.innerHTML = art + note(p, fresh);
    theirs.innerHTML = art + (hidden ? '' : note(p, true));
  };
  yours.onchange = e => {
    const i = e.target.dataset.line; done[open][i] = e.target.checked;
    const twin = $(`[data-line="${i}"]`, theirs); if (twin) twin.checked = e.target.checked;
  };
  demo.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.open) {
      open = b.dataset.open; demo.querySelectorAll('[data-open]').forEach(t => press(t, t === b)); draw(true);
      say.textContent = `${programs[open].name} opened, and its own note came with it.`;
    } else {
      hidden = !hidden; b.setAttribute('aria-checked', hidden); draw(false);
      say.textContent = hidden ? 'Your note is still up. Viewers can no longer see it.' : 'Now viewers can read your note too.';
    }
  };
  draw(false);
}

// Crowe: one command makes the channels, undo takes them away.
{
  const demo = $('#bot'), list = $('ul', demo), talk = $('.talk', demo), type = $('.type', demo), send = $('button', type);
  const channels = [['# welcome', 1], ['# rules'], ['# general'], ['# clips'], ['# level-ups', 1], ['# create-a-ticket', 1], ['# staff-chat'], ['# mod-logs', 1], ['# ticket-logs', 1], ['🔊 Lounge'], ['🔊 join to create', 1]];
  const command = '!deploy tickets modlogs welcome voicemaster levels', total = channels.filter(c => c[1]).length;
  const mira = text => `<div class="msg"><img src="images/mira.webp" alt="" width="40" height="40"><div><b>mira</b><div>${text}</div></div></div>`;
  const crowe = html => `<div class="msg bot"><img src="images/crowe.webp" alt="" width="40" height="40"><div><b>Crowe</b><span class="tag">App</span><div class="embed">${html}</div></div></div>`;
  const ready = on => { type.classList.toggle('empty', !on); $('span', type).textContent = on ? command : 'Message #general'; send.disabled = !on; };
  const show = n => { list.innerHTML = channels.filter(([, made]) => !made || n-- > 0).map(([name, made]) => `<li${made ? ' class="new"' : ''}>${name}</li>`).join(''); };
  const grow = n => {
    show(n);
    // Channels that are already there stay put, so only the newest one slides in.
    [...list.querySelectorAll('.new')].slice(0, -1).forEach(li => li.style.animation = 'none');
    if (n < total) setTimeout(grow, 170, n + 1);
    else talk.insertAdjacentHTML('beforeend', crowe(`Made ${total} channels and connected them.<button data-do="undo">Undo</button>`));
  };
  demo.onclick = e => {
    const what = e.target.closest('button')?.dataset.do;
    if (what === 'deploy') { ready(false); talk.innerHTML = mira(command); calm ? grow(total) : setTimeout(grow, 500, 1); }
    if (what === 'undo') { show(0); talk.innerHTML = crowe('Undone. Your own channels are untouched.'); ready(true); send.focus({ preventScroll: true }); }
  };
  show(0); ready(true); talk.innerHTML = mira('server is almost ready, it just needs channels');
}
