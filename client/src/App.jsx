import { useEffect, useMemo, useState } from 'react'
import './App.css'

const MAX_CHARACTERS = 500

function App() {
  const [text, setText] = useState('')
  const [voices, setVoices] = useState([])
  const [language, setLanguage] = useState('en-US')
  const [voice, setVoice] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/voices')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load voices')
        return response.json()
      })
      .then((data) => {
        setVoices(data.voices)
        const firstEnglish = data.voices.find((item) => item.language === 'en-US')
        if (firstEnglish) setVoice(firstEnglish.name)
      })
      .catch(() => setError('Unable to connect to the server'))
  }, [])

  const languages = useMemo(
    () => voices.filter((item, index, list) => list.findIndex((entry) => entry.language === item.language) === index),
    [voices],
  )
  const availableVoices = voices.filter((item) => item.language === language)
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0

  function handleLanguageChange(nextLanguage) {
    setLanguage(nextLanguage)
    const firstVoice = voices.find((item) => item.language === nextLanguage)
    setVoice(firstVoice?.name || '')
    setError('')
  }

  async function generateSpeech(event) {
    event.preventDefault()
    setError('')
    setAudioUrl('')

    if (!text.trim()) {
      setError('Please enter some text.')
      return
    }
    if (text.length > MAX_CHARACTERS) {
      setError(`Text must not exceed ${MAX_CHARACTERS} characters.`)
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language, voice }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Speech generation failed')
      setAudioUrl(data.audioUrl)
    } catch (requestError) {
      setError(requestError.message === 'Failed to fetch'
        ? 'Network error. Please check your connection.'
        : requestError.message)
    } finally {
      setLoading(false)
    }
  }

  function clearText() {
    setText('')
    setAudioUrl('')
    setError('')
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">Aa</span>
          <span>Voxify</span>
        </div>
        <span className="status"><i /> API connected</span>
      </header>

      <section className="workspace">
        <form className="editor-panel" onSubmit={generateSpeech}>
          <div className="panel-heading">
            <div>
              <p className="eyebrow">TEXT TO SPEECH</p>
              <h1>Create natural audio</h1>
            </div>
            <button className="clear-button" type="button" onClick={clearText}>Clear</button>
          </div>

          <label className="field-label" htmlFor="speech-text">Enter your text</label>
          <div className="text-area-wrap">
            <textarea
              id="speech-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Type or paste text here..."
              maxLength={MAX_CHARACTERS + 100}
            />
            <div className="text-meta">
              <span>{wordCount} words</span>
              <span className={text.length > MAX_CHARACTERS ? 'over-limit' : ''}>
                {text.length}/{MAX_CHARACTERS}
              </span>
            </div>
          </div>

          <div className="selectors">
            <label>
              <span className="field-label">Language</span>
              <select value={language} onChange={(event) => handleLanguageChange(event.target.value)}>
                {languages.map((item) => (
                  <option key={item.language} value={item.language}>
                    {item.language === 'en-US' ? 'English (US)'
                      : item.language === 'hi-IN' ? 'Hindi'
                      : item.language === 'gu-IN' ? 'Gujarati'
                      : item.language === 'mr-IN' ? 'Marathi'
                      : item.language === 'es-ES' ? 'Spanish'
                      : item.language === 'fr-FR' ? 'French'
                      : 'German'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">Voice</span>
              <select value={voice} onChange={(event) => setVoice(event.target.value)}>
                {availableVoices.map((item) => (
                  <option key={item.name} value={item.name}>{item.name}</option>
                ))}
              </select>
            </label>
          </div>

          {error && <div className="error-message" role="alert">{error}</div>}

          <button className="generate-button" type="submit" disabled={loading}>
            {loading ? <><span className="spinner" /> Generating...</> : 'Generate speech'}
          </button>
        </form>

        <aside className="preview-panel">
          <p className="eyebrow">YOUR AUDIO</p>
          {audioUrl ? (
            <div className="audio-result">
              <div className="waveform" aria-hidden="true">
                {[18, 32, 46, 28, 58, 40, 68, 50, 74, 44, 62, 36, 54, 24, 42, 30, 20].map((height, index) => (
                  <span key={index} style={{ height }} />
                ))}
              </div>
              <audio controls src={audioUrl} />
              <a className="download-button" href={audioUrl} download>
                Download MP3
              </a>
            </div>
          ) : (
            <div className="empty-preview">
              <div className="sound-icon" aria-hidden="true">
                <span /><span /><span /><span />
              </div>
              <h2>Ready to create</h2>
              <p>Your generated audio will appear here.</p>
            </div>
          )}
        </aside>
      </section>
    </main>
  )
}

export default App
