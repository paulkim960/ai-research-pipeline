import { select, markdown } from './select.mjs'

const $ = id => document.getElementById(id)
const statusName = { in: 'In brief', cap: 'Source cap', repeat: 'Repeat', low: 'Low score' }
const pageSize = 6
const pad = n => String(n).padStart(2, '0')
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const isBrief = () => location.hash === '#brief'
let result, articles, scores, page = 0, active = '', detail = '', timer

function drawFlow() {
  const { counts } = result
  const sources = new Set(articles.map(x => x.source)).size
  const names = ['Received', 'Unique', 'Qualified', 'In brief']
  const notes = [sources + ' publishers', (counts[0]-counts[1]) + ' repeats', (counts[1]-counts[2]) + ' below minimum', (counts[2]-counts[3]) + ' over cap']
  const stops = [125,375,625,875]
  // Each thread represents one story. The survivors move forward together,
  // while the rows removed by a rule peel away at the bottom of the curve.
  let lines = ''
  const y = (index,total) => 34 + (index - (total - 1)/2) * 5.2
  for (let stage = 0; stage < 3; stage++) {
    const from = counts[stage], to = counts[stage+1]
    const x = stops[stage], end = stops[stage+1]
    for (let i = from-1; i >= 0; i--) {
      const startY = y(i,from)
      const finishY = i < to ? y(i,to) : 67 + (i-to)*5
      const finishX = i < to ? end : end-34
      const color = i >= to ? '#c2caca' : i < counts[3] ? '#ee5322' : '#495b6a'
      lines += `<path d="M${x} ${startY} C${x+125} ${startY} ${end-127} ${finishY} ${finishX} ${finishY}" stroke="${color}"/>`
    }
  }
  const marks = stops.map((x,i) => counts[i] ? `<rect x="${x-4}" y="${y(0,counts[i])-3}" width="8" height="${(counts[i]-1)*5.2+6}" rx="2" fill="${i<3?'#1f2a36':'#ed4a16'}"/>` : '').join('')
  $('flow').innerHTML = `<div class="stages">${counts.map((n,i) => `<div><strong>${n}</strong><span>${names[i]}</span></div>`).join('')}</div>
  <svg viewBox="0 0 1000 92" aria-hidden="true" preserveAspectRatio="none">
    <g stroke-width="2.3" fill="none">${lines}</g>${marks}</svg>
  <div class="stages notes">${notes.map(s=>`<div>${s}</div>`).join('')}</div>`
}

function reason(row) {
  const { threshold, cap } = result
  switch (row.status) {
    case 'in': return `Score ${row.score} meets the ${threshold}-point minimum. This is item ${row.rank} in the final ranking.`
    case 'repeat': return `${row.original} appeared earlier under the same publisher with the same normalized title. Only the first copy enters the ranking.`
    case 'low': return `Score ${row.score} falls below the ${threshold}-point minimum. Lower it to ${row.score} to include this story in the ranking.`
    case 'cap': return `${row.ahead.join(', ')} filled the publisher’s allowance of ${cap}. Higher scores come first. Earlier stories win ties.`
  }
}

function drawRows() {
  const filtered = result.rows.filter(row => $('filter').value === 'all' || row.status === $('filter').value)
  page = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1))
  const start = page * pageSize
  $('rows').innerHTML = filtered.slice(start,start+pageSize).map(r => `
    <button class="row story ${r.status}" aria-expanded="${detail === r.id}" data-id="${r.id}">
      <span class="id">${r.id}</span>
      <span class="title">${esc(r.title)}<small data-ref="${r.id} · ">${esc(r.source)} · ${r.time}</small></span>
      <span class="score">${r.score}<span><i style="width:${r.score}%"></i></span></span>
      <span class="status">${statusName[r.status]}</span>
    </button>
    ${detail === r.id ? `<div class="reason">${reason(r)}</div>` : ''}`).join('') ||
    '<p class="empty">No stories match this decision. Choose another filter.</p>'
  $('pager').innerHTML = `<span>${filtered.length ? (start+1) + '–' + Math.min(start+pageSize,filtered.length) : 0} of ${filtered.length}</span>
    <button id="prev" ${page === 0 ? 'disabled' : ''} aria-label="Previous page">←</button>
    <button id="next" ${start+pageSize>=filtered.length ? 'disabled' : ''} aria-label="Next page">→</button>`
}

