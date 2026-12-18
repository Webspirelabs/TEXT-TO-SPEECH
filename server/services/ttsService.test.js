const test = require('node:test')
const assert = require('node:assert/strict')
const {
  createLanguageSegments,
  createDetectionUrl,
  createSynthesisUrl,
  generateSpeech,
  audioDirectory,
  splitForSynthesis,
  splitIntoScriptRuns,
} = require('./ttsService')
const { createSpeech } = require('../controllers/ttsController')
const fs = require('fs/promises')
const path = require('path')

test('script runs keep mixed-script text in its original order', () => {
  const text = 'Hello, தமிழ்! Bonjour.'
  const runs = splitIntoScriptRuns(text)

  assert.equal(runs.map((run) => run.text).join(''), text)
  assert.deepEqual(runs.map((run) => run.script), ['Latin', 'Tamil', 'Latin'])
  assert.equal(splitIntoScriptRuns('𐒀')[0].script, 'Other')
  assert.equal(splitIntoScriptRuns('日本語かな')[0].text, '日本語かな')
})

test('keyless detection preserves mixed-language segments', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const text = new URL(url).searchParams.get('q')
    return { ok: true, json: async () => [[], null, text.includes('bonjour') ? 'fr' : 'en'] }
  })

  const text = 'Hello தமிழ் world!'
  const segments = await createLanguageSegments(text)
  assert.equal(segments.map((segment) => segment.text).join(''), text)
  assert.deepEqual(segments.map((segment) => segment.language), ['en', 'ta', 'en'])

  const sameScriptMix = await createLanguageSegments('Hello, bonjour!')
  assert.deepEqual(sameScriptMix.map((segment) => segment.language), ['en', 'fr'])
})

test('Google Translate requests use auto-detection and the detected TTS language', () => {
  const detectUrl = createDetectionUrl('தமிழ்')
  const synthesisUrl = createSynthesisUrl('தமிழ்', 'ta')

  assert.equal(detectUrl.searchParams.get('sl'), 'auto')
  assert.equal(detectUrl.searchParams.get('q'), 'தமிழ்')
  assert.equal(synthesisUrl.searchParams.get('tl'), 'ta')
  assert.equal(synthesisUrl.searchParams.get('q'), 'தமிழ்')
})

test('synthesis chunks remain within the keyless provider request limit', () => {
  const chunks = splitForSynthesis([{ language: 'en', text: 'a'.repeat(10000) }])

  assert.equal(chunks.length, 56)
  assert.equal(chunks.map((chunk) => chunk.text).join(''), 'a'.repeat(10000))
  assert.ok(chunks.every((chunk) => chunk.text.length <= 180))
})

test('speech endpoint rejects text above 10,000 characters', async () => {
  const response = {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  await createSpeech({ body: { text: 'a'.repeat(10001) } }, response, (error) => {
    throw error
  })

  assert.equal(response.statusCode, 400)
  assert.equal(response.body.code, 'TEXT_TOO_LONG')
  assert.match(response.body.error, /10000/)
})

test('speech generation needs no credentials and saves mixed-language audio', async (t) => {
  const requestedLanguages = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const requestUrl = new URL(url)
    if (requestUrl.hostname === 'translate.googleapis.com') {
      return { ok: true, json: async () => [[], null, 'en'] }
    }
    requestedLanguages.push(requestUrl.searchParams.get('tl'))
    return { ok: true, arrayBuffer: async () => Buffer.from(`audio-${requestUrl.searchParams.get('tl')}`) }
  })

  const audio = await generateSpeech('தமிழ் hello')
  const filePath = path.join(audioDirectory, audio.fileName)
  t.after(() => fs.unlink(filePath))
  const output = await fs.readFile(filePath)
  assert.deepEqual(requestedLanguages, ['ta', 'en'])
  assert.equal(output.toString(), 'audio-taaudio-en')
})
