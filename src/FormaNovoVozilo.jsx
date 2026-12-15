import { useState } from 'react'
import { Alert, Box, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { useAutomatskoPopunjavanje } from './useAutomatskoPopunjavanje'

export default function FormaNovoVozilo({ onSacuvano, onOtkazi }) {
  const [tablica, setTablica] = useState('')
  const [firmaId, setFirmaId] = useState('')
  const [tipVozila, setTipVozila] = useState('')
  const [kategorija, setKategorija] = useState('mesecni')
  const [napomena, setNapomena] = useState('')
  const [greska, setGreska] = useState(null)
  const [cuvam, setCuvam] = useState(false)

  useAutomatskoPopunjavanje(tablica, setFirmaId, setTipVozila, setKategorija)

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const tablicaUpper = ocistiTablicu(tablica)
    const jeNepoznato = tablicaUpper === 'NEPOZNATO'

    if (!tablicaUpper) { setGreska('Tablica je obavezna.'); return }
    if (jeNepoznato) { setGreska('NEPOZNATO ne može da se doda u bazu vozila. Koristi ovu formu samo za stvarna vozila.'); return }
    if (!tipVozila) { setGreska('Tip vozila je obavezan.'); return }

    setCuvam(true)

    const { error } = await supabase.from('vozila').insert({
      tablica: tablicaUpper,
      firma_id: firmaId || null,
      tip_vozila: tipVozila,
      kategorija: kategorija,
      napomena: napomena.trim() || null,
      aktivan: true,
    })

    setCuvam(false)

    if (error) {
      setGreska(error.message)
      return
    }

    setTablica('')
    setFirmaId('')
    setTipVozila('')
    setKategorija('mesecni')
    setNapomena('')
    onSacuvano()
  }

  return (
    <Paper
      component="form"
      onSubmit={handleSacuvaj}
      variant="outlined"
      sx={{
        mt: 2,
        p: { xs: 2, sm: 3 },
        borderWidth: 2,
        borderColor: 'success.main',
        bgcolor: 'success.lighter',
      }}
    >
      <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        Novo vozilo u bazi
      </Typography>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}

      <Stack spacing={2}>
        <TextField
          fullWidth
          required
          label="Tablica"
          value={tablica}
          onChange={(e) => setTablica(ocistiTablicu(e.target.value))}
          placeholder="npr. BG123AB"
        />

        <Box>
          <Typography component="label" variant="body2" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
            Firma
          </Typography>
          <PretragaFirmi vrednost={firmaId} onPromena={setFirmaId} />
        </Box>

        <TextField
          select
          fullWidth
          required
          label="Tip vozila"
          value={tipVozila}
          onChange={(e) => setTipVozila(e.target.value)}
        >
          <MenuItem value="">— izaberi tip —</MenuItem>
          <MenuItem value="kamion">Kamion</MenuItem>
          <MenuItem value="kombi">Kombi</MenuItem>
          <MenuItem value="putnicko">Putničko vozilo</MenuItem>
          <MenuItem value="autobus">Autobus</MenuItem>
        </TextField>

        <TextField
          select
          fullWidth
          label="Kategorija"
          value={kategorija}
          onChange={(e) => setKategorija(e.target.value)}
        >
          <MenuItem value="mesecni">Mesečni</MenuItem>
          <MenuItem value="dnevni">Dnevni</MenuItem>
          <MenuItem value="gost">Gost</MenuItem>
          <MenuItem value="utovar_istovar">Utovar/Istovar</MenuItem>
        </TextField>

        <TextField
          fullWidth
          label="Napomena"
          value={napomena}
          onChange={(e) => setNapomena(e.target.value)}
          placeholder="Opciono"
        />

        <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1} justifyContent="flex-end">
          <Button type="button" variant="outlined" color="inherit" onClick={onOtkazi}>
            Otkaži
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="success"
            disabled={cuvam}
            startIcon={cuvam ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            {cuvam ? 'Čuvam...' : 'Sačuvaj vozilo'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  )
}