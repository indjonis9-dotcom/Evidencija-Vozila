import { useState } from 'react'
import { Alert, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import { supabase } from './supabaseClient'

export default function FormaFirma({ onSacuvano, onOtkazi, jeAdmin = false }) {
  const [naziv, setNaziv] = useState('')
  const [kategorija, setKategorija] = useState(jeAdmin ? 'mesecni' : 'dnevni')
  const [brojMesta, setBrojMesta] = useState('')
  const [napomena, setNapomena] = useState('')
  const [greska, setGreska] = useState(null)
  const [cuvam, setCuvam] = useState(false)

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    if (!naziv.trim()) {
      setGreska('Naziv firme je obavezan.')
      return
    }

    setCuvam(true)

    const { error } = await supabase.from('firme').insert({
      naziv: naziv.trim(),
      kategorija: jeAdmin ? kategorija : 'dnevni',
      broj_mesta: jeAdmin && kategorija === 'mesecni' && brojMesta ? parseInt(brojMesta) : null,
      napomena: napomena.trim() || null,
      aktivan: true,
    })

    setCuvam(false)

    if (error) {
      setGreska(error.message)
      return
    }

    setNaziv('')
    setKategorija(jeAdmin ? 'mesecni' : 'dnevni')
    setBrojMesta('')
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
        borderColor: 'primary.main',
        bgcolor: 'primary.50',
      }}
    >
      <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        Nova firma
      </Typography>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}

      <Stack spacing={2}>
        <TextField
          fullWidth
          required
          label="Naziv firme"
          value={naziv}
          onChange={(e) => setNaziv(e.target.value)}
          placeholder="npr. Transport DOO"
        />

        {jeAdmin ? (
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
        ) : (
          <TextField fullWidth label="Kategorija" value="dnevni" disabled />
        )}

        {jeAdmin && kategorija === 'mesecni' && (
          <TextField
            fullWidth
            type="number"
            label="Broj mesečnih mesta (opciono)"
            value={brojMesta}
            onChange={(e) => setBrojMesta(e.target.value)}
            placeholder="npr. 5"
          />
        )}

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
            disabled={cuvam}
            startIcon={cuvam ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            {cuvam ? 'Čuvam...' : 'Sačuvaj firmu'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  )
}