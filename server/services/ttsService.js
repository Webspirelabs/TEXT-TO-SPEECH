const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')

const audioDirectory = path.join(__dirname, '..', 'audio')
const MAX_DETECTION_CHARS = 120
const MAX_SYNTHESIS_CHARS = 180
const sentenceSegmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
const scriptPatterns = [
  ['Tamil', /\p{Script=Tamil}/u],
  ['Latin', /\p{Script=Latin}/u],
  ['Cyrillic', /\p{Script=Cyrillic}/u],
  ['Arabic', /\p{Script=Arabic}/u],
  ['Devanagari', /\p{Script=Devanagari}/u],
  ['Bengali', /\p{Script=Bengali}/u],
  ['Gujarati', /\p{Script=Gujarati}/u],
  ['Gurmukhi', /\p{Script=Gurmukhi}/u],
  ['Oriya', /\p{Script=Oriya}/u],
  ['Telugu', /\p{Script=Telugu}/u],
  ['Kannada', /\p{Script=Kannada}/u],
  ['Malayalam', /\p{Script=Malayalam}/u],
  ['Sinhala', /\p{Script=Sinhala}/u],
  ['Thai', /\p{Script=Thai}/u],
  ['Lao', /\p{Script=Lao}/u],
  ['Khmer', /\p{Script=Khmer}/u],
  ['Myanmar', /\p{Script=Myanmar}/u],
  ['Han', /\p{Script=Han}/u],
  ['Hiragana', /\p{Script=Hiragana}/u],
  ['Katakana', /\p{Script=Katakana}/u],
  ['Hangul', /\p{Script=Hangul}/u],
  ['Greek', /\p{Script=Greek}/u],
  ['Hebrew', /\p{Script=Hebrew}/u],
  ['Armenian', /\p{Script=Armenian}/u],
  ['Georgian', /\p{Script=Georgian}/u],
  ['Ethiopic', /\p{Script=Ethiopic}/u],
  ['Tibetan', /\p{Script=Tibetan}/u],
  ['Syriac', /\p{Script=Syriac}/u],
  ['Thaana', /\p{Script=Thaana}/u],
  ['Mongolian', /\p{Script=Mongolian}/u],
  ['Cherokee', /\p{Script=Cherokee}/u],
  ['Canadian_Aboriginal', /\p{Script=Canadian_Aboriginal}/u],
  ['Nko', /\p{Script=Nko}/u],
  ['Adlam', /\p{Script=Adlam}/u],
  ['Vai', /\p{Script=Vai}/u],
  ['Tifinagh', /\p{Script=Tifinagh}/u],
]

function serviceError(message, code, status = 503) {
  return Object.assign(new Error(message), { status, code })
}

function identifyScript(character) {
  for (const [script, pattern] of scriptPatterns) {
    if (pattern.test(character)) return script
  }
  return /\p{Letter}/u.test(character) ? 'Other' : null
}

function groupScript(script) {
  return ['Han', 'Hiragana', 'Katakana', 'Hangul'].includes(script) ? 'EastAsian' : script
}

function splitIntoScriptRuns(text) {
  const runs = []
  let current = null
  let leadingCommonText = ''

  for (const character of text) {
    const detectedScript = identifyScript(character)
    const script = detectedScript ? groupScript(detectedScript) : null
    if (!script) {
      if (current) current.text += character
      else leadingCommonText += character
      continue
    }

    if (current?.script === script) {
      current.text += leadingCommonText + character
      leadingCommonText = ''
      continue
    }

    if (current) runs.push(current)
    current = { script, text: leadingCommonText + character }
    leadingCommonText = ''
  }

  if (current) {
    current.text += leadingCommonText
    runs.push(current)
  } else if (leadingCommonText) {
    runs.push({ script: null, text: leadingCommonText })
  }
  return runs
}

function splitIntoSentences(text) {
  return Array.from(sentenceSegmenter.segment(text), (part) => part.segment)
    .flatMap((sentence) => sentence.match(/[^,;:،，、；：]+[,;:،，、；：]?\s*/gu) || [sentence])
}

function splitAtCharacterLimit(text, limit) {
  const pieces = []
  let remaining = text
  while (remaining.length > limit) {
    let splitAt = limit
    const whitespaceMatches = Array.from(remaining.slice(0, limit).matchAll(/\s/gu))
    if (whitespaceMatches.length) {
      const lastWhitespace = whitespaceMatches[whitespaceMatches.length - 1]
      splitAt = lastWhitespace.index + lastWhitespace[0].length
    } else if (
      remaining.charCodeAt(splitAt - 1) >= 0xd800
      && remaining.charCodeAt(splitAt - 1) <= 0xdbff
      && remaining.charCodeAt(splitAt) >= 0xdc00
      && remaining.charCodeAt(splitAt) <= 0xdfff
    ) {
      splitAt -= 1
    }
    pieces.push(remaining.slice(0, splitAt))
    remaining = remaining.slice(splitAt)
  }
  if (remaining) pieces.push(remaining)
  return pieces
}

