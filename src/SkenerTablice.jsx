import { useState, useRef } from 'react'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [skeniram, setSkeniram] = useState(false)
  const [status, setStatus] = useState('')
  const fileInputRef = useRef(null)

  const smanjiSliku = (file) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxSirina = 900
        const skala = Math.min(1, maxSirina / img.width)
        canvas.width = img.width * skala
        canvas.height = img.height * skala

        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
        resolve(base64)
      }
      img.src = URL.createObjectURL(file)
    })
  }

  const handleSlika = async (e) => {
    const file = e.target.files ? e.target.files[0] : null
    if (!file) return

    setSkeniram(true)
    setStatus('Prepoznajem tablicu...')

    try {
      const base64Slika = await smanjiSliku(file)

      // Šaljemo na našu Vercel serverless funkciju (ne direktno Google-u)
      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Slika })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Greška na serveru')
      }

      const odgovor = data.tablica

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
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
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

      <button
        type="button"
        disabled={skeniram}
        onClick={() => fileInputRef.current?.click()}
        style={{
          padding: '8px 14px',
          backgroundColor: skeniram ? '#9ca3af' : '#2563eb',
          color: 'white',
          border: 'none',
          borderRadius: 6,
          cursor: skeniram ? 'wait' : 'pointer',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          whiteSpace: 'nowrap'
        }}
      >
        📷 {skeniram ? 'Čitam...' : 'Slikaj'}
      </button>

      {status && (
        <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>
          {status}
        </div>
      )}
    </div>
  )
}