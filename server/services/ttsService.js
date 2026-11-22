const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')
const voices = require('../data/voices')

const audioDirectory = path.join(__dirname, '..', 'audio')

async function generateSpeech(text, language, voice) {
  const selectedVoice = voices.find((item) => item.name === voice)
  if (!selectedVoice) {
    throw Object.assign(new Error('Invalid voice'), { status: 400, code: 'INVALID_VOICE' })
  }
  if (selectedVoice.language !== language) {
    throw Object.assign(new Error('Voice does not belong to the selected language'), {
      status: 400,
      code: 'VOICE_LANGUAGE_MISMATCH',
    })
  }

  await fs.mkdir(audioDirectory, { recursive: true })
  const providerLanguage = language.split('-')[0]
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(providerLanguage)}&q=${encodeURIComponent(text)}`
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      Referer: 'https://translate.google.com/',
    },
  })

  if (!response.ok) {
    throw Object.assign(new Error('Text-to-speech provider is unavailable'), {
      status: 503,
      code: 'TTS_PROVIDER_UNAVAILABLE',
    })
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) {
    throw Object.assign(new Error('Text-to-speech provider returned no audio'), {
      status: 503,
      code: 'TTS_PROVIDER_UNAVAILABLE',
    })
  }

  const id = crypto.randomBytes(12).toString('hex')
  const fileName = `${id}.mp3`
  await fs.writeFile(path.join(audioDirectory, fileName), buffer)
  return { id, fileName }
}

module.exports = { generateSpeech, audioDirectory }
