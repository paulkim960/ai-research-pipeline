import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { select, markdown } from './select.mjs'

const root = new URL('./', import.meta.url)
const options = {cwd:root, encoding:'utf8'}
const feed = JSON.parse(readFileSync(new URL('articles.json',root)))
const {scores} = JSON.parse(readFileSync(new URL('scores.json',root)))
const run = (...args) => spawnSync(process.execPath, ['replay.mjs', ...args], options)

test('four reverse-ordered RSS feeds merge into the exact stored sequence', () => {
  const merged = spawnSync('python3', ['rss.py'], options)
  assert.equal(merged.status, 0, merged.stderr)
  assert.deepEqual(JSON.parse(merged.stdout), feed)
})

test('default and custom CLI output match the browser Markdown', () => {
  for (const [min,cap,args] of [[65,1,[]],[55,2,['55','2']]]) {
    const out = run(...args)
    assert.equal(out.status, 0, out.stderr)
    assert.equal(out.stdout, markdown(select(feed, scores, min, cap)))
  }
})

test('invalid arguments and empty results leave stdout clean', () => {
  const invalid = run('65','0')
  const empty = run('100')
  assert.equal(invalid.status, 2)
  assert.equal(empty.status, 1)
  assert.equal(invalid.stdout + empty.stdout, '')
})
