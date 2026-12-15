import { useState, useEffect } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { supabase } from './supabaseClient'

export default function AdminFirme() {
  const [firme, setFirme] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)
  const [izmena, setIzmena] = useState(null)
  const [forma, setForma] = useState({ naziv: '', kategorija: 'mesecni', broj_mesta: '', napomena: '' })
  const [modalOtvoren, setModalOtvoren] = useState(false)
  const [filterKategorija, setFilterKategorija] = useState('sve')
  const [sortiranje, setSortiranje] = useState('naziv')

  useEffect(() => {
    ucitajFirme()
  }, [])

  const ucitajFirme = async () => {
    setUcitavam(true)
    const { data, error } = await supabase.from('firme').select('*').order('naziv')
    if (error) setGreska(error.message)
    else setFirme(data || [])
    setUcitavam(false)
  }

  const handleIzmeni = (f) => {
    setIzmena(f)
    setModalOtvoren(true)
    setForma({
      naziv: f.naziv,
      kategorija: f.kategorija,
      broj_mesta: f.broj_mesta || '',
      napomena: f.napomena || '',
    })
  }

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const podaci = {
      naziv: forma.naziv.trim(),
      kategorija: forma.kategorija,
      broj_mesta: forma.kategorija === 'mesecni' && forma.broj_mesta ? parseInt(forma.broj_mesta) : null,
      napomena: forma.napomena.trim() || null,
    }

    let error
    if (izmena) {
      const res = await supabase.from('firme').update(podaci).eq('id', izmena.id)
      error = res.error
    } else {
      const res = await supabase.from('firme').insert({ ...podaci, aktivan: true })
      error = res.error
    }

    if (error) {
      setGreska(error.message)
      return
    }

    setIzmena(null)
    setModalOtvoren(false)
    setForma({ naziv: '', kategorija: 'mesecni', broj_mesta: '', napomena: '' })
    ucitajFirme()
  }

  const handleObrisi = async (f) => {
    if (!confirm(`Obrisati firmu "${f.naziv}"?`)) return
    const { error } = await supabase.from('firme').delete().eq('id', f.id)
    if (error) setGreska(error.message)
    else ucitajFirme()
  }

  if (ucitavam) {
    return (
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 4, justifyContent: 'center' }}>
        <CircularProgress size={22} />
        <Typography color="text.secondary">Učitavam firme...</Typography>
      </Stack>
    )
  }

  const prikazaneFirme = firme
    .filter(f => filterKategorija === 'sve' || f.kategorija === filterKategorija)
    .sort((a, b) => {
      if (sortiranje === 'kategorija') return (a.kategorija || '').localeCompare(b.kategorija || '', 'sr') || a.naziv.localeCompare(b.naziv, 'sr')
      if (sortiranje === 'mesta') return (b.broj_mesta || 0) - (a.broj_mesta || 0)
      return a.naziv.localeCompare(b.naziv, 'sr')
    })

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" useFlexGap flexWrap="wrap" spacing={1.5} sx={{ mb: 2 }}>
        <Typography component="h2" variant="h6" fontWeight={800}>
          Firme ({prikazaneFirme.length}/{firme.length})
        </Typography>
        <Button
          type="button"
          variant="contained"
          color="success"
          onClick={() => {
            setIzmena(null)
            setForma({ naziv: '', kategorija: 'mesecni', broj_mesta: '', napomena: '' })
            setModalOtvoren(true)
          }}
        >
          Nova firma
        </Button>
      </Stack>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }} className="no-print">
        <TextField
          select
          size="small"
          label="Kategorija"
          value={filterKategorija}
          onChange={(e) => setFilterKategorija(e.target.value)}
        >
          <MenuItem value="sve">Sve kategorije</MenuItem>
          <MenuItem value="mesecni">Mesečni</MenuItem>
          <MenuItem value="dnevni">Dnevni</MenuItem>
          <MenuItem value="gost">Gost</MenuItem>
          <MenuItem value="utovar_istovar">Utovar/Istovar</MenuItem>
        </TextField>
        <TextField
          select
          size="small"
          label="Sortiraj"
          value={sortiranje}
          onChange={(e) => setSortiranje(e.target.value)}
        >
          <MenuItem value="naziv">Po nazivu</MenuItem>
          <MenuItem value="kategorija">Po kategoriji</MenuItem>
          <MenuItem value="mesta">Po broju mesta</MenuItem>
        </TextField>
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Firme">
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell>Naziv</TableCell>
              <TableCell>Kategorija</TableCell>
              <TableCell>Mesta</TableCell>
              <TableCell align="right">Akcije</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {prikazaneFirme.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  <Typography color="text.secondary" sx={{ py: 2 }}>Nema firmi za izabranu kategoriju.</Typography>
                </TableCell>
              </TableRow>
            ) : prikazaneFirme.map((f) => (
              <TableRow key={f.id} hover>
                <TableCell sx={{ fontWeight: 700 }}>{f.naziv}</TableCell>
                <TableCell>{f.kategorija}</TableCell>
                <TableCell>{f.broj_mesta || '-'}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button size="small" variant="outlined" onClick={() => handleIzmeni(f)}>Izmeni</Button>
                    <Button size="small" variant="contained" color="error" onClick={() => handleObrisi(f)}>Obriši</Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {modalOtvoren && (
        <Dialog
          open
          fullWidth
          maxWidth="sm"
          onClose={(_, reason) => {
            if (reason === 'backdropClick') setModalOtvoren(false)
          }}
          disableEscapeKeyDown
        >
          <DialogTitle>{izmena ? `Izmena: ${izmena.naziv}` : 'Nova firma'}</DialogTitle>
          <Box component="form" onSubmit={handleSacuvaj}>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <TextField
                  fullWidth
                  required
                  label="Naziv"
                  value={forma.naziv}
                  onChange={(e) => setForma({ ...forma, naziv: e.target.value })}
                />
                <TextField
                  select
                  fullWidth
                  label="Kategorija"
                  value={forma.kategorija}
                  onChange={(e) => setForma({ ...forma, kategorija: e.target.value })}
                >
                  <MenuItem value="mesecni">Mesečni</MenuItem>
                  <MenuItem value="dnevni">Dnevni</MenuItem>
                  <MenuItem value="gost">Gost</MenuItem>
                  <MenuItem value="utovar_istovar">Utovar/Istovar</MenuItem>
                </TextField>
                {forma.kategorija === 'mesecni' && (
                  <TextField
                    fullWidth
                    type="number"
                    label="Broj mesta"
                    value={forma.broj_mesta}
                    onChange={(e) => setForma({ ...forma, broj_mesta: e.target.value })}
                  />
                )}
                <TextField
                  fullWidth
                  label="Napomena"
                  value={forma.napomena}
                  onChange={(e) => setForma({ ...forma, napomena: e.target.value })}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button type="button" variant="outlined" color="inherit" onClick={() => setModalOtvoren(false)}>
                Otkaži
              </Button>
              <Button type="submit" variant="contained" color="success">
                {izmena ? 'Sačuvaj izmenu' : 'Dodaj'}
              </Button>
            </DialogActions>
          </Box>
        </Dialog>
      )}
    </Box>
  )
}