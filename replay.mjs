import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { markdown, select } from './select.mjs'

const [min = '65', limit = '1', ...extra] = process.argv.slice(2)
if (extra.length || !/^([0-9]{1,2}|100)$/.test(min) || !/^(1|2|3|12)$/.test(limit)) {
  console.error('Usage: node replay.mjs [minimum 0-100] [publisher cap 1, 2, 3 or 12]')
  process.exit(2)
}

const root = new URL('./', import.meta.url)
const feed = JSON.parse(execFileSync('python3', ['rss.py'], {cwd:root, encoding:'utf8'}))
const snapshot = readFileSync(new URL('articles.json', root))
const record = JSON.parse(readFileSync(new URL('scores.json', root)))
if (!isDeepStrictEqual(feed, JSON.parse(snapshot)) ||
    createHash('sha256').update(snapshot).digest('hex') !== record.input_sha256) {
  throw Error('Feed, saved headlines and model input checksum must match.')
}
const result = select(feed, record.scores, Number(min), Number(limit))
if (!result.selected.length) {
  console.error('No matching headlines. Lower the minimum score.')
  process.exit(1)
}
process.stdout.write(markdown(result))
