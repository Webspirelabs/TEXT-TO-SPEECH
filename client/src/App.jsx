import { useState } from 'react'
import './App.css'

const MAX_CHARACTERS = 10000

function App() {
  const [text, setText] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0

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
        body: JSON.stringify({ text }),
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
              placeholder="Type or paste text in any language..."
              maxLength={MAX_CHARACTERS}
            />
            <div className="text-meta">
              <span>{wordCount} words</span>
              <span className={text.length > MAX_CHARACTERS ? 'over-limit' : ''}>
                {text.length}/{MAX_CHARACTERS}
              </span>
            </div>
          </div>

          <div className="auto-detect-note">
            Language is detected automatically. Mixed-language text is handled segment by segment.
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
              <a className="download-button" href={audioUrl} download="voxify-speech.mp3">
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
