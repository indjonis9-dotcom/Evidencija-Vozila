import { useState, useRef } from 'react'
import { createWorker } from 'tesseract.js'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [skeniram, setSkeniram] = useState(false)
  const [status, setStatus] = useState('')
  const fileInputRef = useRef(null)

  const pripremiSliku = (file) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxSirina = 1000
        const skala = Math.min(1, maxSirina / img.width)
        canvas.width = img.width * skala
        canvas.height = img.height * skala

        const ctx = canvas.getContext('2d')
        ctx.filter = 'grayscale(100%) contrast(160%)'
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.9))
      }
      img.src = URL.createObjectURL(file)
    })
  }

  const handleSlika = async (e) => {
    const file = e.target.files ? e.target.files[0] : null
    if (!file) return

    setSkeniram(true)
    setStatus('Čitam tablicu...')

    try {
      const obradjenaSlika = await pripremiSliku(file)

      const worker = await createWorker('eng')
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ČĆŽŠĐ',
      })

      const { data: { text } } = await worker.recognize(obradjenaSlika)
      await worker.terminate()

      const linije = text.split('\n').map(l => ocistiTablicu(l)).filter(l => l.length >= 4)
      const sortirane = linije.sort((a, b) => b.length - a.length)
      const pronadjenaTablica = sortirane.length > 0 ? sortirane[0] : ocistiTablicu(text)

      if (pronadjenaTablica) {
        onSkenirano(pronadjenaTablica)
        setStatus('')
      } else {
        setStatus('Nisam uspeo da pročitam. Pokušajte ponovo bliže tablici.')
      }
    } catch (err) {
      console.error(err)
      setStatus('Greška pri skeniranju.')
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
