// Preserve numbers and symbols inside a title. Ignore only spacing, case and
// sentence-ending stops. Two publishers can cover the same event independently.
export function duplicateKey({ source, title }) {
  return JSON.stringify([source, title.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')])
}

export function select(articles, scores, threshold, cap) {
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100 ||
      !Number.isInteger(cap) || cap < 1) throw Error('Invalid selection rules.')
  const seen = new Map()
  const rows = articles.map(a => {
    const score = scores[a.id]
    if (!Number.isInteger(score) || score < 0 || score > 100) throw Error('Missing or invalid score for ' + a.id)
    const row = { ...a, score }
    const key = duplicateKey(row)
    if (seen.has(key)) return { ...row, status: 'repeat', original: seen.get(key) }
    seen.set(key, row.id)
    return score < threshold ? { ...row, status: 'low' } : row
  })
  // Higher scores first. Stable sort breaks ties by arrival order.
  const eligible = rows.filter(r => !r.status).sort((a,b) => b.score - a.score)
  const groups = new Map()
  const selected = []
  for (const row of eligible) {
    const prior = groups.get(row.source) || []
    if (prior.length >= cap) {
      row.status = 'cap'
      row.ahead = [...prior]
    } else {
      row.status = 'in'
      row.rank = selected.length + 1
      selected.push(row)
      groups.set(row.source, [...prior, row.id])
    }
  }
  return { rows, selected, counts: [rows.length, seen.size, eligible.length, selected.length], threshold, cap }
}

export function markdown({selected, threshold, cap}) {
  return [
    '# 아침 브리핑',
    '가상 기사로 구성한 예시입니다. · 최소 점수 ' + threshold + '점 · ' + (cap === 12 ? '매체별 건수 제한 없음' : '매체당 최대 ' + cap + '건'),
    ...selected.map(r => r.ko + ' [' + r.id + ']'),
    '## 출처',
    selected.map(r => '- [' + r.id + '] ' + r.source + ' · ' + r.time + ' KST · ' + r.title).join('\n')
  ].join('\n\n') + '\n'
}