function createDetectionUrl(text) {
  const url = new URL('https://translate.googleapis.com/translate_a/single')
  url.searchParams.set('client', 'gtx')
  url.searchParams.set('sl', 'auto')
  url.searchParams.set('tl', 'en')
  url.searchParams.set('dt', 't')
  url.searchParams.set('q', text)
  return url
}

async function detectLanguage(text) {
  let response
  try {
    response = await fetch(createDetectionUrl(text), {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
  } catch (error) {
    throw serviceError(`Could not reach language detection: ${error.message}`, 'LANGUAGE_DETECTION_UNAVAILABLE')
  }
  if (!response.ok) {
    throw serviceError(`Language detection failed (${response.status}).`, 'LANGUAGE_DETECTION_UNAVAILABLE')
  }
  const result = await response.json()
  const language = result[2]
  if (typeof language !== 'string' || !language || language === 'und' || language === 'auto') {
    throw serviceError(
      'Could not detect the language. Try adding more text in that language.',
      'LANGUAGE_DETECTION_FAILED',
      422,
    )
  }
  return language
}

async function mapInBatches(items, batchSize, callback) {
  const results = []
  for (let offset = 0; offset < items.length; offset += batchSize) {
    const batch = items.slice(offset, offset + batchSize)
    results.push(...await Promise.all(batch.map(callback)))
  }
  return results
}

async function createLanguageSegments(text) {
  const pending = []
  for (const run of splitIntoScriptRuns(text)) {
    for (const sentence of splitIntoSentences(run.text)) {
      for (const piece of splitAtCharacterLimit(sentence, MAX_DETECTION_CHARS)) {
        if (!piece.trim()) continue
        pending.push({
          text: piece,
          language: run.script === 'Tamil' ? 'ta' : run.script === null ? 'en' : null,
        })
      }
    }
  }

  const toDetect = pending.filter((segment) => !segment.language)
  const detectedLanguages = await mapInBatches(toDetect, 5, (segment) => detectLanguage(segment.text))
  let detectedIndex = 0
  const detectedSegments = pending.map((segment) => ({
    ...segment,
    language: segment.language || detectedLanguages[detectedIndex++],
  }))
  return detectedSegments.reduce((merged, segment) => {
    const previous = merged[merged.length - 1]
    if (previous?.language === segment.language) previous.text += segment.text
    else merged.push({ ...segment })
    return merged
  }, [])
}

function splitForSynthesis(segments) {
  return segments.flatMap((segment) =>
    splitAtCharacterLimit(segment.text, MAX_SYNTHESIS_CHARS)
      .map((text) => ({ ...segment, text })),
  )
}

function createSynthesisUrl(text, language) {
  const url = new URL('https://translate.google.com/translate_tts')
  url.searchParams.set('ie', 'UTF-8')
  url.searchParams.set('client', 'tw-ob')
  url.searchParams.set('tl', language)
  url.searchParams.set('q', text)
  return url
}

async function synthesizeSegment(segment) {
  let response
  try {
    response = await fetch(createSynthesisUrl(segment.text, segment.language), {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Referer: 'https://translate.google.com/',
      },
    })
  } catch (error) {
    throw serviceError(`Could not reach speech synthesis: ${error.message}`, 'TTS_PROVIDER_UNAVAILABLE')
  }
  if (!response.ok) {
    throw serviceError(`Speech synthesis failed (${response.status}).`, 'TTS_PROVIDER_UNAVAILABLE')
  }
  const audio = Buffer.from(await response.arrayBuffer())
  if (!audio.length) {
    throw serviceError('Speech provider returned no audio.', 'TTS_PROVIDER_UNAVAILABLE')
  }
  return audio
}

async function generateSpeech(text) {
  const segments = await createLanguageSegments(text)
  const audioParts = await mapInBatches(splitForSynthesis(segments), 3, synthesizeSegment)
  await fs.mkdir(audioDirectory, { recursive: true })
  const fileName = `${crypto.randomBytes(12).toString('hex')}.mp3`
  await fs.writeFile(path.join(audioDirectory, fileName), Buffer.concat(audioParts))
  return { fileName }
}

module.exports = {
  audioDirectory,
  createLanguageSegments,
  createDetectionUrl,
  createSynthesisUrl,
  generateSpeech,
  splitIntoScriptRuns,
  splitForSynthesis,
}
