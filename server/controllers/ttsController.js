const voices = require('../data/voices')
const { generateSpeech } = require('../services/ttsService')

function getVoices(req, res) {
  res.json({ voices })
}

async function createSpeech(req, res, next) {
  const { text, language, voice } = req.body || {}

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ success: false, error: 'Text is required', code: 'EMPTY_TEXT' })
  }
  if (text.length > 500) {
    return res.status(400).json({ success: false, error: 'Text must not exceed 500 characters', code: 'TEXT_TOO_LONG' })
  }
  if (!language || !voices.some((item) => item.language === language)) {
    return res.status(400).json({ success: false, error: 'Invalid language', code: 'INVALID_LANGUAGE' })
  }

  try {
    const audio = await generateSpeech(text.trim(), language, voice)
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
