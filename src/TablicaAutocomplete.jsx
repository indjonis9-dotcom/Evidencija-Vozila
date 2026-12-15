import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, ButtonBase, Paper, TextField, Typography } from '@mui/material'
import { supabase } from './supabaseClient'
import { kljucZaPoredjenjeTablice, ocistiTablicu } from './tablicaHelper'

export default function TablicaAutocomplete({ value, onChange, placeholder, required = false }) {
  const [tablice, setTablice] = useState([])
  const [otvorena, setOtvorena] = useState(false)
  const [potvrdjenRazlicitUnos, setPotvrdjenRazlicitUnos] = useState(null)
  const wrapperRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    async function ucitajTablice() {
      const { data, error } = await supabase
        .from('vozila')
        .select('tablica')
        .order('tablica')

      if (!error) {
        setTablice([...new Set((data || []).map((vozilo) => vozilo.tablica).filter(Boolean))])
      }
    }

    ucitajTablice()
  }, [])

  useEffect(() => {
    function zatvoriSpolja(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOtvorena(false)
      }
    }

    document.addEventListener('mousedown', zatvoriSpolja)
    return () => document.removeEventListener('mousedown', zatvoriSpolja)
  }, [])

  const tekst = kljucZaPoredjenjeTablice(value)
  const unetaTablica = ocistiTablicu(value)
  const predlozi = tablice
    .filter((tablica) => kljucZaPoredjenjeTablice(tablica).includes(tekst))
    .slice(0, 12)
  const varijante = tekst.length >= 5
    ? tablice.filter((tablica) => (
      kljucZaPoredjenjeTablice(tablica) === tekst &&
      ocistiTablicu(tablica) !== unetaTablica
    ))
    : []
  const zahtevaPotvrdu = varijante.length > 0 && potvrdjenRazlicitUnos !== unetaTablica

  useEffect(() => {
    inputRef.current?.setCustomValidity(
      zahtevaPotvrdu
        ? 'Izaberite postojeću tablicu ili potvrdite da je ovo drugo vozilo.'
        : '',
    )
  }, [zahtevaPotvrdu])

  const izaberi = (tablica) => {
    onChange(tablica)
    setPotvrdjenRazlicitUnos(ocistiTablicu(tablica))
    setOtvorena(false)
  }

  return (
    <Box ref={wrapperRef} sx={{ position: 'relative', flex: 1, minWidth: 180 }}>
      <TextField
        inputRef={inputRef}
        type="text"
        fullWidth
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setPotvrdjenRazlicitUnos(null)
          setOtvorena(true)
        }}
        onFocus={() => setOtvorena(true)}
        placeholder={placeholder}
        required={required}
        error={zahtevaPotvrdu}
        aria-invalid={zahtevaPotvrdu}
        autoComplete="off"
        slotProps={{
          htmlInput: {
            'aria-label': 'Tablica',
            style: { textTransform: 'uppercase' },
          },
        }}
      />
      {otvorena && tekst && predlozi.length > 0 && (
        <Paper
          elevation={8}
          sx={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 1100,
            maxHeight: 300,
            overflowY: 'auto',
            border: 1,
            borderColor: 'primary.main',
          }}
        >
          {zahtevaPotvrdu && (
            <Alert severity="warning" role="status" square>
              <Typography variant="subtitle2" fontWeight={700}>
                Da li je ovo isto vozilo?
              </Typography>
              <Typography variant="body2">
                Izaberite postojeću tablicu ako se razlikuje samo po slovima Č, Ć, C, Ž, Z, Đ ili D.
              </Typography>
            </Alert>
          )}
          {(zahtevaPotvrdu ? varijante : predlozi).map((tablica) => (
            <ButtonBase
              component="button"
              type="button"
              key={tablica}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => izaberi(tablica)}
              sx={{
                display: 'block',
                width: '100%',
                p: 1.5,
                borderBottom: 1,
                borderColor: 'divider',
                textAlign: 'left',
                typography: 'subtitle1',
                fontWeight: 700,
              }}
            >
              {tablica}
            </ButtonBase>
          ))}
          {zahtevaPotvrdu && (
            <Box sx={{ p: 1 }}>
              <Button
                type="button"
                size="small"
                variant="outlined"
                fullWidth
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setPotvrdjenRazlicitUnos(unetaTablica)
                setOtvorena(false)
              }}
              >
                Nije isto vozilo — zadrži unos
              </Button>
            </Box>
          )}
        </Paper>
      )}
    </Box>
  )
}
