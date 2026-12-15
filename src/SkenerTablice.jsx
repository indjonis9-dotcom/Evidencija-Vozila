import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material'
import { ocistiTablicu } from './tablicaHelper'

export default function SkenerTablice({ onSkenirano }) {
  const [skeniram, setSkeniram] = useState(false)
  const [status, setStatus] = useState('')
  const [kamera, setKamera] = useState(null)
  const [lampaPodrzana, setLampaPodrzana] = useState(false)
  const [lampaUkljucena, setLampaUkljucena] = useState(false)
  const videoRef = useRef(null)

  const poveziVideo = useCallback((video) => {
    videoRef.current = video
    if (!video || !kamera) return

    video.srcObject = kamera
    video.play().catch((error) => {
      setStatus(`Video sa kamere nije moguće prikazati: ${error.message || 'pokušajte ponovo.'}`)
    })
  }, [kamera])

  useEffect(() => {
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
    <Box sx={{ display: 'inline-block' }}>
      {!kamera && (
        <Button
          type="button"
          variant="contained"
          disabled={skeniram}
          onClick={otvoriKameru}
          startIcon={skeniram ? <CircularProgress size={18} color="inherit" /> : null}
          sx={{ whiteSpace: 'nowrap' }}
        >
          {skeniram ? 'Čitam...' : '📷 Otvori kameru'}
        </Button>
      )}

      <Dialog
        open={Boolean(kamera)}
        onClose={() => {
          if (!skeniram) zatvoriKameru()
        }}
        maxWidth="md"
        fullWidth
        aria-labelledby="skener-tablice-naslov"
        slotProps={{ paper: { sx: { bgcolor: 'grey.900', color: 'common.white' } } }}
      >
        <DialogTitle id="skener-tablice-naslov">Skeniranje registarske tablice</DialogTitle>
        <DialogContent>
          <Box
            component="video"
            ref={poveziVideo}
            autoPlay
            muted
            playsInline
            sx={{
              display: 'block',
              width: '100%',
              maxHeight: '70vh',
              aspectRatio: '16 / 10',
              objectFit: 'cover',
              bgcolor: 'common.black',
              borderRadius: 1,
            }}
          />
          {!lampaPodrzana && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              Lampa nije podržana u ovom pregledaču ili na ovom uređaju.
            </Alert>
          )}
          {status && (
            <Alert severity={status.includes('nije') || status.startsWith('Greška') ? 'error' : 'info'} sx={{ mt: 1.5 }}>
              {status}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: '100%' }}>
            {lampaPodrzana && (
              <Button
                type="button"
                variant="outlined"
                color={lampaUkljucena ? 'warning' : 'inherit'}
                onClick={promeniLampu}
              >
                {lampaUkljucena ? '🔦 Isključi lampu' : '🔦 Uključi lampu'}
              </Button>
            )}
            <Button
              type="button"
              variant="contained"
              color="success"
              disabled={skeniram}
              onClick={slikajIzKamere}
              startIcon={skeniram ? <CircularProgress size={18} color="inherit" /> : null}
            >
              {skeniram ? 'Čitam...' : 'Slikaj i prepoznaj'}
            </Button>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              disabled={skeniram}
              onClick={zatvoriKameru}
            >
              Zatvori kameru
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      {status && !kamera && (
        <Alert severity={status.includes('nije') || status.startsWith('Greška') ? 'error' : 'info'} sx={{ mt: 1 }}>
          {status}
        </Alert>
      )}
    </Box>
  )
}