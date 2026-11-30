import { useState, useRef, useEffect } from 'react'
import { createWorker } from 'tesseract.js'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [otvoreno, setOtvoreno] = useState(false)
  const [status, setStatus] = useState('Pokrećem kameru...')
  const [procitanoUživo, setProcitanoUživo] = useState('')

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const workerRef = useRef(null)
  const aktivanRef = useRef(false)

  // Pokretanje kamere i Tesseract radnika kada se otvori skener
  useEffect(() => {
    if (!otvoreno) return

    aktivanRef.current = true
    let intervalId = null

    async function pokreniSve() {
      try {
        setStatus('Otvaram zadnju kameru...')
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        })

        if (!aktivanRef.current) {
          stream.getTracks().forEach(t => t.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }

        setStatus('Učitavam skener...')
        const worker = await createWorker('srp_latn')

        await worker.setParameters({
          tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ČĆŽŠĐ',
        })
        workerRef.current = worker

        setStatus('Uperi okvir tačno na tablicu')

        // Skeniraj frejm iz kamere na svakih 900ms
        let obradaUToku = false
        intervalId = setInterval(async () => {
          if (!aktivanRef.current || obradaUToku || !videoRef.current || !workerRef.current) return
          if (videoRef.current.readyState !== 4) return

          obradaUToku = true
          try {
            const slikaZaOcr = iseciOkvirIzVidea(videoRef.current)
            if (!slikaZaOcr) {
              obradaUToku = false
              return
            }

            const { data: { text } } = await workerRef.current.recognize(slikaZaOcr)
            const cisto = text.toUpperCase().replace(/[^A-ZČĆŽŠĐ0-9]/g, '')
            if (cisto.length >= 3) {
              setProcitanoUživo(cisto.slice(0, 10))
            }

            const tablica = pronadjiSrpskuTablicu(text)
            if (tablica && aktivanRef.current) {
              // Uspešno prepoznato! Zatvaramo kameru i upisujemo rezultat
              zatvoriSkener()
              onSkenirano(tablica)
            }
          } catch (e) {
            // Ignoriši pojedinačne greške frejma
          } finally {
            obradaUToku = false
          }
        }, 900)

      } catch (err) {
        console.error(err)
        setStatus('Greška: Dozvolite pristup kameri u Chrome-u.')
      }
    }

    pokreniSve()

    return () => {
      if (intervalId) clearInterval(intervalId)
      zaustaviResurse()
    }
  }, [otvoreno])

  const zaustaviResurse = () => {
    aktivanRef.current = false
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (workerRef.current) {
      workerRef.current.terminate()
      workerRef.current = null
    }
  }

  const zatvoriSkener = () => {
    zaustaviResurse()
    setOtvoreno(false)
    setProcitanoUživo('')
  }

  // Iseca tačno onaj deo slike koji portir vidi unutar zelenog okvira na ekranu
  const iseciOkvirIzVidea = (video) => {
    const vw = video.videoWidth
    const vh = video.videoHeight
    if (!vw || !vh) return null

    // Okvir zauzima srednjih 75% širine i 22% visine videa
    const cropW = vw * 0.75
    const cropH = vh * 0.22
    const startX = (vw - cropW) / 2
    const startY = (vh - cropH) / 2

    const canvas = document.createElement('canvas')
    canvas.width = 700
    canvas.height = Math.round(700 * (cropH / cropW))

    const ctx = canvas.getContext('2d')
    ctx.filter = 'grayscale(100%) contrast(220%) brightness(110%)'
    ctx.drawImage(video, startX, startY, cropW, cropH, 0, 0, canvas.width, canvas.height)

    return canvas.toDataURL('image/jpeg', 0.9)
  }

  // Traži obrazac srpske tablice (npr. NS123AB ili BG1234CD)
  const pronadjiSrpskuTablicu = (siroviTekst) => {
    const cistTekst = siroviTekst
      .toUpperCase()
      .replace(/[^A-ZČĆŽŠĐ0-9]/g, '')

    const srpskaTablicaRegex = /[A-ZČĆŽŠĐ]{2}[0-9]{3,4}[A-ZČĆŽŠĐ]{2}/
    const pogodak = cistTekst.match(srpskaTablicaRegex)

    if (pogodak) {
      return ocistiTablicu(pogodak[0])
    }
    return null
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOtvoreno(true)}
        style={{
          padding: '8px 14px',
          backgroundColor: '#2563eb',
          color: 'white',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          whiteSpace: 'nowrap'
        }}
      >
        📷 Skeniraj
      </button>

      {otvoreno && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'black',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          {/* Gornja traka sa statusom i dugmetom za zatvaranje */}
          <div style={{
            padding: '16px 20px',
            backgroundColor: 'rgba(0,0,0,0.75)',
            color: 'white',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 2
          }}>
            <span style={{ fontSize: 15, fontWeight: 'bold' }}>{status}</span>
            <button
              type="button"
              onClick={zatvoriSkener}
              style={{
                padding: '8px 16px',
                backgroundColor: '#dc2626',
                color: 'white',
                border: 'none',
                borderRadius: 6,
                fontWeight: 'bold',
                fontSize: 15,
                cursor: 'pointer'
              }}
            >
              ✕ Zatvori
            </button>
          </div>

          {/* Video uživo + zeleni okvir za ciljanje u sredini */}
          <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />

            {/* Okvir za tablicu */}
            <div style={{
              position: 'absolute',
              width: '78%',
              height: '18%',
              maxWidth: 420,
              maxHeight: 110,
              border: '3px solid #22c55e',
              borderRadius: 10,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingBottom: 6
            }}>
              <span style={{
                backgroundColor: 'rgba(0,0,0,0.7)',
                color: '#86efac',
                fontSize: 12,
                padding: '2px 8px',
                borderRadius: 4
              }}>
                Smesti tablicu unutar zelenog okvira
              </span>
            </div>
          </div>

          {/* Donja traka koja prikazuje šta skener trenutno vidi uživo */}
          <div style={{
            padding: 16,
            backgroundColor: 'rgba(0,0,0,0.85)',
            color: '#d1d5db',
            textAlign: 'center',
            fontSize: 14,
            zIndex: 2
          }}>
            {procitanoUživo ? (
              <span>Vidim: <strong style={{ color: 'white', letterSpacing: 1 }}>{procitanoUživo}</strong></span>
            ) : (
              <span>Tražim slova i brojeve...</span>
            )}
          </div>
        </div>
      )}
    </>
  )
}
