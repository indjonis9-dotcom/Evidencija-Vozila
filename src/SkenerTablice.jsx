import { useState, useRef, useEffect } from 'react'
import { createWorker } from 'tesseract.js'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [otvoreno, setOtvoreno] = useState(false)
  const [status, setStatus] = useState('Pokrećem kameru...')
  const [procitanoUživo, setProcitanoUživo] = useState('')
  const [predlog, setPredlog] = useState(null) // fallback predlog
  const [cekanje, setCekanje] = useState(false)

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const workerRef = useRef(null)
  const aktivanRef = useRef(false)
  const startTimeRef = useRef(null)
  const audioRef = useRef(null)

  // Pripremi zvuk (kratak beep)
  useEffect(() => {
    // Kreiramo beep preko Web Audio API (bez spoljnog fajla)
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (AudioContext) {
        const ctx = new AudioContext()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.frequency.value = 880
        gain.gain.value = 0.1
        audioRef.current = { ctx, osc, gain }
      }
    } catch (e) {
      // ignore
    }
  }, [])

  const pustiZvuk = () => {
    try {
      const a = audioRef.current
      if (!a) return
      a.osc.start()
      a.osc.stop(a.ctx.currentTime + 0.15)
    } catch (e) {
      // ignore
    }
  }

  // Pokretanje kamere i Tesseract radnika kada se otvori skener
  useEffect(() => {
    if (!otvoreno) return

    aktivanRef.current = true
    startTimeRef.current = Date.now()
    let intervalId = null
    let timeoutId = null

    // Ako 12 sekundi nema rezultata — predloži ručni unos
    timeoutId = setTimeout(() => {
      if (aktivanRef.current) {
        setCekanje(true)
        setStatus('Nije prepoznato — probajte iz blizine ili unesite ručno.')
      }
    }, 12000)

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
              pustiZvuk()
              clearTimeout(timeoutId)
              zatvoriSkener()
              onSkenirano(tablica)
              return
            }

            // Fallback: ako regex ne nađe, ali ima 7-8 znakova — predloži
            if (!tablica && cisto.length >= 7 && cisto.length <= 9 && aktivanRef.current) {
              // Proveri da li već imamo predlog — da ne prikazujemo stalno isto
              if (cisto !== predlog) {
                setPredlog(cisto)
                setStatus(`Možda: ${cisto}? Klikni "Potvrdi" ili nastavi da tražiš.`)
              }
            }
          } catch (e) {
            // Ignoriši pojedinačne greške frejma
          } finally {
            obradaUToku = false
          }
        }, 1200)

      } catch (err) {
        console.error(err)
        setStatus('Greška: Dozvolite pristup kameri u Chrome-u.')
      }
    }

    pokreniSve()

    return () => {
      if (intervalId) clearInterval(intervalId)
      if (timeoutId) clearTimeout(timeoutId)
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
    setPredlog(null)
    setCekanje(false)
  }

  const handlePotvrdiPredlog = () => {
    if (predlog) {
      pustiZvuk()
      zatvoriSkener()
      onSkenirano(ocistiTablicu(predlog))
    }
  }

  const handleRucno = () => {
    zatvoriSkener()
    // onSkenirano ne zovemo — samo zatvaramo, portir nastavlja ručno
  }

  const iseciOkvirIzVidea = (video) => {
    const vw = video.videoWidth
    const vh = video.videoHeight
    if (!vw || !vh) return null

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

  const pronadjiSrpskuTablicu = (siroviTekst) => {
    const cistTekst = siroviTekst
      .toUpperCase()
      .replace(/[^A-ZČĆŽŠĐ0-9]/g, '')

    // Prvo probaj stroži format: 2 slova + 3 broja + 2 slova
    const format3 = /[A-ZČĆŽŠĐ]{2}[0-9]{3}[A-ZČĆŽŠĐ]{2}/
    const pogodak3 = cistTekst.match(format3)
    if (pogodak3) return ocistiTablicu(pogodak3[0])

    // Zatim format: 2 slova + 4 broja + 2 slova
    const format4 = /[A-ZČĆŽŠĐ]{2}[0-9]{4}[A-ZČĆŽŠĐ]{2}/
    const pogodak4 = cistTekst.match(format4)
    if (pogodak4) return ocistiTablicu(pogodak4[0])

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
          <div style={{
            padding: '16px 20px',
            backgroundColor: 'rgba(0,0,0,0.75)',
            color: 'white',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 2
          }}>
            <span style={{ fontSize: 14, fontWeight: 'bold' }}>{status}</span>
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

          <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />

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

          <div style={{
            padding: 16,
            backgroundColor: 'rgba(0,0,0,0.85)',
            color: '#d1d5db',
            textAlign: 'center',
            fontSize: 14,
            zIndex: 2
          }}>
            {cekanje ? (
              <div>
                <p style={{ margin: '0 0 10px 0', color: '#fbbf24' }}>
                  Nije prepoznato. Probajte iz blizine ili unesite ručno.
                </p>
                <button
                  type="button"
                  onClick={handleRucno}
                  style={{ padding: '8px 16px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}
                >
                  Unesi ručno
                </button>
              </div>
            ) : predlog ? (
              <div>
                <p style={{ margin: '0 0 10px 0' }}>
                  Vidim: <strong style={{ color: 'white', letterSpacing: 1 }}>{predlog}</strong>
                </p>
                <button
                  type="button"
                  onClick={handlePotvrdiPredlog}
                  style={{ padding: '8px 16px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 'bold' }}
                >
                  ✓ Potvrdi
                </button>
              </div>
            ) : procitanoUživo ? (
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