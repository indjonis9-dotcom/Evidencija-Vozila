import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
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
import { izracunajMaksimumPoDanuISmeni } from './popisHelper'

export default function Prekoracenja({ onZatvori }) {
  const [mesec, setMesec] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [rezultati, setRezultati] = useState([])
  const [detalji, setDetalji] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [provereno, setProvereno] = useState(false)

  const handleProveri = async () => {
    setGreska(null)
    setUcitavam(true)
    setProvereno(false)
    setRezultati([])
    setDetalji([])

    try {
      // 1. Nađi sve firme sa broj_mesta (mesečni)
      const { data: firme, error: errFirme } = await supabase
        .from('firme')
        .select('id, naziv, broj_mesta')
        .not('broj_mesta', 'is', null)
        .eq('kategorija', 'mesecni')

      if (errFirme) throw errFirme

      if (!firme || firme.length === 0) {
        setGreska('Nema firmi sa definisanim brojem mesta.')
        setUcitavam(false)
        return
      }

      // 2. Odredi granice meseca
      const [godina, mesecBroj] = mesec.split('-').map(Number)
      const pocetakMeseca = new Date(godina, mesecBroj - 1, 1).toISOString()
      const krajMeseca = new Date(godina, mesecBroj, 1).toISOString()

      const noviRezultati = []
      const noviDetalji = []

      for (const firma of firme) {
        // 3. Uzmi sve popise te firme u mesecu (samo kamion/kombi/autobus)
        const { data: zapisi, error: errZapisi } = await supabase
          .from('evidencija')
          .select('tablica, vreme, tip_vozila, smena_id')
          .eq('firma_id', firma.id)
          .eq('tip_unosa', 'popis')
          .in('tip_vozila', ['kamion', 'kombi', 'autobus'])
          .gte('vreme', pocetakMeseca)
          .lt('vreme', krajMeseca)
          .order('vreme', { ascending: true })

        if (errZapisi) throw errZapisi

        if (!zapisi || zapisi.length === 0) continue

        const poDanu = izracunajMaksimumPoDanuISmeni(zapisi)

        // Za svaki dan koristi se najveći broj jedinstvenih vozila u jednoj smeni.
        let ukupnoPrekoracenje = 0
        let maxStvarno = 0
        const detaljiFirme = []

        for (const [datum, brojVozila] of poDanu) {
          if (brojVozila > maxStvarno) maxStvarno = brojVozila

          if (brojVozila > firma.broj_mesta) {
            const prekoracenje = brojVozila - firma.broj_mesta
            ukupnoPrekoracenje += prekoracenje
            detaljiFirme.push({
              datum,
              stvarno: brojVozila,
              prekoracenje,
            })
          }
        }

        if (ukupnoPrekoracenje > 0) {
          noviRezultati.push({
            firma_id: firma.id,
            naziv: firma.naziv,
            dozvoljeno: firma.broj_mesta,
            max_stvarno: maxStvarno,
            ukupno_prekoracenje: ukupnoPrekoracenje,
            broj_dana: detaljiFirme.length,
          })
          noviDetalji.push({
            naziv: firma.naziv,
            detalji: detaljiFirme.sort((a, b) => a.datum.localeCompare(b.datum)),
          })
        }
      }

      setRezultati(noviRezultati)
      setDetalji(noviDetalji)
      setProvereno(true)
    } catch (e) {
      setGreska(e.message)
    }

    setUcitavam(false)
  }

  const handleSacuvaj = async () => {
    if (rezultati.length === 0) return

    setUcitavam(true)
    try {
      for (const r of rezultati) {
        const { error } = await supabase
          .from('prekoracenja')
          .upsert({
            firma_id: r.firma_id,
            mesec: mesec,
            dozvoljeno_mesta: r.dozvoljeno,
            stvarno_vozila: r.max_stvarno,
            prekoracenje: r.ukupno_prekoracenje,
          }, { onConflict: 'firma_id,mesec' })

        if (error) throw error
      }
      alert('Prekoračenja su sačuvana u bazu.')
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto', p: { xs: 1.5, sm: 2.5 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 1 }}>
        <Typography component="h2" variant="h5" fontWeight={800}>
          Provera prekoračenja
        </Typography>
        <Button variant="outlined" onClick={onZatvori}>Zatvori</Button>
      </Stack>

      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Računaju se samo <strong>kamion, kombi i autobus</strong>. Putnička vozila se ne računaju.
        Prekoračenje se računa <strong>po danu</strong> — maksimalan broj vozila u jednom popisu tog dana.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
          <TextField
            type="month"
            label="Mesec"
            value={mesec}
            onChange={(e) => setMesec(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: { sm: 220 } }}
          />
          <Button
            variant="contained"
            onClick={handleProveri}
            disabled={ucitavam}
            startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : null}
          >
            {ucitavam ? 'Proveravam...' : 'Proveri prekoračenja'}
          </Button>
        </Stack>
      </Paper>

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}

      {provereno && rezultati.length === 0 && (
        <Alert severity="success" sx={{ mb: 2 }}>Nema prekoračenja za izabrani mesec.</Alert>
      )}

      {rezultati.length > 0 && (
        <>
          <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
            Zbirna tabela prekoračenja
          </Typography>
          <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell>Firma</TableCell>
                  <TableCell align="right">Dozvoljeno</TableCell>
                  <TableCell align="right">Max u danu</TableCell>
                  <TableCell align="right">Dana sa prekoračenjem</TableCell>
                  <TableCell align="right">Ukupno prekoračenje</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rezultati.map((r) => (
                  <TableRow key={r.firma_id} hover sx={{ bgcolor: 'error.lighter' }}>
                    <TableCell><strong>{r.naziv}</strong></TableCell>
                    <TableCell align="right">{r.dozvoljeno}</TableCell>
                    <TableCell align="right">{r.max_stvarno}</TableCell>
                    <TableCell align="right">{r.broj_dana}</TableCell>
                    <TableCell align="right" sx={{ color: 'error.main', fontWeight: 700 }}>
                      {r.ukupno_prekoracenje}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
            Detalji po danima
          </Typography>
          <Stack spacing={2}>
            {detalji.map((d) => (
              <Paper
                key={d.naziv}
                variant="outlined"
                sx={{ p: { xs: 1.5, sm: 2 }, bgcolor: 'error.lighter', borderColor: 'error.light' }}
              >
                <Typography component="h4" variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
                  {d.naziv}
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: 'action.hover' }}>
                        <TableCell>Datum</TableCell>
                        <TableCell align="right">Broj vozila</TableCell>
                        <TableCell align="right">Prekoračenje</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {d.detalji.map((det) => (
                        <TableRow key={det.datum} hover>
                          <TableCell>{det.datum}</TableCell>
                          <TableCell align="right">{det.stvarno}</TableCell>
                          <TableCell align="right" sx={{ color: 'error.main', fontWeight: 700 }}>
                            {det.prekoracenje}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            ))}
          </Stack>

          <Button
            variant="contained"
            color="success"
            onClick={handleSacuvaj}
            disabled={ucitavam}
            startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : null}
            sx={{ mt: 2 }}
          >
            {ucitavam ? 'Čuvam...' : '💾 Sačuvaj u bazu'}
          </Button>
        </>
      )}
    </Box>
  )
}