function drawPaper() {
  const { selected } = result
  const briefing = isBrief()
  $('paper').innerHTML = `
    <div class="paperhead">
      <span class="eyebrow"><b></b>KOREAN BRIEFING</span>
      ${briefing ? '<a href="#pipeline">← Selection</a>' : '<a href="#brief">Open brief ↗</a>'}
    </div>
    <h2 lang="ko">아침 브리핑</h2>
    <div class="dateline" lang="ko">가상 기사 ${selected.length}건 · 한국시간 기준</div>
    <div class="items">${selected.map((r,i) => `
      <button class="item" aria-pressed="${briefing && r.id === active}" data-story="${r.id}">
        <span class="number">${pad(i+1)}</span>
        <span lang="ko">${esc(r.ko)}<small lang="en"><b>[${r.id}]</b> ${esc(r.source)} · ${r.time} ↗</small></span>
      </button>`).join('') || '<p class="empty">Lower the minimum score to bring stories back into the briefing.</p>'}</div>
    <div class="actions">
      <button id="copy" ${!selected.length?'disabled':''}>Copy brief</button>
      <button id="export" ${!selected.length?'disabled':''}>Download .md ↓</button>
    </div>
    <div role="status" id="notice"></div>`
  if (briefing) drawSource()
}

function drawSource() {
  const r = result.selected.find(x => x.id === active)
  $('source').innerHTML = r ? `
    <div class="eyebrow">SOURCE RECORD <b> / ${r.id}</b></div>
    <h2>${esc(r.title)}</h2>
    <p>${esc(r.source)} · ${r.time} KST · Fictional</p>
    <h3>Selection record</h3>
    <dl>
      <div><dt>First appearance</dt><dd>${r.id}</dd></div>
      <div><dt>Saved Qwen score</dt><dd>${r.score} / 100</dd></div>
      <div><dt>Minimum required</dt><dd>${result.threshold}</dd></div>
      <div><dt>Publisher limit</dt><dd>${result.cap === 12 ? 'All' : result.cap}</dd></div>
      <div><dt>Final rank</dt><dd>${r.rank} / ${result.selected.length}</dd></div>
    </dl>
    <p>${reason(r)}</p>
    <p>Each briefing item uses the Korean text bundled with the original headline.</p>
    <a href="articles.json">View the source file ↗</a>` :
    '<p>Return to selection and lower the threshold to see a source.</p>'
}

function draw() {
  const briefing = isBrief()
  $('app').classList.toggle('reading', briefing)
  $('pipeline-link').setAttribute('aria-current', briefing ? 'false' : 'page')
  $('brief-link').setAttribute('aria-current', briefing ? 'page' : 'false')
  if (!briefing) { drawFlow(); drawRows() }
  drawPaper()
}

function run() {
  const threshold = Number($('score').value)
  const cap = Number(document.querySelector('input[name=cap]:checked').value)
  $('minimum').value = threshold
  result = select(articles, scores, threshold, cap)
  active = result.selected[0]?.id || ''
  if (!result.rows.some(r => r.id === detail && ($('filter').value === 'all' || r.status === $('filter').value))) detail = ''
  draw()
}

function notify(message) {
  clearTimeout(timer)
  $('notice').textContent = message
  timer = setTimeout(() => { $('notice').textContent = '' }, 3000)
}

$('about').onclick = () => $('method').showModal()
$('controls').oninput = run
$('reset').onclick = () => {
  $('score').value = 65
  document.querySelector('[name=cap][value="1"]').checked = true
  $('filter').value = 'all'
  page = 0
  detail = ''
  run()
}
$('filter').onchange = () => { page = 0; detail = ''; drawRows() }
$('feed').onclick = e => {
  const btn = e.target.closest('button')
  if (!btn) return
  if (btn.dataset.id) {
    detail = detail === btn.dataset.id ? '' : btn.dataset.id
    drawRows()
    $('feed').querySelector('[data-id="' + btn.dataset.id + '"]').focus({preventScroll:true})
  } else {
    page += btn.id === 'prev' ? -1 : 1
    detail = ''
    drawRows()
    $('feed').querySelector('.story')?.focus({preventScroll:true})
    if ($('feed').getBoundingClientRect().top < 0) $('feed').scrollIntoView()
  }
}
$('paper').onclick = async e => {
  const btn = e.target.closest('button')
  if (!btn) return
  if (btn.dataset.story) {
    active = btn.dataset.story
    if (!isBrief()) { location.hash = 'brief'; return }
    for (const item of document.querySelectorAll('.item')) item.setAttribute('aria-pressed', item === btn)
    drawSource()
    if (matchMedia('(max-width: 850px)').matches) $('source').scrollIntoView()
    return
  }
  const text = markdown(result)
  if (btn.id === 'copy') {
    try { await navigator.clipboard.writeText(text); notify('Brief copied with source list.') }
    catch { notify('Clipboard unavailable. Download the Markdown file instead.') }
  }
  if (btn.id === 'export') {
    const url = URL.createObjectURL(new Blob([text],{ type:'text/markdown;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'morning-brief.md'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

async function load(path) {
  const response = await fetch(path)
  if (!response.ok) throw Error(path)
  return response.json()
}
try {
  const [feed, runData] = await Promise.all([load('./articles.json'), load('./scores.json')])
  articles = feed
  scores = runData.scores
  run()
  $('loading').hidden = true
  $('app').hidden = false
  window.onhashchange = () => { draw(); window.scrollTo(0,0) }
} catch {
  $('loading').textContent = 'Unable to load the feed or scores. Open the hosted demo or use a local HTTP server.'
}
