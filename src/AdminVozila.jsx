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
import PretragaFirmi from './PretragaFirmi'

export default function AdminVozila() {
  const [vozila, setVozila] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)
  const [izmena, setIzmena] = useState(null)
  const [forma, setForma] = useState({ tablica: '', firma_id: '', tip_vozila: 'kamion', kategorija: 'mesecni', napomena: '' })
  const [pretraga, setPretraga] = useState('')
  const [modalOtvoren, setModalOtvoren] = useState(false)
  const [filterTip, setFilterTip] = useState('svi')
  const [filterKategorija, setFilterKategorija] = useState('sve')
  const [sortiranje, setSortiranje] = useState('tablica')

  useEffect(() => {
    ucitajVozila()
  }, [])

  const ucitajVozila = async () => {
    setUcitavam(true)
    const { data, error } = await supabase.from('vozila').select('*, firme(naziv)').order('tablica')
    if (error) setGreska(error.message)
    else setVozila(data || [])
    setUcitavam(false)
  }

  const handleIzmeni = (v) => {
    setIzmena(v)
    setModalOtvoren(true)
    setForma({
      tablica: v.tablica,
      firma_id: v.firma_id || '',
      tip_vozila: v.tip_vozila,
      kategorija: v.kategorija,
      napomena: v.napomena || '',
    })
  }

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const podaci = {
      tablica: forma.tablica.trim().toUpperCase(),
      firma_id: forma.firma_id || null,
      tip_vozila: forma.tip_vozila,
      kategorija: forma.kategorija,
      napomena: forma.napomena.trim() || null,
    }

    let error
    if (izmena) {
      const res = await supabase.from('vozila').update(podaci).eq('id', izmena.id)
      error = res.error
    } else {
      const res = await supabase.from('vozila').insert({ ...podaci, aktivan: true })
      error = res.error
    }

    if (error) {
      setGreska(error.message)
      return
    }

    setIzmena(null)
    setModalOtvoren(false)
    setForma({ tablica: '', firma_id: '', tip_vozila: 'kamion', kategorija: 'mesecni', napomena: '' })
    ucitajVozila()
  }

  const handleObrisi = async (v) => {
    if (!confirm(`Obrisati vozilo "${v.tablica}"?`)) return
    const { error } = await supabase.from('vozila').delete().eq('id', v.id)
    if (error) setGreska(error.message)
    else ucitajVozila()
  }

  if (ucitavam) {
    return (
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 4, justifyContent: 'center' }}>
        <CircularProgress size={22} />
        <Typography color="text.secondary">Učitavam vozila...</Typography>
      </Stack>
    )
  }

  const filtrirana = vozila
    .filter(v => !pretraga.trim() || v.tablica.toLowerCase().includes(pretraga.toLowerCase()) || (v.firme?.naziv || '').toLowerCase().includes(pretraga.toLowerCase()))
    .filter(v => filterTip === 'svi' || v.tip_vozila === filterTip)
    .filter(v => filterKategorija === 'sve' || v.kategorija === filterKategorija)
    .sort((a, b) => {
      if (sortiranje === 'tip') return (a.tip_vozila || '').localeCompare(b.tip_vozila || '', 'sr') || a.tablica.localeCompare(b.tablica, 'sr')
      if (sortiranje === 'firma') return (a.firme?.naziv || '').localeCompare(b.firme?.naziv || '', 'sr') || a.tablica.localeCompare(b.tablica, 'sr')
      if (sortiranje === 'kategorija') return (a.kategorija || '').localeCompare(b.kategorija || '', 'sr') || a.tablica.localeCompare(b.tablica, 'sr')
      return a.tablica.localeCompare(b.tablica, 'sr')
    })

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" useFlexGap flexWrap="wrap" spacing={1.5} sx={{ mb: 2 }}>
        <Typography component="h2" variant="h6" fontWeight={800}>
          Vozila ({filtrirana.length}/{vozila.length})
        </Typography>
        <Button
          type="button"
          variant="contained"
          color="success"
          onClick={() => {
            setIzmena(null)
            setForma({ tablica: '', firma_id: '', tip_vozila: 'kamion', kategorija: 'mesecni', napomena: '' })
            setModalOtvoren(true)
          }}
        >
          Novo vozilo
        </Button>
      </Stack>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        <TextField
          size="small"
          placeholder="Pretraži po tablici ili firmi..."
          value={pretraga}
          onChange={(e) => setPretraga(e.target.value)}
          sx={{ flex: '1 1 220px' }}
        />
        <TextField select size="small" label="Tip" value={filterTip} onChange={(e) => setFilterTip(e.target.value)}>
          <MenuItem value="svi">Svi tipovi</MenuItem>
          <MenuItem value="kamion">Kamion</MenuItem>
          <MenuItem value="kombi">Kombi</MenuItem>
          <MenuItem value="putnicko">Putničko</MenuItem>
          <MenuItem value="autobus">Autobus</MenuItem>
        </TextField>
        <TextField select size="small" label="Kategorija" value={filterKategorija} onChange={(e) => setFilterKategorija(e.target.value)}>
          <MenuItem value="sve">Sve kategorije</MenuItem>
          <MenuItem value="mesecni">Mesečni</MenuItem>
          <MenuItem value="dnevni">Dnevni</MenuItem>
          <MenuItem value="gost">Gost</MenuItem>
          <MenuItem value="utovar_istovar">Utovar/Istovar</MenuItem>
        </TextField>
        <TextField select size="small" label="Sortiraj" value={sortiranje} onChange={(e) => setSortiranje(e.target.value)}>
          <MenuItem value="tablica">Po tablici</MenuItem>
          <MenuItem value="tip">Po tipu vozila</MenuItem>
          <MenuItem value="firma">Po firmi</MenuItem>
          <MenuItem value="kategorija">Po kategoriji</MenuItem>
        </TextField>
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Vozila">
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell>Tablica</TableCell>
              <TableCell>Tip</TableCell>
              <TableCell>Firma</TableCell>
              <TableCell>Kategorija</TableCell>
              <TableCell align="right">Akcije</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtrirana.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography color="text.secondary" sx={{ py: 2 }}>Nema vozila za izabrane filtere.</Typography>
                </TableCell>
              </TableRow>
            ) : filtrirana.map((v) => (
              <TableRow key={v.id} hover>
                <TableCell sx={{ fontWeight: 700 }}>{v.tablica}</TableCell>
                <TableCell>{v.tip_vozila}</TableCell>
                <TableCell>{v.firme?.naziv || '-'}</TableCell>
                <TableCell>{v.kategorija}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button size="small" variant="outlined" onClick={() => handleIzmeni(v)}>Izmeni</Button>
                    <Button size="small" variant="contained" color="error" onClick={() => handleObrisi(v)}>Obriši</Button>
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
          <DialogTitle>{izmena ? `Izmena: ${izmena.tablica}` : 'Novo vozilo'}</DialogTitle>
          <Box component="form" onSubmit={handleSacuvaj}>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <TextField
                  fullWidth
                  required
                  label="Tablica"
                  value={forma.tablica}
                  onChange={(e) => setForma({ ...forma, tablica: e.target.value })}
                />
                <TextField
                  select
                  fullWidth
                  label="Tip vozila"
                  value={forma.tip_vozila}
                  onChange={(e) => setForma({ ...forma, tip_vozila: e.target.value })}
                >
                  <MenuItem value="kamion">Kamion</MenuItem>
                  <MenuItem value="kombi">Kombi</MenuItem>
                  <MenuItem value="putnicko">Putničko</MenuItem>
                  <MenuItem value="autobus">Autobus</MenuItem>
                </TextField>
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
                <Box>
                  <Typography component="label" variant="body2" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
                    Firma
                  </Typography>
                  <PretragaFirmi vrednost={forma.firma_id} onPromena={(id) => setForma({ ...forma, firma_id: id })} />
                </Box>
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