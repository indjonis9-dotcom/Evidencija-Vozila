import { useState, useRef } from 'react'
import { createWorker } from 'tesseract.js'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [skeniram, setSkeniram] = useState(false)
  const [status, setStatus] = useState('')
  const fileInputRef = useRef(null)

  // 1. Isecanje samo središnjeg dela slike (gde portir nacilja tablicu) + pojačavanje kontrasta
  const pripremiSliku = (file) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        
        // Uzimamo centralnih 70% širine i centralnih 30% visine slike (oblik tablice)
        const cropWidth = img.width * 0.7
        const cropHeight = img.height * 0.3
        const startX = (img.width - cropWidth) / 2
        const startY = (img.height - cropHeight) / 2

        const maxSirina = 800
        const skala = Math.min(1, maxSirina / cropWidth)
        canvas.width = cropWidth * skala
        canvas.height = cropHeight * skala

        const ctx = canvas.getContext('2d')
        // Jako pojačanje kontrasta da crna slova na beloj tablici budu kristalno jasna
        ctx.filter = 'grayscale(100%) contrast(220%) brightness(110%)'
        ctx.drawImage(
          img,
          startX, startY, cropWidth, cropHeight,
          0, 0, canvas.width, canvas.height
        )
        resolve(canvas.toDataURL('image/jpeg', 0.95))
      }
      img.src = URL.createObjectURL(file)
    })
  }

  // 2. Pametno pronalaženje srpske tablice u tekstu (npr. NS123AB ili BG1234CD)
  const pronadjiSrpskuTablicu = (siroviTekst) => {
    // Očistimo sve razmake, crtice, tačke i prebacimo u velika slova
    const cistTekst = siroviTekst
      .toUpperCase()
      .replace(/[^A-ZČĆŽŠĐ0-9]/g, '')

    // Tražimo obrazac: 2 slova + 3 ili 4 cifre + 2 slova (standardne srpske tablice)
    const srpskaTablicaRegex = /[A-ZČĆŽŠĐ]{2}[0-9]{3,4}[A-ZČĆŽŠĐ]{2}/
    const pogodak = cistTekst.match(srpskaTablicaRegex)

    if (pogodak) {
      return ocistiTablicu(pogodak)
    }

    // Rezervna opcija za strane tablice ili prikolice (ako nije standardni SRB format)
    const linije = siroviTekst
      .split('\n')
      .map(l => ocistiTablicu(l))
      .filter(l => l.length >= 5 && l.length <= 9 && /[0-9]/.test(l) && /[A-Z]/.test(l))

    return linije.length > 0 ? linije : null
  }

  const handleSlika = async (e) => {
    const file = e.target.files ? e.target.files : null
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

      const tablica = pronadjiSrpskuTablicu(text)

      if (tablica) {
        onSkenirano(tablica)
        setStatus('')
      } else {
        setStatus('Tablica nije prepoznata. Približite kameru sredini tablice.')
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
