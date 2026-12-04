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

  const handleSlika = async (e) => {
    const file = e.target.files ? e.target.files[0] : null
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