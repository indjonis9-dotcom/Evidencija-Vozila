import { useState, useEffect } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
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
import { jePrekoracenjePotvrdjeno } from './prekoracenjeHelper'

export default function AdminSmene() {
  const [smene, setSmene] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)
  const [izabranaSmena, setIzabranaSmena] = useState(null)
  const [detalji, setDetalji] = useState([])
  const [filterStatus, setFilterStatus] = useState('svi')
  const [filterTip, setFilterTip] = useState('sve')
  const [sortiranje, setSortiranje] = useState('najnovije')

  useEffect(() => {
    ucitajSmene()
  }, [])

  const ucitajSmene = async () => {
    setUcitavam(true)
    const { data, error } = await supabase
      .from('smene')
      .select('*, korisnici(ime)')
      .order('vreme_pocetka', { ascending: false })
      .limit(50)

    if (error) setGreska(error.message)
    else setSmene(data || [])
    setUcitavam(false)
  }

  const handleOtvoriSmenu = async (smena) => {
    setIzabranaSmena(smena)
    const { data, error } = await supabase
      .from('evidencija')
      .select('*, firme(naziv), korisnici(ime)')
      .eq('smena_id', smena.id)
      .order('vreme', { ascending: true })

    if (error) setGreska(error.message)
    else setDetalji(data || [])
  }

  if (ucitavam) {
    return (
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 4, justifyContent: 'center' }}>
        <CircularProgress size={22} />
        <Typography color="text.secondary">Učitavam smene...</Typography>
      </Stack>
    )
  }

  const prikazaneSmene = smene
    .filter(s => filterStatus === 'svi' || s.status === filterStatus)
    .filter(s => filterTip === 'sve' || s.tip_smene === filterTip)
    .sort((a, b) => {
      const vremeA = new Date(a.vreme_pocetka).getTime()
      const vremeB = new Date(b.vreme_pocetka).getTime()
      if (sortiranje === 'najstarije') return vremeA - vremeB
      if (sortiranje === 'portir') return (a.korisnici?.ime || '').localeCompare(b.korisnici?.ime || '', 'sr')
      if (sortiranje === 'status') return (a.status || '').localeCompare(b.status || '', 'sr')
      return vremeB - vremeA
    })

  // Detalji izabrane smene
  if (izabranaSmena) {
    return (
      <Box>
        <Button variant="outlined" color="inherit" onClick={() => setIzabranaSmena(null)} sx={{ mb: 2 }}>
          Nazad na listu
        </Button>
        <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
          Smena — {new Date(izabranaSmena.vreme_pocetka).toLocaleString('sr-RS')}
        </Typography>
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Stack spacing={1}>
            <Typography><strong>Portir:</strong> {izabranaSmena.korisnici?.ime || '-'}</Typography>
            <Typography>
              <strong>Status:</strong>{' '}
              <Chip
                size="small"
                color={izabranaSmena.status === 'u_toku' ? 'success' : 'default'}
                label={izabranaSmena.status}
              />
            </Typography>
            <Typography>
              <strong>Kraj:</strong>{' '}
              {izabranaSmena.vreme_kraja ? new Date(izabranaSmena.vreme_kraja).toLocaleString('sr-RS') : '-'}
            </Typography>
          </Stack>
        </Paper>

        <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
          Zapisi ({detalji.length})
        </Typography>
        {detalji.length === 0 ? (
          <Alert severity="info">Nema zapisa.</Alert>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Zapisi smene">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell>Tip</TableCell>
                  <TableCell>Tablica</TableCell>
                  <TableCell>Tip vozila</TableCell>
                  <TableCell>Firma</TableCell>
                  <TableCell>Vreme</TableCell>
                  <TableCell>Napomena</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {detalji.map((d) => (
                  <TableRow key={d.id} hover>
                    <TableCell>{d.tip_unosa}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{d.tablica}</TableCell>
                    <TableCell>{d.tip_vozila}</TableCell>
                    <TableCell>{d.firme?.naziv || '-'}</TableCell>
                    <TableCell>{new Date(d.vreme).toLocaleTimeString('sr-RS')}</TableCell>
                    <TableCell>
                      {jePrekoracenjePotvrdjeno(d)
                        ? <Chip size="small" color="warning" label="Prekoračenje potvrđeno" />
                        : d.napomena || '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>
    )
  }

  // Lista smena
  return (
    <Box>
      <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        Sve smene ({prikazaneSmene.length}/{smene.length})
      </Typography>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
        <TextField select size="small" label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <MenuItem value="svi">Svi statusi</MenuItem>
          <MenuItem value="u_toku">U toku</MenuItem>
          <MenuItem value="zavrsena">Završene</MenuItem>
        </TextField>
        <TextField select size="small" label="Tip smene" value={filterTip} onChange={(e) => setFilterTip(e.target.value)}>
          <MenuItem value="sve">Sve smene</MenuItem>
          <MenuItem value="dnevna">Dnevne</MenuItem>
          <MenuItem value="nocna">Noćne</MenuItem>
        </TextField>
        <TextField select size="small" label="Sortiraj" value={sortiranje} onChange={(e) => setSortiranje(e.target.value)}>
          <MenuItem value="najnovije">Najnovije prvo</MenuItem>
          <MenuItem value="najstarije">Najstarije prvo</MenuItem>
          <MenuItem value="portir">Po portiru</MenuItem>
          <MenuItem value="status">Po statusu</MenuItem>
        </TextField>
      </Stack>
      {prikazaneSmene.length === 0 ? (
        <Alert severity="info">Nema smena.</Alert>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Smene">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell>Datum</TableCell>
                <TableCell>Portir</TableCell>
                <TableCell>Početak</TableCell>
                <TableCell>Kraj</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Akcija</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {prikazaneSmene.map((s) => (
                <TableRow key={s.id} hover>
                  <TableCell>{new Date(s.vreme_pocetka).toLocaleDateString('sr-RS')}</TableCell>
                  <TableCell>{s.korisnici?.ime || '-'}</TableCell>
                  <TableCell>{new Date(s.vreme_pocetka).toLocaleTimeString('sr-RS')}</TableCell>
                  <TableCell>{s.vreme_kraja ? new Date(s.vreme_kraja).toLocaleTimeString('sr-RS') : '-'}</TableCell>
                  <TableCell>
                    <Chip size="small" label={s.status} color={s.status === 'u_toku' ? 'success' : 'default'} />
                  </TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="outlined" onClick={() => handleOtvoriSmenu(s)}>Otvori</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}