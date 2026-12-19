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
import { izracunajUkupnoPrekoracenje, jePrekoracenjePotvrdjeno } from './prekoracenjeHelper'

export default function Prekoracenja({ onZatvori }) {
  const [mesec, setMesec] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [rezultati, setRezultati] = useState([])
  const [detalji, setDetalji] = useState([])
  const [potvrdjenaPrekoracenja, setPotvrdjenaPrekoracenja] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [provereno, setProvereno] = useState(false)

  const handleProveri = async () => {
    setGreska(null)
    setUcitavam(true)
    setProvereno(false)
    setRezultati([])
    setDetalji([])
    setPotvrdjenaPrekoracenja([])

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
      const novaPotvrdjenaPrekoracenja = []

      for (const firma of firme) {
        // Učitaj popise i odvojeno sačuvane potvrde portira za teretna vozila.
        const { data: zapisi, error: errZapisi } = await supabase
          .from('evidencija')
          .select('id, tablica, vreme, tip_vozila, smena_id, tip_unosa, napomena, prekoracenje_potvrdjeno, korisnici(ime)')
          .eq('firma_id', firma.id)
          .in('tip_vozila', ['kamion', 'kombi', 'autobus'])
          .or('tip_unosa.eq.popis,prekoracenje_potvrdjeno.eq.true')
          .gte('vreme', pocetakMeseca)
          .lt('vreme', krajMeseca)
          .order('vreme', { ascending: true })

        if (errZapisi) throw errZapisi

        if (!zapisi || zapisi.length === 0) continue

        const popisi = zapisi.filter(z => z.tip_unosa === 'popis')
        const potvrde = zapisi.filter(jePrekoracenjePotvrdjeno)
        if (potvrde.length > 0) {
          novaPotvrdjenaPrekoracenja.push({
            firma_id: firma.id,
            naziv: firma.naziv,
            potvrde,
          })
        }

        const poDanu = izracunajMaksimumPoDanuISmeni(popisi)

        // Za svaki dan koristi se najveći broj jedinstvenih vozila u jednoj smeni.
        let ukupnoPrekoracenjePoPopisu = 0
        let maxStvarno = 0
        const detaljiFirme = []

        for (const [datum, brojVozila] of poDanu) {
          if (brojVozila > maxStvarno) maxStvarno = brojVozila

          if (brojVozila > firma.broj_mesta) {
            const prekoracenje = brojVozila - firma.broj_mesta
            ukupnoPrekoracenjePoPopisu += prekoracenje
            detaljiFirme.push({
              datum,
              stvarno: brojVozila,
              prekoracenje,
            })
          }
        }

        const ukupnoPrekoracenje = izracunajUkupnoPrekoracenje(
          ukupnoPrekoracenjePoPopisu,
          potvrde.length,
        )
        if (ukupnoPrekoracenje > 0) {
          noviRezultati.push({
            firma_id: firma.id,
            naziv: firma.naziv,
            dozvoljeno: firma.broj_mesta,
            max_stvarno: maxStvarno,
            ukupno_prekoracenje_po_popisu: ukupnoPrekoracenjePoPopisu,
            ukupno_prekoracenje_potvrdjeno: potvrde.length,
            ukupno_prekoracenje: ukupnoPrekoracenje,
            broj_dana: detaljiFirme.length,
          })
          if (detaljiFirme.length > 0) {
            noviDetalji.push({
              naziv: firma.naziv,
              detalji: detaljiFirme.sort((a, b) => a.datum.localeCompare(b.datum)),
            })
          }
        }
      }

      setRezultati(noviRezultati)
      setDetalji(noviDetalji)
      setPotvrdjenaPrekoracenja(novaPotvrdjenaPrekoracenja)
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

  const pregledPoFirmama = new Map()
  for (const rezultat of rezultati) {
    pregledPoFirmama.set(rezultat.firma_id, { ...rezultat, potvrde: [] })
  }
  for (const firma of potvrdjenaPrekoracenja) {
    const pregled = pregledPoFirmama.get(firma.firma_id) || {
      firma_id: firma.firma_id,
      naziv: firma.naziv,
      dozvoljeno: null,
      max_stvarno: null,
      broj_dana: null,
      ukupno_prekoracenje: null,
      potvrde: [],
    }
    pregled.potvrde = firma.potvrde
    pregledPoFirmama.set(firma.firma_id, pregled)
  }
  const zbirniPregled = [...pregledPoFirmama.values()]
    .sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr'))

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
        Prekoračenje po popisu računa se <strong>po danu</strong> — prema maksimalnom broju vozila u jednom popisu.
        Svaka potvrda portira dodaje se posebno u ukupan broj prekoračenja.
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

      {provereno && rezultati.length === 0 && potvrdjenaPrekoracenja.length === 0 && (
        <Alert severity="success" sx={{ mb: 2 }}>Nema prekoračenja za izabrani mesec.</Alert>
      )}

      {zbirniPregled.length > 0 && (
        <Box sx={{ mb: 3 }}>
          <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
            Pregled prekoračenja po firmama
          </Typography>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell>Firma</TableCell>
                  <TableCell align="right">Prekoračenje po popisu</TableCell>
                  <TableCell align="right">Potvrdio portir</TableCell>
                  <TableCell>Vozila potvrđena tokom smene</TableCell>
                  <TableCell align="right">Ukupno prekoračenje</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {zbirniPregled.map(firma => (
                  <TableRow
                    key={firma.firma_id}
                    sx={{
                      bgcolor: firma.ukupno_prekoracenje > 0
                        ? 'error.lighter'
                        : firma.potvrde.length > 0
                          ? 'warning.lighter'
                          : undefined,
                    }}
                  >
                    <TableCell sx={{ fontWeight: 700 }}>{firma.naziv}</TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: firma.ukupno_prekoracenje > 0 ? 'error.main' : undefined, fontWeight: 700 }}
                    >
                      {firma.ukupno_prekoracenje_po_popisu > 0 ? firma.ukupno_prekoracenje_po_popisu : '-'}
                    </TableCell>
                    <TableCell align="right">{firma.potvrde.length || '-'}</TableCell>
                    <TableCell>
                      {firma.potvrde.length > 0
                        ? firma.potvrde.map(unos => (
                          <Typography key={unos.id} variant="body2">
                            {unos.tablica} — {new Date(unos.vreme).toLocaleString('sr-RS')}
                          </Typography>
                        ))
                        : '-'}
                    </TableCell>
                    <TableCell align="right" sx={{ color: firma.ukupno_prekoracenje > 0 ? 'error.main' : undefined, fontWeight: 700 }}>
                      {firma.ukupno_prekoracenje ?? '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {rezultati.some(r => r.ukupno_prekoracenje_po_popisu > 0) && (
        <>
          <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
            Detaljan obračun prekoračenja po popisu
          </Typography>
          <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell>Firma</TableCell>
                  <TableCell align="right">Dozvoljeno</TableCell>
                  <TableCell align="right">Max u danu</TableCell>
                  <TableCell align="right">Dana sa prekoračenjem</TableCell>
                  <TableCell align="right">Prekoračenje po popisu</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rezultati.filter(r => r.ukupno_prekoracenje_po_popisu > 0).map((r) => (
                  <TableRow key={r.firma_id} hover sx={{ bgcolor: 'error.lighter' }}>
                    <TableCell><strong>{r.naziv}</strong></TableCell>
                    <TableCell align="right">{r.dozvoljeno}</TableCell>
                    <TableCell align="right">{r.max_stvarno}</TableCell>
                    <TableCell align="right">{r.broj_dana}</TableCell>
                    <TableCell align="right" sx={{ color: 'error.main', fontWeight: 700 }}>
                      {r.ukupno_prekoracenje_po_popisu}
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

        </>
      )}

      {rezultati.length > 0 && (
        <Button
          variant="contained"
          color="success"
          onClick={handleSacuvaj}
          disabled={ucitavam}
          startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : null}
          sx={{ mt: 2 }}
        >
          {ucitavam ? 'Čuvam...' : '💾 Sačuvaj zbirno prekoračenje u bazu'}
        </Button>
      )}

    </Box>
  )
}