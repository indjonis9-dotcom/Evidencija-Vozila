import { useState } from 'react'
import { Alert, Box, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { useAutomatskoPopunjavanje } from './useAutomatskoPopunjavanje'
import SkenerTablice from './SkenerTablice'
import TablicaAutocomplete from './TablicaAutocomplete'

export default function FormaVozila({ smenaId, portirId, onSacuvano, onOtkazi }) {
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
    if (!tipVozila) { setGreska('Tip vozila je obavezan.'); return }

    setCuvam(true)

    if (!jeNepoznato) {
      const { data: postojeceVozilo } = await supabase
        .from('vozila')
        .select('id')
        .eq('tablica', tablicaUpper)
        .maybeSingle()

      if (!postojeceVozilo) {
        const { error: errVozilo } = await supabase.from('vozila').insert({
          tablica: tablicaUpper,
          firma_id: firmaId || null,
          tip_vozila: tipVozila,
          kategorija: kategorija,
        })
        if (errVozilo) {
          setCuvam(false)
          setGreska('Greška pri dodavanju vozila: ' + errVozilo.message)
          return
        }
      }
    }

    const { error } = await supabase.from('evidencija').insert({
      smena_id: smenaId || null,
      portir_id: portirId || null,
      tablica: tablicaUpper,
      firma_id: firmaId || null,
      tip_vozila: tipVozila,
      kategorija: kategorija,
      tip_unosa: 'popis',
      napomena: napomena.trim() || null,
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
      sx={{ mt: 2, p: { xs: 2, sm: 3 } }}
    >
      <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        Novo vozilo (popis)
      </Typography>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}

      <Stack spacing={2}>
        <Box>
          <Typography component="label" variant="body2" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
            Tablica *
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
          <TablicaAutocomplete
            value={tablica}
            onChange={setTablica}
            placeholder="npr. BG123AB ili NEPOZNATO"
            required={true}
          />
          <SkenerTablice onSkenirano={(tablica) => setTablica(tablica)} />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Ako vozilo nema tablicu, ukucaj NEPOZNATO
          </Typography>
        </Box>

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
            {cuvam ? 'Čuvam...' : 'Sačuvaj'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  )
}