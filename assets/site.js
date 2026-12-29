// Lingua Franca: the branch questions, the lecture player, the free demo. No outside scripts.
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const D = JSON.parse($('#data').textContent), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wait = (ms) => new Promise(r => setTimeout(r, calm ? 0 : ms));
  const mood = (el, m) => el && el.setAttribute('data-mood', m);
  const keep = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } if (k === 'lf_exam' || k === 'lf_days') document.dispatchEvent(new Event('lf:reader')); },
    list(k) { const v = this.get(k); return Array.isArray(v) ? v : []; },          // a damaged value counts as empty
    thing(k) { const v = this.get(k); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; },
  };

  const top = $('.top'), burger = $('.burger');
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', top.classList.toggle('open')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { top.classList.remove('open'); burger.setAttribute('aria-expanded', false); burger.focus(); } });

  // A press is answered where the reader can see it: if `el` is not in the upper part of the screen, `from` is brought to the top.
  const show_ = (from, el = from) => { const r = el.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * .72) from.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
  // 2. The branch questions. A branch answered well comes into leaf, and stays so on this device.
  const lit = new Set(keep.list('lf_lit').filter(id => D.tries[id] && !D.tries[id].branch)), sheet = $('#try'), all = D.branches.length;
  const paint = () => {
    $$('.br').forEach(b => b.classList.toggle('lit', lit.has(b.dataset.b)));
    $$('.tag').forEach(t => t.classList.toggle('done', lit.has(t.dataset.try)));
    const c = $('#count'); if (c) c.textContent = lit.size === all ? 'All eight' : `${lit.size} of ${all}`;
  };
  const shuffle = (n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const turns = new Map();       // the dialog and the question on the home page each run on their own
  const openTry = async (id, box = sheet) => {
    const t = D.tries[id], me = (turns.get(box) || 0) + 1, face = $('.guide', box), opts = $('.opts', box), says = $('.says', box), after = $('.after', box);
    turns.set(box, me);
    $('blockquote', box).textContent = t.quote; if (id !== box.dataset.first) $('.src', box).textContent = t.src; $('.q', box).textContent = t.q;
    says.textContent = D.lines.think; after.hidden = true; opts.textContent = ''; mood(face, 'think');
    let done = false, tried = false;
    const btns = shuffle(t.options.length).map(i => {
      const b = document.createElement('button');
      b.className = 'opt'; b.type = 'button'; b.disabled = true; b.textContent = t.options[i]; opts.append(b);
      b.addEventListener('click', () => {
        if (done || b.getAttribute('aria-disabled') === 'true') return;
        const note = document.createElement('small'); tried = true;
        if (i === t.answer) {
          done = true; note.textContent = 'Correct'; b.classList.add('yes'); btns.forEach(x => { x.disabled = true; x.classList.add('in'); });
          mood(face, 'pleased'); says.textContent = D.lines.right;
          if (!t.branch) { lit.add(id); keep.set('lf_lit', [...lit]); paint(); }      // a day's own question lights no branch
          const n = !t.branch && D.branches.find(x => !lit.has(x.id)), nb = $('.next', box), watch = $('.watch', box);
          $('.why', box).textContent = t.why; after.hidden = false; nb.hidden = !n; watch.href = '/library/#' + (t.branch || id);
          if (n) { nb.textContent = 'Next concept: ' + n.short; nb.onclick = () => { openTry(n.id, box); if (box !== sheet) box.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }; }
          (n ? nb : watch).focus({ preventScroll: true });
          requestAnimationFrame(() => after.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }));       // after the answer's own label has moved things down
        } else {
          note.textContent = i === t.trap ? 'The rote answer' : 'Not this one'; b.classList.add('no'); b.setAttribute('aria-disabled', 'true');
          mood(face, 'kind'); says.textContent = i === t.trap ? D.lines.parrot : D.lines.miss;
        }
        b.append(note);
      });
      return b;
    });
    if (box === sheet) { if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
    for (const b of btns) { await wait(850); if (me !== turns.get(box) || done) return; b.classList.add('in'); b.disabled = false; }   // one by one, at an exam's pace
    if (!tried) { mood(face, 'explain'); says.textContent = D.lines.ready; }
  };
  $$('[data-try]').forEach(b => b.addEventListener('click', () => openTry(b.dataset.try)));
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x, a[data-free]')) d.close(); }));
  sheet.addEventListener('close', () => turns.set(sheet, (turns.get(sheet) || 0) + 1));
  const here = $('#here');        // starts by itself once it is properly on screen
  if (here) { const w = new IntersectionObserver(([e]) => { if (e.isIntersecting) { w.disconnect(); openTry(here.dataset.first, here); } }, { rootMargin: '0px 0px -40% 0px' }); w.observe(here); }
  paint();

  // 3. Lectures play only after a click, from YouTube's no-cookie address
  const film = $('#film');
  const frame = (id, title) => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`; f.title = title; f.allow = 'autoplay; encrypted-media; fullscreen'; f.allowFullscreen = true;
    return f;
  };
  document.addEventListener('click', e => {
    const v = e.target.closest('[data-yt]'); if (!v) return;
    if (v.classList.contains('video')) { const s = document.createElement('div'); s.className = 'video'; s.tabIndex = -1; s.append(frame(v.dataset.yt, v.dataset.title)); v.replaceWith(s); s.focus({ preventScroll: true }); return; }      // focus stays on the player
    $('.t', film).textContent = v.dataset.title;
    $('.video', film).replaceChildren(frame(v.dataset.yt, v.dataset.title)); film.showModal();
  });
  film.addEventListener('close', () => $('.video', film).replaceChildren());

  // The free lectures: all of them, or one branch
  const shelf = $('#shelf');
  if (shelf) {
    const books = $$('.book', shelf), chips = $$('[data-f]', shelf), names = chips.map(c => c.textContent); let branch = '';
    const show = () => {
      let n = 0; books.forEach(b => { const ok = !branch || b.dataset.b === branch; b.hidden = !ok; n += ok; });
      chips.forEach((c, i) => { const k = books.filter(b => !c.dataset.f || b.dataset.b === c.dataset.f).length; c.textContent = `${names[i]} (${k})`; c.disabled = !k; c.setAttribute('aria-pressed', c.dataset.f === branch); });
      $('#found').textContent = `${n} lecture${n > 1 ? 's' : ''}`;
    };
    const fromHash = () => { const h = location.hash.slice(1); if (chips.some(c => c.dataset.f && c.dataset.f === h)) { branch = h; show(); land(h); return true; } };
    // a branch link from another page lands on the shelf; the page's own mark does it without this script, but the list is redrawn after that
    const land = (h) => { const go = () => { if (scrollY < 60) document.getElementById(h).scrollIntoView({ block: 'start', behavior: 'auto' }); }; /* never pulls back a reader who has already moved */ if (document.readyState === 'complete') go(); else addEventListener('load', () => setTimeout(go, 60), { once: true }); };
    chips.forEach(c => c.addEventListener('click', () => { branch = c.dataset.f; show(); const first = books.find(b => !b.hidden); if (first) show_($('#found').parentElement, first); }));
    addEventListener('hashchange', fromHash);
    if (!fromHash()) show();
  }

  // The home page: go straight to one syllabus, or look at a few lines of each
  const go = $('.go'), last = keep.thing('lf_exam');
  if (go) {
    const pick = $('select', go), tabs = $$('[role=tab]');
    if (last && last.path && [...pick.options].some(o => o.value === last.path)) pick.value = last.path;
    // a choice with no week of its own (grammar only) is named by its line in D.maps
    const named = () => { const w = $$('ol.week').find(x => x.dataset.x === pick.value), exam = w ? w.dataset.exam : Object.keys(D.maps).find(k => D.maps[k] === pick.value); if (exam) keep.set('lf_exam', { exam, path: pick.value }); };
    go.addEventListener('submit', e => { e.preventDefault(); named(); location.href = pick.value; });
    // the seven free days on this page follow the exam too
    const weeks = $$('ol.week'), weekFor = (path) => { const k = weeks.some(w => w.dataset.x === path) ? path : ''; weeks.forEach(w => { w.hidden = w.dataset.x !== k; }); };
    if (last && last.path) weekFor(last.path);
    pick.addEventListener('change', () => { named(); weekFor(pick.value); });
    const turnTo = (i, focus) => tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; $('#p' + k).hidden = k !== i; if (k === i && focus) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'nearest', inline: 'center' }); } });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { pick.selectedIndex = i; pick.dispatchEvent(new Event('change')); });
      t.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); turnTo((i + d + tabs.length) % tabs.length, true); } });
    });
    pick.addEventListener('change', () => turnTo(pick.selectedIndex)); turnTo(pick.selectedIndex);
    const loose = $$('.picker [data-k]'), read = () => new Set(keep.list('lf_map'));
    const sync = () => { const t = read(); loose.forEach(x => { x.checked = t.has(x.dataset.k); }); };
    loose.forEach(x => x.addEventListener('change', () => { const t = read(); t[x.checked ? 'add' : 'delete'](x.dataset.k); keep.set('lf_map', [...t]); sync(); }));
    addEventListener('pageshow', sync); sync();
  }

  // 4. The study maps. Ticks live in this browser; a line two exams share is ticked on both maps.
  const map = $('[data-map]');
  if (map) {
    if (!keep.thing('lf_exam')) keep.set('lf_exam', { exam: map.dataset.map, path: location.pathname });          // a look at another exam's map does not change the exam the reader chose
    const ticks = new Set(keep.list('lf_map')), boxes = $$('[data-k]', map), parts = $$('.part', map), names = Object.fromEntries(D.branches.map(x => [x.id, x.short]));
    const total = new Set(boxes.map(x => x.dataset.k)).size, share = (list) => list.length ? list.filter(x => x.checked).length / list.length : 0;
    const draw = () => {
      boxes.forEach(x => { x.checked = ticks.has(x.dataset.k); });
      const n = new Set(boxes.filter(x => x.checked).map(x => x.dataset.k)).size, full = [];
      $$('.cnt').forEach(x => { x.textContent = n; });
      parts.forEach(p => { const q = $$('[data-k]', p), d = q.filter(x => x.checked).length; $('.pc', p).textContent = d; $('i', p).style.setProperty('--w', d / q.length * 100 + '%'); });
      $$('.mini .br', map).forEach(br => {          // the branch grows leaf by leaf
        const q = parts.filter(p => p.dataset.b === br.dataset.b).flatMap(p => $$('[data-k]', p)), leaves = $$('.lv use', br), s = share(q);
        br.classList.toggle('off', !q.length); leaves.forEach((u, i) => u.classList.toggle('lf-on', i < Math.ceil(s * leaves.length)));
        if (s === 1) full.push(names[br.dataset.b]);
      });
      $('.grown', map).textContent = full.length ? `In full leaf: ${full.join(', ')}.` : '';
      $('.alldone', map).hidden = n < total;
      const li = $$('.part li', map).find(x => !$('input', x).checked && $('.lec', x)), lec = li && $('.lec', li);
      $('.nextup', map).hidden = !lec;
      $$('.play1').forEach(x => { x.hidden = !lec; if (lec) { x.textContent = x.closest('.mapbar') ? 'Next lecture' : lec.dataset.title; x.dataset.yt = lec.dataset.yt; x.dataset.title = lec.dataset.title; } });
    };
    boxes.forEach(x => x.addEventListener('change', () => { ticks[x.checked ? 'add' : 'delete'](x.dataset.k); keep.set('lf_map', [...ticks]); draw(); }));
    $('.clear', map).addEventListener('click', e => {
      const x = e.currentTarget;
      if (!x.dataset.sure) { x.dataset.sure = '1'; x.textContent = 'Clear this map? Press again'; setTimeout(() => { delete x.dataset.sure; x.textContent = 'Clear my ticks'; }, 4000); return; }
      boxes.forEach(y => ticks.delete(y.dataset.k)); keep.set('lf_map', [...ticks]); delete x.dataset.sure; x.textContent = 'Clear my ticks'; draw();
    });
    draw();
    if (matchMedia('(max-width:860px)').matches) { const first = parts.find(p => $$('[data-k]', p).some(x => !x.checked)) || parts[0]; parts.forEach(p => { p.open = p === first; }); }   // a long syllabus folds on a phone
    addEventListener('pageshow', () => { ticks.clear(); keep.list('lf_map').forEach(k => ticks.add(k)); draw(); });
    // the bar at the foot of a phone shows only while the map itself is on screen
    const bar = $('.mapbar'); new IntersectionObserver(([e]) => bar.classList.toggle('show', e.isIntersecting), { rootMargin: '-40% 0px -20% 0px' }).observe(map);
  }

  // 6. The demo tests. Practice mode: one question at a time, one attempt each, the reasons after every answer.
  //    Exam mode: the whole test against one clock, a palette to move about, answers open to change until the test is submitted.
  const test = $('#test');
  if (test) {
    const data = JSON.parse($('#testdata').textContent), Q = data.questions, run = $('.trun', test), ex = $('.texam', test), end = $('.tend', test), start = $('.tstart', test);
    const opts = $('.opts', run), after = $('.after', run), face = $('.guide', run), says = $('.says', run), clock = $('.tclock', run), next = $('.tnext', run);
    const secs = +test.dataset.secs, marks = +test.dataset.marks, minus = +test.dataset.minus, ABCD = 'ABCD', el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
    // ⟦ and ⟧ stand round a title in italics. put() writes such a text into an element, plain() takes the signs off.
    const plain = (t) => t.replace(/[⟦⟧]/g, ''), put = (e, t) => { t.split(/⟦([^⟧]*)⟧/).forEach((x, n) => { if (x) e.append(n % 2 ? el('em', x) : x); }); return e; };
    let i = 0, turn = 0, t0 = 0, timer = 0, got = [], mode = 'practice';
    $('.tall', test).hidden = true; start.hidden = false;
    const into = (box, head) => { head.focus({ preventScroll: true }); box.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
    // what a question rests on, for the student; the flags of our own checks and the line-by-line sources show in the draft only
    const refText = (q) => (q.refs || []).map(r => `${data.books[r.book] || r.book}, PDF page${r.pages.length > 1 ? 's' : ''} ${r.pages.join(', ')}`).join('; ');
    const checkText = (q) => (q.flags || []).length ? `[Sir, please look at these points from our checks. ${q.flags.map(f => f.replace(/\.$/, '')).join('. ')}.]` : '';
    const srcList = (ul, q) => { ul.textContent = ''; (q.sources || []).forEach(s => { const li = el('li'); li.append(el('b', `${s.supports}: `), `“${s.quote}” `, el('span', `${data.books[s.book] || s.book}, page ${s.page}`)); ul.append(li); }); };
    // a reader's flag on a question: "look at this one again". Kept in this browser; the result lists the flagged ones to copy.
    const flagged = new Set(keep.list('lf_flags'));
    const drawFlag = (b, q) => { const on = flagged.has(q.id); b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? 'Flagged for review' : 'Flag this question'; };
    const turnFlag = (b, q) => { flagged[flagged.has(q.id) ? 'delete' : 'add'](q.id); keep.set('lf_flags', [...flagged]); drawFlag(b, q); };
    // the reasons for one question, for the review at the end
    const explain = (q, mine) => {
      const f = document.createDocumentFragment(), ul = el('ul', '', 'whynot');
      if (!q.why) return f;          // Dr. Sharma's own tests have the right answer marked and no reasons
      if (q.mixup) f.append(el('p', `The mix-up this question tests: ${q.mixup}.`, 'tmix'));
      q.options.forEach((o, n) => { if (n !== q.answer) { const li = el('li'); li.append(el('b', ABCD[n] + '. '), q.wrong[n]); if (q.traps && q.traps[n]) li.append(el('span', `The slip: ${q.traps[n]}.`)); if (n === mine) li.className = 'mine'; ul.append(li); } });
      f.append(el('h4', 'Why this is the answer'), el('p', q.why), el('h4', 'Why not the others'), ul);
      if (q.bloom) f.append(el('p', `Level of thinking: ${q.bloom}. ${q.does || ''}`, 'tref'));
      if ((q.refs || []).length) f.append(el('p', `Reference: ${refText(q)}`, 'tref'));
      if (checkText(q)) f.append(el('p', checkText(q), 'ph'));
      if ((q.sources || []).length) { const d = el('details', '', 'tsrc'), u = el('ul'); d.append(el('summary', 'The book sentence behind each fact (draft only)'), u); srcList(u, q); f.append(d); }
      return f;
    };

    // ---- practice mode
    const show = async () => {
      const q = Q[i], me = ++turn; let done = false;
      $('.tnum', run).textContent = `Question ${i + 1} of ${Q.length}`; $('.tline', run).textContent = q.line; $('.tlevel', run).textContent = q.bloom || ''; $('.tlevel', run).hidden = !q.bloom; $('.tstem', run).textContent = ''; put($('.tstem', run), q.text); drawFlag($('.flagb', run), q);
      says.textContent = 'Read the question. The options follow one by one.'; after.hidden = true; opts.textContent = ''; mood(face, 'think');
      t0 = performance.now(); clearInterval(timer);
      const draw = () => { const s = (performance.now() - t0) / 1000; clock.style.setProperty('--w', Math.min(100, s / secs * 100) + '%'); clock.classList.toggle('over', s > secs); $('.tpace', run).textContent = s > secs ? `Past ${secs} seconds` : `${secs} seconds a question`; };
      draw(); timer = setInterval(draw, 500);
      const btns = q.options.map((o, k) => {
        const b = el('button', '', 'opt'); b.type = 'button'; b.disabled = true; b.append(el('b', ABCD[k] + '. ')); put(b, o); opts.append(b);
        b.addEventListener('click', () => {
          if (done) return; done = true; clearInterval(timer);
          const right = k === q.answer; got[i] = { right, pick: k, secs: (performance.now() - t0) / 1000, line: q.line };
          btns.forEach((x, n) => { x.disabled = true; x.classList.add('in'); if (n === q.answer) { x.classList.add('yes'); x.append(el('small', right ? 'Correct' : 'The answer')); } });
          if (!right) { b.classList.add('no'); b.append(el('small', 'Your answer')); }
          mood(face, right ? 'pleased' : 'kind'); says.textContent = right ? 'Correct.' : q.why ? 'Not this one. The reasons are below.' : `Not this one. The answer is ${ABCD[q.answer]}.`;
          if (q.why) $('.why', run).textContent = q.why;
          const mix = $('.tmix', run); if (mix) { mix.hidden = !q.mixup; mix.textContent = q.mixup ? `The mix-up this question tests: ${q.mixup}.` : ''; }
          const wl = $('.whynot', run); if (wl) wl.textContent = '';
          if (q.why) q.options.forEach((o2, n) => { if (n !== q.answer) { const li = el('li'); li.append(el('b', ABCD[n] + '. '), q.wrong[n]); if (q.traps && q.traps[n]) li.append(el('span', `The slip: ${q.traps[n]}.`)); if (n === k) li.className = 'mine'; wl.append(li); } });
          $('.tref', run).textContent = (q.refs || []).length ? `Reference: ${refText(q)}` : '';
          const tf = $('.tflags', run); if (tf) { tf.hidden = !checkText(q); tf.textContent = checkText(q); }
          const src = $('.tsrc ul', run);
          if (src) { srcList(src, q); $('.tsrc', run).open = false; $('.tsrc', run).hidden = !(q.sources || []).length; }
          next.textContent = i < Q.length - 1 ? 'Next question' : 'See my result'; after.hidden = false;
          says.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); next.focus({ preventScroll: true });
        });
        return b;
      });
      for (const b of btns) { await wait(450); if (me !== turn || done) return; b.classList.add('in'); b.disabled = false; }
      says.textContent = 'Choose one. You have one attempt, as in the exam.';
    };

    // ---- exam mode
    const X = { num: $('.xnum', ex), line: $('.tline', ex), clock: $('.xclock', ex), stem: $('.tstem', ex), says: $('.says', ex), opts: $('.opts', ex), pal: $('.pal', ex), mark: $('.xmark', ex), sure: $('.xsure', ex), live: $('.xlive', ex), prev: $('.xprev', ex), next: $('.xnext', ex) };
    let pick = [], marked = [], opened = [], spent = [], left = 0, tick = 0, lastT = 0, hold = false, running = false, told = false;
    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const yours = () => { X.says.textContent = pick[i] == null ? 'Choose one. You may change it until you submit.' : `Your answer: ${ABCD[pick[i]]}. You may change it until you submit.`; X.next.textContent = (pick[i] == null ? 'Skip' : 'Save') + (i < Q.length - 1 ? ' and next' : ''); };
    const palette = () => { const done = pick.filter(v => v != null).length, mk = marked.filter(Boolean).length; $('.xcount', ex).textContent = `Answered ${done} of ${Q.length}${mk ? `, ${mk} marked` : ''}`; $$('button', X.pal).forEach((b, n) => {
      const a = pick[n] != null;
      b.className = [n === i ? 'cur' : '', a ? 'ans' : opened[n] ? 'not' : '', marked[n] ? 'mk' : ''].filter(Boolean).join(' ');
      b.setAttribute('aria-label', `Question ${n + 1}, ${a ? 'answered' : opened[n] ? 'opened, not answered' : 'not opened'}${marked[n] ? ', marked for review' : ''}`);
      if (n === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }); };
    const xshow = async (n, move = true) => {
      i = n; const q = Q[i], me = ++turn, first = !opened[i]; opened[i] = true; hold = first && !calm;      // the clock waits while the options of a new question appear
      X.num.textContent = `Question ${i + 1} of ${Q.length}`; X.line.textContent = q.line; $('.tlevel', ex).textContent = q.bloom || ''; $('.tlevel', ex).hidden = !q.bloom; X.stem.textContent = ''; put(X.stem, q.text); X.opts.textContent = ''; X.sure.hidden = true; drawFlag($('.flagb', ex), q);
      X.mark.setAttribute('aria-pressed', !!marked[i]); X.mark.textContent = marked[i] ? 'Marked for review' : 'Mark for review';
      X.prev.disabled = i === 0; X.next.textContent = i < Q.length - 1 ? 'Skip and next' : 'Skip';
      const btns = q.options.map((o, k) => {
        const b = el('button', '', 'opt'); b.type = 'button'; b.setAttribute('aria-pressed', pick[i] === k); b.append(el('b', ABCD[k] + '. ')); put(b, o); if (pick[i] === k) b.classList.add('sel');
        b.addEventListener('click', () => { pick[i] = k; btns.forEach((x, m) => { x.classList.toggle('sel', m === k); x.setAttribute('aria-pressed', m === k); }); yours(); palette(); });
        X.opts.append(b); return b;
      });
      palette(); if (move) into(ex, X.num);
      if (first) { btns.forEach(b => { b.disabled = true; }); X.says.textContent = 'Read the question. The options follow one by one.'; for (const b of btns) { await wait(450); if (me !== turn || !running) return; b.classList.add('in'); b.disabled = false; } hold = false; }
      else btns.forEach(b => b.classList.add('in'));
      yours();
    };
    const xtick = () => {
      const now = performance.now(), dt = (now - lastT) / 1000; lastT = now; if (hold || !running) return;
      left -= dt; spent[i] = (spent[i] || 0) + dt;
      if (left <= 0) { left = 0; X.clock.firstChild.textContent = '0:00'; return xsubmit(true); }
      X.clock.firstChild.textContent = mmss(Math.ceil(left)); X.clock.classList.toggle('low', left <= 60);
      if (left <= 60 && !told) { told = true; X.live.textContent = 'One minute left.'; }
    };
    const leave = (e) => { e.preventDefault(); e.returnValue = ''; };           // a test in hand is not lost to a stray tap on a link
    const xsubmit = (timeup) => {
      running = false; clearInterval(tick); removeEventListener('beforeunload', leave);
      got = Q.map((q, n) => ({ right: pick[n] == null ? null : pick[n] === q.answer, pick: pick[n] == null ? null : pick[n], secs: spent[n] || 0, line: q.line }));
      finish(timeup);
    };
    X.prev.addEventListener('click', () => { if (i > 0) xshow(i - 1); });
    X.next.addEventListener('click', () => { if (i < Q.length - 1) xshow(i + 1); else { X.says.textContent = 'That was the last question. Open any question from the list, or submit the test.'; $('.xsubmit', ex).focus(); } });
    X.mark.addEventListener('click', () => { marked[i] = !marked[i]; X.mark.setAttribute('aria-pressed', marked[i]); X.mark.textContent = marked[i] ? 'Marked for review' : 'Mark for review'; palette(); });
    $('.xclear', ex).addEventListener('click', () => { pick[i] = null; $$('.opt', X.opts).forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', false); }); yours(); palette(); });
    $('.xsubmit', ex).addEventListener('click', () => {
      const a = pick.filter(p => p != null).length, none = Q.length - a, m = marked.filter(Boolean).length;
      $('.xsuretext', ex).textContent = `You have answered ${a} of ${Q.length}.${none ? ` ${none} ${none === 1 ? 'is' : 'are'} left without an answer.` : ''}${m ? ` ${m} ${m === 1 ? 'is' : 'are'} marked for review.` : ''} Submit now?`;
      X.sure.hidden = false; $('.xyes', ex).focus();
    });
    $('.flagb', ex).addEventListener('click', e => turnFlag(e.currentTarget, Q[i])); $('.flagb', run).addEventListener('click', e => turnFlag(e.currentTarget, Q[i]));
    $('.xno', ex).addEventListener('click', () => { X.sure.hidden = true; $('.xsubmit', ex).focus(); });
    $('.xyes', ex).addEventListener('click', () => xsubmit(false));

    // ---- the result, for both modes
    const finish = (timeup) => {
      clearInterval(timer); run.hidden = true; ex.hidden = true; end.hidden = false;
      const r = got.filter(g => g.right === true).length, w = got.filter(g => g.right === false).length, none = got.length - r - w, total = r * marks - w * minus, all = Math.min(got.reduce((a, g) => a + g.secs, 0), mode === 'exam' ? Q.length * secs : Infinity);
      $('.big', end).textContent = `${r} of ${got.length}`;
      $('.tmarks', end).textContent = `${test.hasAttribute('data-rpsc') ? (Math.round(total * 10) / 10).toFixed(1).replace('.0', '') : +total.toFixed(2)} of ${got.length * marks} marks${test.hasAttribute('data-rpsc') ? ' as RPSC would mark it' : ''}: ${marks} for a right answer, ${test.hasAttribute('data-rpsc') ? 'one third cut' : minus ? `${minus} cut` : 'no cut'} for a wrong one${none ? ', nothing for one not answered' : ''}.`;
      const tc = $('.tcount', end); tc.hidden = mode !== 'exam'; tc.textContent = `${r} right, ${w} wrong, ${none} not answered.${timeup ? ' The time ran out, so the test was submitted for you.' : ''}`;
      $('.ttime', end).textContent = mode === 'exam' ? `You used ${mmss(Math.round(all))} of the ${Math.round(Q.length * secs / 60)} minutes.` : `You took ${Math.round(all / got.length)} seconds a question on average. ${test.dataset.pace}`;
      const tl = $('.tlines', end); tl.textContent = '';
      [...new Set(got.map(g => g.line))].forEach(l => { const a = got.filter(g => g.line === l), ok = a.filter(g => g.right === true).length, li = el('li', '', ok === a.length ? 'ok' : 'redo'); li.append(el('b', l), el('span', `${ok} of ${a.length}`), el('i', ok === a.length ? 'Sound' : 'Revise this topic')); tl.append(li); });
      tl.previousElementSibling.hidden = tl.hidden = tl.children.length < 2;          // a test on one topic has nothing to compare
      const lv = $('.tlev', end); lv.textContent = '';
      ['Remembering', 'Understanding', 'Applying', 'Analysing'].forEach(l => { const a = got.filter((g, n) => Q[n].bloom === l), ok = a.filter(g => g.right === true).length; if (!a.length) return; const li = el('li', '', ok === a.length ? 'ok' : 'redo'); li.append(el('b', l), el('span', `${ok} of ${a.length}`), el('i', ok === a.length ? 'Sound' : 'Practise this kind')); lv.append(li); });
      lv.previousElementSibling.hidden = lv.hidden = !lv.children.length;
      const fbox = $('.flagged', end), flist = () => Q.map((q, n) => flagged.has(q.id) ? `Question ${n + 1} (${q.id})` : '').filter(Boolean);
      const drawFlagged = () => { const f = flist(), ul = $('ul', fbox); fbox.hidden = !f.length; ul.textContent = ''; f.forEach(t => ul.append(el('li', t))); $('.fdone', fbox).textContent = ''; };
      $('.fcopy', fbox).onclick = async () => { const text = `Lingua Franca, demo test ${test.dataset.set}. Flagged for review: ${flist().join(', ')}.`; try { await navigator.clipboard.writeText(text); $('.fdone', fbox).textContent = 'Copied.'; } catch { $('.fdone', fbox).textContent = text; } };
      const rev = $('.rev', end); rev.textContent = '';
      Q.forEach((q, n) => {
        const g = got[n], state = g.right === true ? 'Right' : g.right === false ? 'Wrong' : 'Left', d = el('details', '', 'rv ' + state.toLowerCase()), s = el('summary'), body = el('div', '', 'rvb'), ol = el('ol', '', 'abc');
        s.append(el('b', `${n + 1}. ${state === 'Left' ? 'Not answered' : state}`), el('span', plain(q.text).replace(/\s+/g, ' '))); d.append(s);
        q.options.forEach((o, k) => { const li = put(el('li'), o); if (k === q.answer) li.append(el('small', g.pick === k ? 'The answer, and yours' : 'The answer', 'ya')); else if (k === g.pick) li.append(el('small', 'Your answer', 'yn')); ol.append(li); });
        body.append(put(el('p', '', 'tstem'), q.text), ol, explain(q, g.pick)); if (mode === 'exam') body.append(el('p', `Time on this question: ${Math.round(g.secs)} seconds.`, 'small'));
        const fb = el('button', '', 'flagb'); fb.type = 'button'; fb.append(el('span')); fb.insertAdjacentHTML('afterbegin', $('.flagb svg', ex).outerHTML); drawFlag(fb, q); fb.addEventListener('click', () => { turnFlag(fb, q); drawFlagged(); }); body.append(fb);
        d.append(body); rev.append(d);
      });
      drawFlagged();
      keep.set('lf_tests', { ...(keep.thing('lf_tests') || {}), [test.dataset.set]: { r, n: got.length, mode } });
      mood($('.guide', end), r >= got.length * .7 ? 'pleased' : 'explain');
      into(end, $('h2', end));
    };
    const begin = (m) => {
      mode = m; i = 0; got = []; start.hidden = true; end.hidden = true; run.hidden = m !== 'practice'; ex.hidden = m !== 'exam';
      if (m === 'practice') { show(); into(run, $('.tnum', run)); return; }
      pick = []; marked = []; opened = []; spent = []; told = false; left = Q.length * secs; X.live.textContent = ''; X.clock.classList.remove('low'); X.clock.firstChild.textContent = mmss(left);
      X.pal.textContent = ''; Q.forEach((q, n) => { const li = el('li'), b = el('button', String(n + 1)); b.type = 'button'; b.addEventListener('click', () => xshow(n)); li.append(b); X.pal.append(li); });
      ex.style.setProperty('--hd', top.offsetHeight + 'px'); running = true; lastT = performance.now(); clearInterval(tick); tick = setInterval(xtick, 250); addEventListener('beforeunload', leave);
      xshow(0);
    };
    $('#tgo').addEventListener('click', () => begin('practice')); $('#tgox').addEventListener('click', () => begin('exam')); $('.tagain', end).addEventListener('click', () => begin(mode));
    next.addEventListener('click', () => { if (++i < Q.length) { show(); into(run, $('.tnum', run)); } else finish(); });
    const want = new URLSearchParams(location.search).get('mode');           // a card of the test series page says which mode was asked for
    if (want === 'exam' || want === 'practice') { const b = $(want === 'exam' ? '#tgox' : '#tgo'); b.closest('div').classList.add('want'); addEventListener('load', () => { if (scrollY < 60) { start.scrollIntoView({ block: 'center', behavior: 'auto' }); b.focus({ preventScroll: true }); } }, { once: true }); }
  }

  // 8. The results page: one exam, or the top 10 ranks of all, at a time.
  const rpick = $('.rpick');
  if (rpick) {
    const cards = $$('.rcard'), btns = $$('button', rpick);
    btns.forEach(b => b.addEventListener('click', () => {
      const f = b.dataset.rf; let n = 0;
      cards.forEach(c => { const on = !f || c.dataset.band === f || c.closest('.rexam').dataset.x === f; c.hidden = !on; n += on; });
      $$('.rexam').forEach(x => { x.hidden = !$('.rcard:not([hidden])', x); });
      btns.forEach(x => x.setAttribute('aria-pressed', x === b)); $('#rfound').textContent = `${n} selection${n > 1 ? 's' : ''}`;
      const first = cards.find(c => !c.hidden); if (first) show_(rpick.closest('.rlay'), first);
    }));
  }

  // 7. The test series page: the exam chosen once shows the tests made for it; a free test shows the last score from this browser.
  const portal = $('#portal');
  if (portal) {
    const exam = $('#pexam'), shelves = $$('.xcard', portal), jump = $('#pjump'), without = $('#without'), found = $('#pfound'), tomap = $('#ptomap'), scores = keep.thing('lf_tests') || {};
    $$('.drows li', portal).forEach(c => { const s = scores[c.dataset.set], p = $('.last', c); if (s && Number.isFinite(s.r) && Number.isFinite(s.n)) { p.hidden = false; p.textContent = `Last score: ${s.r} of ${s.n}`; } });
    const show = () => {
      const o = exam.selectedOptions[0]; let tests = 0;
      shelves.forEach(x => { const on = !exam.value || x.dataset.x === exam.value; x.hidden = !on; if (on) tests += +x.dataset.n; });
      if (found) { found.hidden = !tests; found.textContent = `${tests} test${tests > 1 ? 's' : ''}${exam.value ? ` for ${o.text}` : ''}`; }
      if (without) without.hidden = !!exam.value;
      $$('button', jump).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === exam.value));
      const none = $('#noseries');          // an exam without a test series says so, and points to the tests inside its course
      if (none) {
        none.hidden = tests > 0; none.textContent = tests ? '' : `There is no test series for ${o.text} yet.`; const x = !tests && D.sell[o.dataset.path];
        if (x && x.main && x.main.page) { const a = document.createElement('a'); a.href = x.main.page + '#tests'; a.textContent = `See the tests inside the ${x.exam} course`; none.append(' ', a); }
      }
      if (tomap) { tomap.hidden = !exam.value; if (exam.value) { tomap.href = o.dataset.path; tomap.textContent = /english-grammar/.test(o.dataset.path) ? 'Open the grammar topics' : `Open the ${o.text} syllabus`; } }
    };
    exam.addEventListener('change', () => { const o = exam.selectedOptions[0]; if (exam.value) keep.set('lf_exam', { exam: o.dataset.exam, path: o.dataset.path }); show(); });
    jump.hidden = false; jump.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { exam.value = b.dataset.v; exam.dispatchEvent(new Event('change')); } });          // the same choice as the list above, as buttons, where there is room
    const e = keep.thing('lf_exam'), o = e && [...exam.options].find(x => x.dataset.path === e.path); if (o) exam.value = o.value; show();
    // A link to the demo tests opens the reader's own exam, or the exam the link names (#free-2); the saved exam stays as it is
    const toDemo = (hash) => {
      const cards = shelves.filter(x => 'demo' in x.dataset), card = cards.find(x => '#' + x.id === hash) || cards.find(x => x.dataset.x === exam.value);
      if (card) { exam.value = card.dataset.x; show(); }
      if (cards.length) (card || $('#portal')).scrollIntoView({ block: 'start' });          // no exam chosen yet: all of them stay on the page
    };
    $$('a[href="#free"],a[href="/test-series/#free"]').forEach(x => x.addEventListener('click', ev => { ev.preventDefault(); toDemo('#free'); }));
    if (/^#free(-\d+)?$/.test(location.hash)) { toDemo(location.hash); addEventListener('load', () => setTimeout(() => toDemo(location.hash), 0), { once: true }); }          // again after the load: the browser's own jump to #free comes late, and passes the message when the exam has no demo test
  }

  // 5. The free demo. Day one is open to everyone; signing up opens the rest, a day at a time.
  const mine = keep.thing('lf_exam');
  // The form's list starts on the exam of the page, else on the reader's own, else "Not decided yet". It saves nothing, and a list
  // the reader has changed by hand is left as it is.
  const ownExams = $('[data-map]') && D.sell[location.pathname] ? Object.keys(D.maps).filter(k => D.maps[k] === location.pathname) : [];
  const settle = () => {
    const e = keep.thing('lf_exam'), want = ownExams.length ? (e && ownExams.includes(e.exam) ? e.exam : ownExams[0]) : e ? e.exam : 'Not decided yet';
    $$('form.sign select').forEach(x => { if (!x.dataset.hand && [...x.options].some(o => o.value === want)) x.value = want; });
  };
  $$('form.sign select').forEach(x => x.addEventListener('change', () => { $$('form.sign select').forEach(y => { y.value = x.value; y.dataset.hand = '1'; }); }));
  document.addEventListener('lf:reader', settle); addEventListener('pageshow', e => { if (e.persisted) settle(); }); settle();
  let dayState = null;
  const openDays = (s) => {
    dayState = s; const list = $('#days'); if (!list) return;
    $('#signcard').hidden = true;
    { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (s.ended ? 7 : s.day - 1)); keep.set('lf_days', { start: d.getTime() }); }          // which day it is, for the buttons on the other pages
    const m = $('#daymsg'); m.hidden = false;
    m.textContent = s.ended ? 'Your seven days are complete. The courses are in the app whenever you are ready.' : s.day === 7 ? 'All seven days are open.' : `Day ${s.day} of 7 is open. Day ${s.day + 1} opens tomorrow morning.`;
    $$('#days>li:not(.signli)').forEach((li, i) => {
      const open = !i || (!s.ended && i < s.day), b = $('.open', li), body = $('.daybody', li), today = i === s.day - 1;
      li.classList.toggle('locked', !open); $('.lock', li).hidden = open || s.ended; body.hidden = !(open && today && !s.ended); b.hidden = !open || !body.hidden;
      const course = $('.dayoffer', li); course.hidden = body.hidden;          // the course stands at the foot of every open day
      b.onclick = () => { body.hidden = false; b.hidden = true; course.hidden = false; };
    });
    $('#dayend').hidden = !s.ended;
    const e = keep.thing('lf_exam');
    if (e && e.path) { $('#mymap').hidden = false; $('#mymap a').href = e.path; }
  };
  const toDay = () => setTimeout(() => $('#daymsg').scrollIntoView({ block: 'start', behavior: 'auto' }), 60);       // after the page has redrawn around the open day
  // The week follows the reader's exam: the one saved on this device, the one chosen above the days, or the one in the sign-up form.
  const dexam = $('#dexam');
  const week = (k) => { $$('ol.days').forEach(o => { const on = o.dataset.x === k; o.hidden = !on; if (on) o.id = 'days'; else o.removeAttribute('id'); }); const sign = $('#signcard'); if (sign) $('#days').firstElementChild.after(sign); if (dayState) openDays(dayState); };
  const weekFor = (name) => { if (!dexam) return; const all = [...dexam.options], o = all.find(x => x.dataset.exam === name) || all.find(x => x.dataset.path && x.dataset.path === D.maps[name]); /* Grade III and REET share a map */ dexam.value = o ? o.value : ''; week(dexam.value); };
  if (dexam) {
    dexam.addEventListener('change', () => { const o = dexam.selectedOptions[0]; if (dexam.value) { keep.set('lf_exam', { exam: o.dataset.exam, path: o.dataset.path }); } week(dexam.value); });
    $$('form.sign select').forEach(x => x.addEventListener('change', () => weekFor(x.value)));
    if (mine) weekFor(mine.exam);
    if (location.hash === '#day1') addEventListener('load', () => $('#days').scrollIntoView({ block: 'start', behavior: 'auto' }), { once: true });          // "Watch now" lands on day one of the reader's own week
  }
  $$('form.sign').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('.err', f), go = $('button', f), v = Object.fromEntries(new FormData(f));
    $$('.bad', f).forEach(x => x.classList.remove('bad')); err.textContent = ''; go.disabled = true;
    try {
      const r = await fetch('/api/demo.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, consent: !!v.consent, courses: !!v.courses }) });
      const j = await r.json();
      if (j.ok) {
        const was = keep.thing('lf_exam'); keep.set('lf_exam', { exam: v.exam, path: D.maps[v.exam] || (was && was.exam === v.exam ? was.path : '') });
        if ($('#days')) { weekFor(v.exam); openDays(j); toDay(); } else location.href = '/demo/#daymsg';
        return;
      }
      err.textContent = j.error || 'Something slipped. Please try again.';
      const bad = j.field && f.elements[j.field]; if (bad) { bad.closest('label').classList.add('bad'); bad.focus(); }
    } catch { err.textContent = 'The sign-up could not be reached. Please try again, or call 8000166081.'; }
    finally { go.disabled = false; }
  }));
  if ($('#days')) fetch('/api/demo.php').then(r => r.json()).then(s => { if (s.ok) { openDays(s); if (location.hash === '#daymsg') toDay(); } else if (keep.thing('lf_days')) keep.set('lf_days', null); }).catch(() => {});

  // 9. One path: a free lesson or test, then the seven days, then the one course for the reader's exam.
  // The exam comes from this browser (lf_exam); every [data-offer] block and every [data-go] button follows it.
  function offerHtml(o, h = 'h3') {
  const safe = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const link = (x, cls) => `<a${cls ? ` class="${cls}"` : ''} href="${safe(x.u)}" target="_blank" rel="noopener">`;
  if (!o) return `<${h}>The course for your exam</${h}><p>Choose your exam to see the course for it, where there is one.</p><p><a class="btn" href="/courses/">Choose your exam</a></p>`;
  const more = [o.first ? `<li>${link(o.first)}${safe(o.first.n)}</a><span>A smaller first step: the tests alone.</span></li>` : '', o.also ? `<li>${link(o.also)}${safe(o.also.n)}</a><span>${safe(o.also.why)}</span>${o.also.free && o.also.free.length ? `<span>${link({ u: o.also.fu })}${o.also.free.length === 1 ? 'Watch a free lesson from it' : `Watch ${o.also.free.length} free lessons from it`}</a></span>` : ''}</li>` : '', o.grammar ? `<li>${link(o.grammar)}${safe(o.grammar.n)}</a><span>Grammar, as a course of its own.</span></li>` : ''].join('');
  return (o.main
    ? `<${h}>The full course for ${safe(o.exam)}</${h}><p class="oname">${safe(o.main.n)}</p>${o.main.pay ? `<p class="opay">${safe(o.main.pay)}</p>` : ''}${o.main.free && o.main.free.length ? `<p class="small">Free to watch, without a login: ${o.main.free.map(safe).join(', ')}.</p><p class="two-btn">${link({ u: o.main.fu }, 'btn')}${o.main.free.length === 1 ? 'Watch a free lesson' : `Watch ${o.main.free.length} free lessons`}</a>${link(o.main, 'btn line')}See the course</a></p>` : `<p>${link(o.main, 'btn')}See the course</a></p>`}`
    : `<${h}>No course for ${safe(o.exam)} yet</${h}><p>The Lingua Franca store has no course made for this exam. The syllabus, the free lectures and the seven free days on this site are open to you.</p>`)
    + (more ? `<ul class="omore">${more}</ul>` : '') + (o.ask || '');
}
  const reader = (own) => { const e = !own && $('[data-map]') && D.sell[location.pathname] ? { path: location.pathname } /* an exam's own page speaks of that exam */ : keep.thing('lf_exam'), path = e && (D.sell[e.path] ? e.path : D.maps[e.exam]); return (path && D.sell[path]) || null; };
  const dayNow = () => { const s = keep.thing('lf_days'); if (!s || !Number.isFinite(s.start)) return null; const d = new Date(); d.setHours(0, 0, 0, 0); const n = Math.round((d - s.start) / 864e5) + 1; return { day: Math.min(Math.max(n, 1), 7), ended: n > 7 }; };
  const bar = $('.ctabar'), homePick = $('.go select');
  const follow = () => {
    const x = reader(), s = dayNow(), here = x || (homePick && D.sell[homePick.value]) || null;
    $$('[data-offer]').forEach(o => { o.innerHTML = offerHtml(here, o.closest('#yourcourse') ? 'h2' : 'h3'); if (o.dataset.when === 'signed') o.hidden = !s; });
    $$('.signbox').forEach(b => { b.hidden = !!s; });
    $$('[data-exam]:not(option):not(ol):not(section)').forEach(e => { e.textContent = x ? x.exam : 'your exam'; });
    $$('a[data-go]').forEach(a => {
      if (!a.dataset.h) { a.dataset.h = a.getAttribute('href'); a.dataset.t = a.textContent; }
      const series = a.dataset.go !== 'main' && x && x.first, p = series || (x && x.main);
      if (!x || (a.dataset.go === 'series' && !series)) { a.href = a.dataset.h; a.textContent = a.dataset.t; a.target = '_blank'; } else if (p) { a.href = p.u; a.textContent = `The ${x.exam} ${series ? 'test series' : 'course'}`; a.target = '_blank'; } else { a.href = x.path + '#courses'; a.textContent = `What the app has for ${x.exam}`; a.removeAttribute('target'); }
    });
    // the free days on WhatsApp: the chosen exam and the page's name, nothing else
    $$('a[data-wafree]').forEach(a => { const exam = x ? (x.any ? 'Grammar for All' : x.exam) : ''; a.href = a.href.split('?')[0] + '?text=' + encodeURIComponent(`Please send me the seven free days.${exam ? ` My exam: ${exam}.` : ''} (from: ${a.dataset.wafree})`); });
    $$('a[data-wa]').forEach(a => { a.href = a.href.split('?')[0] + '?text=' + encodeURIComponent(`Hello, ${x ? `I am preparing for ${x.exam}. ` : ''}I have a question${a.dataset.wa ? ` about ${a.dataset.wa}` : ''}.`); });
    $$('a[data-free]').forEach(a => {
      if (!a.dataset.t) a.dataset.t = a.textContent;
      a.textContent = !s ? a.dataset.t : s.ended ? 'Your seven days' : `Open day ${s.day} of 7`; a.href = s ? '/demo/#daymsg' : location.pathname === '/demo/' ? '#signcard' : '/demo/';
    });
    if (!bar) return;
    const a = $('a', bar), say = (words, button, href, out) => { $('p', bar).textContent = words; a.textContent = button; a.href = href; if (out) { a.target = '_blank'; a.rel = 'noopener'; } else a.removeAttribute('target'); };
    bar.dataset.none = '';
    if (bar.dataset.u) say(bar.dataset.n + (bar.dataset.pay ? `: ${bar.dataset.pay}` : ''), bar.dataset.t, bar.dataset.u, true);
    else if (s && s.ended) { if (x && x.main) say(`Your ${x.exam} course`, 'See the course', x.main.u, true); else say('Your seven days are complete', 'See the courses', x ? x.path + '#courses' : '/courses/'); }
    else if (s) say(`Day ${s.day} of 7 is open`, `Open day ${s.day}`, '/demo/#daymsg');
    else if (x) say(x.any ? 'Seven free days with Dr. Sharma' : `${x.exam}: seven free days`, 'Start free days', location.pathname === '/demo/' ? '#signcard' : '/demo/');
    else if (location.pathname === '/courses/') bar.dataset.none = 'yes';          // the page is itself the choice of exam
    else say('Which exam are you preparing for?', 'Choose your exam', homePick ? '#go' : '/courses/');
  };
  document.addEventListener('lf:reader', follow);
  if (homePick) homePick.addEventListener('change', follow);
  $$('form.sign select').forEach(x => x.addEventListener('change', () => { if (D.maps[x.value]) { keep.set('lf_exam', { exam: x.value, path: D.maps[x.value] }); $$('form.sign select').forEach(y => { y.value = x.value; }); } }));
  // The reader's exam: named under the header, asked for once a visit until it is known, and changed there on any page.
  const ask = $('#askx'), line = $('.myx');
  const later = () => { try { return sessionStorage.getItem('lf_ask') === 'later'; } catch { return false; } };
  if (ask) {
    const change = $('button', line), all = $$('.xs [data-path]', ask); let from = null;
    const names = Object.fromEntries(all.map(b => [b.dataset.path, b.textContent]));
    const say = () => {
      const x = reader(true), name = x && names[x.path], p = $('p', line);
      if (name) { const b = document.createElement('b'); b.textContent = name; p.replaceChildren('Your exam: ', b); } else p.textContent = 'Which exam are you preparing for?';
      change.hidden = false; change.textContent = name ? 'Change' : 'Choose'; change.setAttribute('aria-label', name ? 'Change your exam' : 'Choose your exam');
      const to = $('.to', line); to.hidden = !name || location.pathname === x.path; if (name) to.href = x.path;
      all.forEach(b => b.setAttribute('aria-pressed', !!x && b.dataset.path === x.path));
    };
    const open = (by) => { from = by || null; ask.hidden = false; if (by) (all.find(b => b.getAttribute('aria-pressed') === 'true') || all[0]).focus({ preventScroll: true }); place(); };
    const shut = () => { const inside = ask.contains(document.activeElement); ask.hidden = true; try { sessionStorage.setItem('lf_ask', 'later'); } catch { /* private window */ } if (from || inside) change.focus({ preventScroll: true }); from = null; place(); };
    change.addEventListener('click', () => ask.hidden ? open(change) : shut());
    $('.later', ask).addEventListener('click', shut);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ask.hidden && !$('dialog[open]')) shut(); });
    all.forEach(b => b.addEventListener('click', () => {
      keep.set('lf_exam', { exam: b.dataset.name, path: b.dataset.path });
      // the lists already on this page follow at once
      $$('.go select, #pexam, #dexam').forEach(x => { const o = [...x.options].find(y => (y.dataset.path || y.value) === b.dataset.path); if (o || x.id) { x.value = o ? o.value : ''; x.dispatchEvent(new Event('change')); } });          // a list with no line for the choice goes back to all
      shut();
    }));
    document.addEventListener('lf:reader', say); addEventListener('pageshow', e => { if (e.persisted) say(); }); say();
    if (!reader(true) && !later()) setTimeout(() => { if (!reader(true) && ask.hidden && !$('dialog[open]')) open(); }, 700);
  }
  addEventListener('pageshow', e => { if (e.persisted) follow(); });
  follow();

  // The bar at the foot of a phone: from the second screen down, and never over a tick-box, a question, a form or another buy button.
  const KEEPOFF = 'form.sign, .wafree, .picker, .ask, .tstart, .trun, .texam, #map, .offer .btn, .buy .btn, .again .btn, .combo .btn, .booksoon .btn, .flip';
  const closed = () => { try { return sessionStorage.getItem('lf_bar') === 'closed'; } catch { return false; } };
  const atFoot = (q) => $$(q).some(x => { const r = x.getBoundingClientRect(); return r.height > 0 && r.bottom > innerHeight - 96 && r.top < innerHeight; });          // is any of these where the bar would stand?
  let typing = false;
  let helpAt = () => {};
  function place() {
    if (innerWidth > 700) { if (bar) bar.hidden = true; } else if (bar) bar.hidden = closed() || typing || !!(ask && !ask.hidden) || !!bar.dataset.none || scrollY < innerHeight || atFoot(KEEPOFF);
    if ($('.mapbar')) document.body.classList.toggle('atform', atFoot('form.sign, .wafree'));
    helpAt();
  }
  document.addEventListener('lf:reader', place);
  addEventListener('scroll', place, { passive: true }); addEventListener('resize', place);
  document.addEventListener('focusin', e => { typing = e.target.matches('input, select, textarea'); place(); });
  document.addEventListener('focusout', () => { typing = false; place(); });
  if (bar) $('button', bar).addEventListener('click', () => { try { sessionStorage.setItem('lf_bar', 'closed'); } catch { /* private window */ } place(); });

  // The help button: it stands in the corner and steps aside for whatever a reader has to press or fill in there.
  const help = $('#help');
  if (help) {
    const menu = $('#hmenu'), btn = $('.hbtn', help), word = $('span', btn), KEY = 'lf_help';
    const CLEAR = 'main a, main button, main input, main select, main summary', WHOLE = 'form.sign, .wafree .btn, .foot, .days .btn, .flip button';          // anything to press that the button would cover by a fifth or more, or any part of these
    let gone = false; try { gone = sessionStorage.getItem(KEY) === 'hidden'; } catch { /* private window */ }
    const turn = (on) => { menu.hidden = !on; help.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); word.textContent = on ? 'Close' : 'Need help?'; if (on) { const x = reader(true); $('.hsyl', menu).href = x ? x.path : '/courses/'; } };
    helpAt = () => {
      if (gone) { help.hidden = true; return; }
      help.hidden = false;
      const foot = [bar, $('.mapbar')].find(b => b && !b.hidden && b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().top < innerHeight && getComputedStyle(b).position === 'fixed');
      help.style.setProperty('--up', (foot ? Math.ceil(innerHeight - foot.getBoundingClientRect().top) : 0) + 'px');
      const asking = !!(ask && !ask.hidden);
      if (!menu.hidden && !asking) return;          // an open list stays where the reader opened it
      const covers = () => {
        const h = btn.getBoundingClientRect(), over = (x) => { const r = x.getBoundingClientRect(), w = Math.min(r.right, h.right) - Math.max(r.left, h.left), v = Math.min(r.bottom, h.bottom) - Math.max(r.top, h.top); return r.width && r.height && w > 0 && v > 0 ? w * v / (r.width * r.height) : 0; };
        return $$(WHOLE).some(x => over(x) > 0) || $$(CLEAR).some(x => { const k = over(x); return k > .2 || (k > 0 && x.matches('input, select, .btn, .tag, .lec, .opt')); });
      };
      // the whole figure where there is room, only the small face where there is less, and nothing where even that would cover something
      const small = innerWidth <= 700 && (scrollY > 120 || !!$('.post'));          // on a phone the figure would stand over the lines being read
      help.classList.toggle('hface', small); let hit = asking || covers();
      if (hit && !asking && !small) { help.classList.add('hface'); hit = covers(); }
      help.classList.toggle('away', hit);
      if (hit && ask && !ask.hidden && !menu.hidden) turn(false);
    };
    btn.addEventListener('click', () => { turn(menu.hidden); helpAt(); });
    menu.addEventListener('click', e => {
      if (e.target.closest('.hhide')) { gone = true; try { sessionStorage.setItem(KEY, 'hidden'); } catch { /* private window */ } help.hidden = true; } else if (e.target.closest('a')) { turn(false); helpAt(); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { turn(false); btn.focus(); helpAt(); } });
    document.addEventListener('click', e => { if (!menu.hidden && !help.contains(e.target)) turn(false); setTimeout(helpAt, 60); });
    let rest; addEventListener('scroll', () => { clearTimeout(rest); rest = setTimeout(helpAt, 260); }, { passive: true });          // once more when the page stands still and the bar at the foot has moved
    addEventListener('load', helpAt); helpAt();
  }

  // The book that turns: four pages, by tap, swipe or arrow. "Read large" opens the page at full width, and a tap there enlarges it.
  $$('.flip').forEach(f => {
    const leaves = $$('.leaf', f), n = leaves.length, pile = $('.leaves', f), dlg = $('.reader', f), page_ = $('.rpage', f), img = $('img', page_);
    let at = 0, from = null, swiped = false;
    const show = (i) => {
      at = Math.max(0, Math.min(n - 1, i));
      leaves.forEach((l, k) => { l.classList.toggle('turned', k < at); l.style.zIndex = n - k; l.setAttribute('aria-hidden', k !== at); });
      $$('.pno', f).forEach(x => { x.textContent = `Page ${at + 1} of ${n}`; });
      $$('.prev', f).forEach(x => { x.disabled = at === 0; }); $$('.next', f).forEach(x => { x.disabled = at === n - 1; });
      if (dlg.open) { img.src = `/assets/book/page-${at + 1}-1200.jpg`; img.alt = leaves[at].alt; img.classList.remove('zoom'); page_.scrollTo(0, 0); }
    };
    f.classList.add('on'); $('.flipbar', f).hidden = $('.big', f).hidden = false; show(0);
    f.addEventListener('click', e => { if (e.target.closest('.prev')) show(at - 1); else if (e.target.closest('.next')) show(at + 1); });
    $('.big', f).addEventListener('click', () => { dlg.showModal(); show(at); });
    img.addEventListener('click', () => img.classList.toggle('zoom'));
    dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    pile.addEventListener('pointerdown', e => { from = e.clientX; swiped = false; });
    pile.addEventListener('pointerup', e => { if (from === null) return; const d = e.clientX - from; from = null; if (Math.abs(d) > 40) { swiped = true; show(at + (d < 0 ? 1 : -1)); } });
    pile.addEventListener('pointercancel', () => { from = null; });
    // a tap turns forward; a tap near the spine turns back, and after the last page the book closes to its cover
    pile.addEventListener('click', e => { if (swiped) { swiped = false; return; } const r = pile.getBoundingClientRect(); if (e.clientX - r.left < r.width * .28 && at) show(at - 1); else show(at === n - 1 ? 0 : at + 1); });
  });
}
