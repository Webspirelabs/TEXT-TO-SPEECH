const voices = require('../data/voices')
const { generateSpeech } = require('../services/ttsService')

const MAX_CHARACTERS = 10000

function getVoices(req, res) {
  res.json({ voices })
}

async function createSpeech(req, res, next) {
  const { text } = req.body || {}

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ success: false, error: 'Text is required', code: 'EMPTY_TEXT' })
  }
  if (text.length > MAX_CHARACTERS) {
    return res.status(400).json({
      success: false,
      error: `Text must not exceed ${MAX_CHARACTERS} characters`,
      code: 'TEXT_TOO_LONG',
    })
  }

  try {
    const audio = await generateSpeech(text)
    res.status(200).json({
      success: true,
      audioUrl: `/api/tts/audio/${audio.fileName}`,
    })
  } catch (error) {
    next(error)
  }
}

function getHealth(req, res) {
  res.json({ success: true, status: 'ok' })
}

module.exports = { getVoices, createSpeech, getHealth }
