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

export default function AdminKorisnici() {
  const [korisnici, setKorisnici] = useState([])
  const [greska, setGreska] = useState(null)
  const [poruka, setPoruka] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)
  const [forma, setForma] = useState({ email: '', ime: '', uloga: 'portir' })
  const [dodajem, setDodajem] = useState(false)
  const [filterUloga, setFilterUloga] = useState('sve')
  const [filterStatus, setFilterStatus] = useState('svi')
  const [sortiranje, setSortiranje] = useState('ime')

  useEffect(() => {
    ucitajKorisnike()
  }, [])

  const ucitajKorisnike = async () => {
    setUcitavam(true)
    const { data, error } = await supabase.from('korisnici').select('*').order('ime')
    if (error) setGreska(error.message)
    else setKorisnici(data || [])
    setUcitavam(false)
  }

  const handleDodaj = async (e) => {
    e.preventDefault()
    setGreska(null)
    setPoruka(null)
    setDodajem(true)

    try {
      // Napomena: Za kreiranje korisnika je potreban Supabase Auth admin API
      // Ovo je pojednostavljena verzija — dodaje samo u tabelu korisnici
      const { error } = await supabase.from('korisnici').insert({
        ime: forma.ime.trim(),
        uloga: forma.uloga,
        aktivan: true,
        // auth_id se popunjava kada se korisnik prvi put prijavi
      })

      if (error) throw error

      setPoruka(`✅ Korisnik "${forma.ime}" dodat. Portir treba da se registruje sa email-om: ${forma.email}`)
      setForma({ email: '', ime: '', uloga: 'portir' })
      ucitajKorisnike()
    } catch (e) {
      setGreska(e.message)
    }
    setDodajem(false)
  }

  const handleDeaktiviraj = async (k) => {
    if (!confirm(`Deaktivirati korisnika "${k.ime}"?`)) return
    const { error } = await supabase.from('korisnici').update({ aktivan: false }).eq('id', k.id)
    if (error) setGreska(error.message)
    else ucitajKorisnike()
  }

  const handleAktiviraj = async (k) => {
    const { error } = await supabase.from('korisnici').update({ aktivan: true }).eq('id', k.id)
    if (error) setGreska(error.message)
    else ucitajKorisnike()
  }

  if (ucitavam) {
    return (
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 4, justifyContent: 'center' }}>
        <CircularProgress size={22} />
        <Typography color="text.secondary">Učitavam korisnike...</Typography>
      </Stack>
    )
  }

  const prikazaniKorisnici = korisnici
    .filter(k => filterUloga === 'sve' || k.uloga === filterUloga)
    .filter(k => filterStatus === 'svi' || (filterStatus === 'aktivan' ? k.aktivan : !k.aktivan))
    .sort((a, b) => {
      if (sortiranje === 'uloga') return (a.uloga || '').localeCompare(b.uloga || '', 'sr') || (a.ime || '').localeCompare(b.ime || '', 'sr')
      if (sortiranje === 'status') return Number(b.aktivan) - Number(a.aktivan) || (a.ime || '').localeCompare(b.ime || '', 'sr')
      return (a.ime || '').localeCompare(b.ime || '', 'sr')
    })

  return (
    <Box>
      <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        Korisnici ({korisnici.length})
      </Typography>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {poruka && <Alert severity="success" sx={{ mb: 2 }}>{poruka}</Alert>}

      <Alert severity="warning" sx={{ mb: 2 }}>
        <strong>Napomena:</strong> Za dodavanje novog portira, prvo ga dodajte ovde, a zatim u{' '}
        <strong>Supabase → Authentication → Users → Add user</strong> sa istim email-om. Kada se portir prvi put
        prijavi, automatski će se povezati sa ovim unosom.
      </Alert>

      <Paper component="form" onSubmit={handleDodaj} variant="outlined" sx={{ p: { xs: 2, sm: 3 }, mb: 2 }}>
        <Typography component="h3" variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
          Novi korisnik
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: '2fr 2fr 1fr auto' }, gap: 1.5 }}>
          <TextField
            fullWidth
            required
            label="Ime i prezime"
            value={forma.ime}
            onChange={(e) => setForma({ ...forma, ime: e.target.value })}
          />
          <TextField
            fullWidth
            required
            type="email"
            label="Email (za registraciju)"
            value={forma.email}
            onChange={(e) => setForma({ ...forma, email: e.target.value })}
          />
          <TextField
            select
            label="Uloga"
            value={forma.uloga}
            onChange={(e) => setForma({ ...forma, uloga: e.target.value })}
            fullWidth
            sx={{ minWidth: { sm: 140 } }}
          >
            <MenuItem value="portir">Portir</MenuItem>
            <MenuItem value="admin">Admin</MenuItem>
          </TextField>
          <Button
            type="submit"
            variant="contained"
            color="success"
            disabled={dodajem}
            sx={{ minHeight: 56, alignSelf: 'start' }}
            startIcon={dodajem ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            {dodajem ? 'Dodajem...' : 'Dodaj'}
          </Button>
        </Box>
      </Paper>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
        <TextField select size="small" label="Uloga" value={filterUloga} onChange={(e) => setFilterUloga(e.target.value)}>
          <MenuItem value="sve">Sve uloge</MenuItem>
          <MenuItem value="portir">Portir</MenuItem>
          <MenuItem value="admin">Admin</MenuItem>
        </TextField>
        <TextField select size="small" label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <MenuItem value="svi">Svi statusi</MenuItem>
          <MenuItem value="aktivan">Aktivni</MenuItem>
          <MenuItem value="neaktivan">Neaktivni</MenuItem>
        </TextField>
        <TextField select size="small" label="Sortiraj" value={sortiranje} onChange={(e) => setSortiranje(e.target.value)}>
          <MenuItem value="ime">Po imenu</MenuItem>
          <MenuItem value="uloga">Po ulozi</MenuItem>
          <MenuItem value="status">Po statusu</MenuItem>
        </TextField>
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Korisnici">
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell>Ime</TableCell>
              <TableCell>Uloga</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Akcije</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {prikazaniKorisnici.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  <Typography color="text.secondary" sx={{ py: 2 }}>Nema korisnika za izabrane filtere.</Typography>
                </TableCell>
              </TableRow>
            ) : prikazaniKorisnici.map((k) => (
              <TableRow key={k.id} hover>
                <TableCell sx={{ fontWeight: 700 }}>{k.ime}</TableCell>
                <TableCell>{k.uloga}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={k.aktivan ? 'Aktivan' : 'Neaktivan'}
                    color={k.aktivan ? 'success' : 'default'}
                  />
                </TableCell>
                <TableCell align="right">
                  {k.aktivan ? (
                    <Button size="small" variant="contained" color="error" onClick={() => handleDeaktiviraj(k)}>
                      Deaktiviraj
                    </Button>
                  ) : (
                    <Button size="small" variant="contained" color="success" onClick={() => handleAktiviraj(k)}>
                      Aktiviraj
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}