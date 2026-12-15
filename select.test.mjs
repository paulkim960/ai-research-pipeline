import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { select, duplicateKey, markdown } from './select.mjs'

const source = readFileSync(new URL('articles.json', import.meta.url))
const feed = JSON.parse(source)
const record = JSON.parse(readFileSync(new URL('scores.json', import.meta.url)))
const { scores } = record
const run = (threshold=65, cap=1) => select(feed, scores, threshold, cap)
const find = (result, id) => result.rows.find(r => r.id === id)

test('saved run matches the bundled feed, including the score calculation', () => {
  assert.equal(createHash('sha256').update(source).digest('hex'), record.input_sha256)
  assert.deepEqual(Object.keys(scores).sort(), feed.map(r => r.id).sort())
  for (const {id} of feed) {
    const margin = record.yes_minus_no_logits[id]
    assert.equal(scores[id], Math.round(100 / (1 + Math.exp(-margin/2))))
  }
})

test('default selection records each rejection and keeps score order', () => {
  const result = run()
  assert.deepEqual(result.counts, [12,9,6,3])
  assert.deepEqual(result.selected.map(r => r.id), ['N01','N09','N02'])
  assert.equal(find(result,'N03').original, 'N01')
  assert.equal(find(result,'N11').status, 'low')
  assert.deepEqual(find(result,'N10').ahead,['N01'])
  assert.ok(feed.every(r => !r.status))
})

test('duplicate matching preserves publisher, amounts, signs and decimal points', () => {
  const key = (title,source='A') => duplicateKey({source,title})
  assert.equal(key('  AIR   power rises.  '), key('air power rises'))
  assert.notEqual(key('test'), key('test','B'))
  assert.notEqual(key('Rate -0.08%'), key('Rate 0.08%'))
  assert.notEqual(key('Rate 0.08%'), key('Rate 0.8%'))
})

test('deduplication comes before score filtering and ties go to the earlier item', () => {
  const row = {source:'A', title:'Spot market moves'}
  const input = [{...row,id:'a'}, {...row,id:'b'}, {...row,id:'c',title:'Test'}, {...row,id:'d',title:'Update'}]
  const result = select(input,{a:10,b:90,c:80,d:80},65,1)
  assert.deepEqual(result.counts,[4,3,2,1])
  assert.equal(find(result,'b').status,'repeat')
  assert.equal(result.selected[0].id,'c')
})

test('the publisher limit can suppress a story even at the inclusive cutoff', () => {
  assert.equal(find(run(56,2),'N11').status,'low')
  assert.equal(find(run(55,1),'N11').status,'cap')
  assert.equal(find(run(55,2),'N11').status,'in')
})

test('extreme settings admit every unique headline or none', () => {
  assert.deepEqual(run(0,12).counts, [12,9,9,9])
  assert.deepEqual(run(100,12).counts, [12,9,0,0])
})

test('the Korean export includes only selected stories and their English references', () => {
  const result = run()
  const text = markdown(result)
  assert.match(text,/가상 기사/)
  for (const row of result.rows) {
    const occurrences = text.split('['+row.id+']').length - 1
    assert.equal(occurrences, row.status === 'in' ? 2 : 0)
    if (row.status === 'in') {
      assert.ok(text.includes(row.ko))
      assert.ok(text.includes(row.title))
    }
  }
})

test('missing scores and invalid settings fail explicitly', () => {
  assert.throws(() => select(feed,{},65,1), /N01/)
  for (const [min,cap] of [[-1,1],[101,1],[20,0],[60.5,2]]) {
    assert.throws(() => run(min,cap),/Invalid/)
  }
})

test('all slider and cap combinations preserve ranking and decision counts', () => {
  for (let min = 0; min <= 100; min++) for (const cap of [1,2,3,12]) {
    const {counts, rows, selected} = run(min,cap)
    const count = status => rows.filter(r => r.status === status).length
    assert.deepEqual([counts[0]-counts[1],counts[1]-counts[2],counts[2]-counts[3],counts[3]],
                     ['repeat','low','cap','in'].map(count))
    assert.ok(selected.every((r,i) => r.score >= min && (i === 0 || selected[i-1].score >= r.score)))
    assert.ok(selected.every(r => selected.filter(a => a.source === r.source).length <= cap))
  }
})
