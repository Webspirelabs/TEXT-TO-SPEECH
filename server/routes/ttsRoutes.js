const express = require('express')
const path = require('path')
const { getVoices, createSpeech, getHealth } = require('../controllers/ttsController')
const { audioDirectory } = require('../services/ttsService')

const router = express.Router()

router.get('/health', getHealth)
router.get('/voices', getVoices)
router.post('/tts', createSpeech)
router.get('/tts/audio/:fileName', (req, res, next) => {
  if (!/^([a-f0-9]{24}\.mp3)$/.test(req.params.fileName)) {
    return res.status(404).json({ success: false, error: 'Audio not found' })
  }
  res.sendFile(path.join(audioDirectory, req.params.fileName), (error) => {
    if (error) next(error)
  })
})

module.exports = router
