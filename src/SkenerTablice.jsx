import { useEffect, useRef, useState } from 'react'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [skeniram, setSkeniram] = useState(false)
  const [status, setStatus] = useState('')
  const [kamera, setKamera] = useState(null)
  const [lampaPodrzana, setLampaPodrzana] = useState(false)
  const [lampaUkljucena, setLampaUkljucena] = useState(false)
  const fileInputRef = useRef(null)
  const videoRef = useRef(null)

  useEffect(() => {
    if (kamera && videoRef.current) {
      videoRef.current.srcObject = kamera
    }

    return () => {
      kamera?.getTracks().forEach((track) => track.stop())
    }
  }, [kamera])

  const smanjiSliku = (file) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        // Smanjujemo na 600px da bi izbegli 413 grešku (Vercel limit 4.5MB)
        const maxSirina = 600
        const skala = Math.min(1, maxSirina / img.width)
        canvas.width = img.width * skala
        canvas.height = img.height * skala

        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        // Kvalitet 0.6 drastično smanjuje veličinu fajla
        const base64 = canvas.toDataURL('image/jpeg', 0.6).split(',')[1]
        resolve(base64)
      }
      img.src = URL.createObjectURL(file)
    })
  }

  const prepoznajSliku = async (file) => {
    if (!file) return

    setSkeniram(true)
    setStatus('Prepoznajem tablicu...')

    try {
      const base64Slika = await smanjiSliku(file)

      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Slika })
      })

      // PRVO proveravamo status, pa tek onda parsiranje
      if (!response.ok) {
        const tekstGreske = await response.text()
        console.error('Server greška:', tekstGreske)
        throw new Error(`Greška na serveru (status ${response.status}). Pokušajte ponovo.`)
      }

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error)
      }

      const odgovor = data.tablica || ''

      if (!odgovor || odgovor.toUpperCase().includes('NEMA')) {
        setStatus('Tablica nije pronađena na slici. Pokušajte ponovo.')
      } else {
        const cistaTablica = ocistiTablicu(odgovor)
        onSkenirano(cistaTablica)
        setStatus('')
      }
    } catch (err) {
      console.error('Greška:', err)
      setStatus(err.message || 'Greška pri čitanju.')
    } finally {
      setSkeniram(false)
    }
  }

  const handleSlika = async (e) => {
    const file = e.target.files ? e.target.files[0] : null
    await prepoznajSliku(file)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const otvoriKameru = async () => {
    setStatus('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Pregledač ne podržava direktan pristup kameri.')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      const track = stream.getVideoTracks()[0]
      const capabilities = track.getCapabilities?.()
      setLampaPodrzana(Boolean(capabilities?.torch))
      setLampaUkljucena(false)
      setKamera(stream)
    } catch (error) {
      setStatus(`Kameru nije moguće otvoriti: ${error.message || 'provjerite dozvolu za kameru.'}`)
    }
  }

  const zatvoriKameru = () => {
    kamera?.getTracks().forEach((track) => track.stop())
    setKamera(null)
    setLampaPodrzana(false)
    setLampaUkljucena(false)
  }

  const promeniLampu = async () => {
    const track = kamera?.getVideoTracks()[0]
    if (!track) return

    const novoStanje = !lampaUkljucena
    try {
      await track.applyConstraints({ advanced: [{ torch: novoStanje }] })
      setLampaUkljucena(novoStanje)
      setStatus('')
    } catch (error) {
      setStatus(`Lampu nije moguće ${novoStanje ? 'uključiti' : 'isključiti'}: ${error.message}`)
    }
  }

  const slikajIzKamere = async () => {
    const video = videoRef.current
    if (!video?.videoWidth || !video.videoHeight) {
      setStatus('Kamera se još učitava. Pokušajte ponovo za trenutak.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) {
      setStatus('Sliku iz kamere nije moguće sačuvati.')
      return
    }

    const file = new File([blob], 'tablica.jpg', { type: 'image/jpeg' })
    zatvoriKameru()
    await prepoznajSliku(file)
  }

  return (
    <div style={{ display: 'inline-block' }}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleSlika}
        style={{ display: 'none' }}
      />

      {!kamera ? (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={skeniram}
            onClick={otvoriKameru}
            style={{
              padding: '8px 14px',
              backgroundColor: skeniram ? '#9ca3af' : '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: 6,
              cursor: skeniram ? 'wait' : 'pointer',
              fontWeight: 'bold',
              whiteSpace: 'nowrap'
            }}
          >
            📷 {skeniram ? 'Čitam...' : 'Otvori kameru'}
          </button>
          <button
            type="button"
            disabled={skeniram}
            onClick={() => fileInputRef.current?.click()}
            style={{ padding: '8px 14px', border: '1px solid #ccc', borderRadius: 6, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            Slikaj preko uređaja
          </button>
        </div>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            backgroundColor: 'rgba(0,0,0,0.88)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            style={{
              width: 'min(92vw, 900px)',
              backgroundColor: 'white',
              borderRadius: 12,
              padding: 16,
              boxShadow: '0 14px 40px rgba(0,0,0,0.4)',
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              style={{
                display: 'block',
                width: '100%',
                maxHeight: '70vh',
                aspectRatio: '16 / 10',
                objectFit: 'cover',
                backgroundColor: '#111',
                borderRadius: 8,
              }}
            />
            {!lampaPodrzana && (
              <p style={{ fontSize: 16, color: '#666', margin: '10px 0' }}>
                Lampa nije podržana u ovom pregledaču ili na ovom uređaju.
              </p>
            )}
            {status && (
              <p style={{ fontSize: 16, color: '#dc2626', margin: '8px 0', fontWeight: 'bold' }}>
                {status}
              </p>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              {lampaPodrzana && (
                <button
                  type="button"
                  onClick={promeniLampu}
                  style={{ padding: '14px 18px', border: '2px solid #ccc', borderRadius: 8, cursor: 'pointer', fontSize: 18, fontWeight: 'bold' }}
                >
                  {lampaUkljucena ? '🔦 Isključi lampu' : '🔦 Uključi lampu'}
                </button>
              )}
              <button
                type="button"
                disabled={skeniram}
                onClick={slikajIzKamere}
                style={{ padding: '14px 18px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 18, fontWeight: 'bold' }}
              >
                {skeniram ? 'Čitam...' : 'Slikaj i prepoznaj'}
              </button>
              <button
                type="button"
                disabled={skeniram}
                onClick={zatvoriKameru}
                style={{ padding: '14px 18px', border: '2px solid #ccc', borderRadius: 8, cursor: 'pointer', fontSize: 18, fontWeight: 'bold' }}
              >
                Zatvori kameru
              </button>
            </div>
          </div>
        </div>
      )}

      {status && (
        <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>
          {status}
        </div>
      )}
    </div>
  )
}