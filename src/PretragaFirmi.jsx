import { useState, useEffect, useRef } from 'react'
import { Add, Clear } from '@mui/icons-material'
import { Box, Button, ButtonBase, IconButton, Paper, Stack, TextField, Typography } from '@mui/material'
import { supabase } from './supabaseClient'

export default function PretragaFirmi({ vrednost, onPromena, placeholder = 'Ukucaj naziv firme...' }) {
  const [tekst, setTekst] = useState('')
  const [firme, setFirme] = useState([])
  const [prikaziListu, setPrikaziListu] = useState(false)
  const [izabranaFirma, setIzabranaFirma] = useState(null)
  const [dodajemNovu, setDodajemNovu] = useState(false)
  const wrapperRef = useRef(null)

  // Učitaj sve firme
  useEffect(() => {
    async function ucitaj() {
      const { data, error } = await supabase
        .from('firme')
        .select('id, naziv')
        .eq('aktivan', true)
        .order('naziv')
      if (!error) setFirme(data || [])
    }
    ucitaj()
  }, [])

  // Ako je vrednost promenjena spolja
  useEffect(() => {
    if (!vrednost) {
      setTekst('')
      setIzabranaFirma(null)
    } else {
      const f = firme.find(x => x.id === vrednost)
      if (f) {
        setIzabranaFirma(f)
        setTekst(f.naziv)
      }
    }
  }, [vrednost, firme])

  // Zatvori listu kada klikneš van
  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setPrikaziListu(false)
        setDodajemNovu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filtrirane = tekst.trim()
    ? firme.filter(f => f.naziv.toLowerCase().includes(tekst.toLowerCase()))
    : firme.slice(0, 20)

  const handleIzbor = (firma) => {
    setIzabranaFirma(firma)
    setTekst(firma.naziv)
    setPrikaziListu(false)
    setDodajemNovu(false)
    onPromena(firma.id)
  }

  const handleOcisti = () => {
    setTekst('')
    setIzabranaFirma(null)
    onPromena('')
    setDodajemNovu(false)
  }

  const handleDodajNovu = async () => {
    const naziv = tekst.trim()
    if (!naziv) return

    setDodajemNovu(true)

    const { data, error } = await supabase
      .from('firme')
      .insert({
        naziv: naziv,
        kategorija: 'dnevni',
        aktivan: true,
      })
      .select()
      .single()

    if (error) {
      alert('Greška pri dodavanju firme: ' + error.message)
      setDodajemNovu(false)
      return
    }

    // Osveži listu firmi
    const { data: noveFirme } = await supabase
      .from('firme')
      .select('id, naziv')
      .eq('aktivan', true)
      .order('naziv')
    if (noveFirme) setFirme(noveFirme)

    // Izaberi novu firmu
    setIzabranaFirma(data)
    setTekst(data.naziv)
    setPrikaziListu(false)
    setDodajemNovu(false)
    onPromena(data.id)
  }

  return (
    <Box ref={wrapperRef} sx={{ position: 'relative' }}>
      <TextField
        fullWidth
        value={tekst}
        onChange={(e) => {
          setTekst(e.target.value)
          setPrikaziListu(true)
          if (izabranaFirma) {
            setIzabranaFirma(null)
            onPromena('')
          }
        }}
        onFocus={() => setPrikaziListu(true)}
        placeholder={placeholder}
        slotProps={{
          htmlInput: { 'aria-label': 'Firma' },
          input: {
            endAdornment: tekst ? (
              <IconButton type="button" aria-label="Obriši firmu" onClick={handleOcisti} edge="end" size="small">
                <Clear fontSize="small" />
              </IconButton>
            ) : null,
          },
        }}
      />

      {prikaziListu && (
        <Paper
          elevation={8}
          sx={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            maxHeight: 300,
            overflowY: 'auto',
            zIndex: 1000,
            mt: 0.5,
          }}
        >
          {filtrirane.length === 0 ? (
            <Box sx={{ p: 1.5 }}>
              <Typography color="text.secondary" fontStyle="italic" sx={{ mb: 1 }}>
                Nema rezultata za "{tekst}"
              </Typography>
              {tekst.trim() && (
                <Button
                  type="button"
                  fullWidth
                  variant="contained"
                  color="success"
                  startIcon={<Add />}
                  onClick={handleDodajNovu}
                  disabled={dodajemNovu}
                >
                  {dodajemNovu ? 'Dodajem...' : `Dodaj dnevnu firmu "${tekst.trim()}"`}
                </Button>
              )}
            </Box>
          ) : (
            <>
              {filtrirane.map(f => (
                <ButtonBase
                  component="button"
                  type="button"
                  key={f.id}
                  onClick={() => handleIzbor(f)}
                  sx={{
                    display: 'block',
                    width: '100%',
                    p: 1.5,
                    borderBottom: 1,
                    borderColor: 'divider',
                    textAlign: 'left',
                    bgcolor: izabranaFirma?.id === f.id ? 'action.selected' : 'background.paper',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  {f.naziv}
                </ButtonBase>
              ))}
              {tekst.trim() && !filtrirane.some(f => f.naziv.toLowerCase() === tekst.toLowerCase()) && (
                <Stack sx={{ p: 1, borderTop: 1, borderColor: 'divider' }}>
                  <Button
                    type="button"
                    variant="contained"
                    color="success"
                    startIcon={<Add />}
                    onClick={handleDodajNovu}
                    disabled={dodajemNovu}
                  >
                    {dodajemNovu ? 'Dodajem...' : `Dodaj novu firmu "${tekst.trim()}"`}
                  </Button>
                </Stack>
              )}
            </>
          )}
        </Paper>
      )}
    </Box>
  )
}