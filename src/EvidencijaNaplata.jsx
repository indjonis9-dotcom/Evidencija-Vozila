import { useEffect, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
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
import { sumirajNaplate } from './naplateHelper'
import { ocistiTablicu } from './tablicaHelper'

const formatDinara = (iznos) => `${new Intl.NumberFormat('sr-RS').format(iznos)} din`

function lokalniDatum(datum = new Date()) {
  const godina = datum.getFullYear()
  const mesec = String(datum.getMonth() + 1).padStart(2, '0')
  const dan = String(datum.getDate()).padStart(2, '0')
  return `${godina}-${mesec}-${dan}`
}

function lokalniDatumVreme(datum = new Date()) {
  const pomereno = new Date(datum.getTime() - datum.getTimezoneOffset() * 60000)
  return pomereno.toISOString().slice(0, 16)
}

function pocetnoVremeZaDatum(datum) {
  if (datum === lokalniDatum()) return lokalniDatumVreme()
  return `${datum}T12:00`
}

export default function EvidencijaNaplata({ onZatvori, dnevnoVozilo = null, onSacuvano }) {
  const [firme, setFirme] = useState([])
  const [ucitavamFirme, setUcitavamFirme] = useState(true)
  const [naplate, setNaplate] = useState([])
  const [datum, setDatum] = useState(() => lokalniDatum())
  const [osvezavanje, setOsvezavanje] = useState(0)
  const [ucitavam, setUcitavam] = useState(true)
  const [saljem, setSaljem] = useState(false)
  const [greska, setGreska] = useState(null)
  const [greskaFirmi, setGreskaFirmi] = useState(null)
  const [greskaForme, setGreskaForme] = useState(null)
  const [poruka, setPoruka] = useState(null)
  const [formaOtvorena, setFormaOtvorena] = useState(Boolean(dnevnoVozilo))
  const [dnevnoVoziloId, setDnevnoVoziloId] = useState(dnevnoVozilo?.id ?? null)
  const [firmaId, setFirmaId] = useState(dnevnoVozilo?.firma_id || '')
  const [tablica, setTablica] = useState(dnevnoVozilo?.tablica || '')
  const [iznos, setIznos] = useState(dnevnoVozilo?.iznosZaNaplatu ? String(dnevnoVozilo.iznosZaNaplatu) : '')
  const [nacinPlacanja, setNacinPlacanja] = useState('kes')
  const [brojRacuna, setBrojRacuna] = useState('')
  const [vremeNaplate, setVremeNaplate] = useState(() => pocetnoVremeZaDatum(lokalniDatum()))

  useEffect(() => {
    let aktivan = true
    async function ucitajFirme() {
      const { data, error } = await supabase
        .from('firme')
        .select('id, naziv')
        .order('naziv')

      if (!aktivan) return
      if (error) {
        setGreskaFirmi(`Greška pri učitavanju firmi: ${error.message}`)
      } else {
        setFirme(data || [])
        setGreskaFirmi(null)
      }
      setUcitavamFirme(false)
    }

    ucitajFirme()
    return () => {
      aktivan = false
    }
  }, [])

  useEffect(() => {
    let aktivan = true
    async function ucitajNaplate() {
      if (!datum) {
        setGreska('Izaberite datum za pregled naplata.')
        setUcitavam(false)
        return
      }

      const pocetak = new Date(`${datum}T00:00:00`)
      if (Number.isNaN(pocetak.getTime())) {
        setGreska('Izabrani datum nije ispravan.')
        setUcitavam(false)
        return
      }
      const kraj = new Date(pocetak)
      kraj.setDate(kraj.getDate() + 1)

      setGreska(null)
      try {
        const { data, error } = await supabase
          .from('naplate_dnevnih_vozila')
          .select('id, dnevno_vozilo_status_id, firma_naziv, tablica, iznos, nacin_placanja, broj_fiskalnog_racuna, vreme_naplate')
          .gte('vreme_naplate', pocetak.toISOString())
          .lt('vreme_naplate', kraj.toISOString())
          .order('vreme_naplate', { ascending: false })

        if (error) throw error
        if (aktivan) setNaplate(data || [])
      } catch (error) {
        if (aktivan) setGreska(`Greška pri učitavanju naplata: ${error.message}`)
      } finally {
        if (aktivan) setUcitavam(false)
      }
    }

    ucitajNaplate()
    return () => {
      aktivan = false
    }
  }, [datum, osvezavanje])

  const osveziNaplate = () => {
    setUcitavam(true)
    setOsvezavanje((prethodno) => prethodno + 1)
  }

  const otvoriNovuNaplatu = () => {
    setDnevnoVoziloId(null)
    setFirmaId('')
    setTablica('')
    setIznos('')
    setNacinPlacanja('kes')
    setBrojRacuna('')
    setVremeNaplate(pocetnoVremeZaDatum(datum))
    setGreskaForme(null)
    setFormaOtvorena(true)
  }

  const sacuvajNaplatu = async (e) => {
    e.preventDefault()
    setGreskaForme(null)
    setPoruka(null)

    const firma = firme.find((stavka) => stavka.id === firmaId)
    const cistaTablica = ocistiTablicu(tablica)
    const iznosBroj = Number(iznos)
    const datumVreme = new Date(vremeNaplate)

    if (!firma) {
      setGreskaForme('Izaberite firmu.')
      return
    }
    if (!cistaTablica) {
      setGreskaForme('Unesite registarsku oznaku.')
      return
    }
    if (!Number.isInteger(iznosBroj) || iznosBroj <= 0) {
      setGreskaForme('Iznos mora biti pozitivan ceo broj dinara.')
      return
    }
    if (!brojRacuna.trim()) {
      setGreskaForme('Unesite broj fiskalnog računa.')
      return
    }
    if (Number.isNaN(datumVreme.getTime())) {
      setGreskaForme('Unesite ispravno vreme naplate.')
      return
    }

    setSaljem(true)
    try {
      const { error } = await supabase
        .from('naplate_dnevnih_vozila')
        .insert({
          dnevno_vozilo_status_id: dnevnoVoziloId,
          firma_id: firma.id,
          firma_naziv: firma.naziv,
          tablica: cistaTablica,
          iznos: iznosBroj,
          nacin_placanja: nacinPlacanja,
          broj_fiskalnog_racuna: brojRacuna.trim(),
          vreme_naplate: datumVreme.toISOString(),
        })

      if (error) throw error

      setFormaOtvorena(false)
      setPoruka(`Naplata za ${cistaTablica} je evidentirana.`)
      osveziNaplate()
      onSacuvano?.()
    } catch (error) {
      setGreskaForme(`Greška pri čuvanju naplate: ${error.message}`)
    } finally {
      setSaljem(false)
    }
  }

  const zbir = sumirajNaplate(naplate)
  const izabranaFirma = firme.find((firma) => firma.id === firmaId) || null

  return (
    <Container component="main" maxWidth="md" sx={{ py: { xs: 2, sm: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 2 }}>
        <Box>
          <Typography component="h1" variant="h5" fontWeight={800}>Evidencija naplate</Typography>
          <Typography color="text.secondary">Pregled naplaćenih dnevnih vozila po datumu</Typography>
        </Box>
        <Button type="button" variant="outlined" color="inherit" onClick={onZatvori}>
          Nazad
        </Button>
      </Stack>

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {greskaFirmi && <Alert severity="error" sx={{ mb: 2 }}>{greskaFirmi}</Alert>}
      {poruka && <Alert severity="success" sx={{ mb: 2 }}>{poruka}</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField
          type="date"
          label="Datum"
          value={datum}
          onChange={(e) => {
            setUcitavam(true)
            setDatum(e.target.value)
          }}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ minWidth: { sm: 220 } }}
        />
        <Button type="button" variant="outlined" onClick={osveziNaplate} disabled={ucitavam}>
          {ucitavam ? <CircularProgress size={18} sx={{ mr: 1 }} /> : null}
          Osveži
        </Button>
        <Button type="button" variant="contained" onClick={otvoriNovuNaplatu}>
          Nova naplata
        </Button>
      </Stack>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="body2" color="text.secondary">Broj unosa naplate</Typography>
            <Typography variant="h5" fontWeight={800}>{zbir.broj}</Typography>
          </CardContent>
        </Card>
        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="body2" color="text.secondary">Ukupno naplaćeno</Typography>
            <Typography variant="h5" fontWeight={800} color="success.dark">{formatDinara(zbir.iznos)}</Typography>
          </CardContent>
        </Card>
      </Stack>

      {naplate.length === 0 && !ucitavam ? (
        <Alert severity="info">Nema evidentiranih naplata za izabrani datum.</Alert>
      ) : (
        <TableContainer component={Card} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell>Vreme</TableCell>
                <TableCell>Firma</TableCell>
                <TableCell>Tablica</TableCell>
                <TableCell align="right">Iznos</TableCell>
                <TableCell>Način</TableCell>
                <TableCell>Fiskalni račun</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {naplate.map((naplata) => (
                <TableRow key={naplata.id} hover sx={{ bgcolor: 'success.lighter' }}>
                  <TableCell>{new Date(naplata.vreme_naplate).toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit' })}</TableCell>
                  <TableCell>{naplata.firma_naziv}</TableCell>
                  <TableCell><strong>{naplata.tablica}</strong></TableCell>
                  <TableCell align="right">{formatDinara(naplata.iznos)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={naplata.nacin_placanja === 'kartica' ? 'primary' : 'success'}
                      label={naplata.nacin_placanja === 'kartica' ? 'Kartica' : 'Keš'}
                    />
                  </TableCell>
                  <TableCell>{naplata.broj_fiskalnog_racuna}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={formaOtvorena} onClose={() => !saljem && setFormaOtvorena(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={sacuvajNaplatu}>
          <DialogTitle>Nova naplata</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {greskaForme && <Alert severity="error">{greskaForme}</Alert>}
              <Autocomplete
                options={firme}
                value={izabranaFirma}
                onChange={(_, firma) => setFirmaId(firma?.id || '')}
                getOptionLabel={(firma) => firma.naziv}
                isOptionEqualToValue={(opcija, vrednost) => opcija.id === vrednost.id}
                loading={ucitavamFirme}
                renderInput={(params) => <TextField {...params} label="Firma" required />}
              />
              <TextField
                required
                label="Registarska oznaka"
                value={tablica}
                onChange={(e) => setTablica(e.target.value.toUpperCase())}
                inputProps={{ maxLength: 20 }}
              />
              <TextField
                required
                type="number"
                label="Iznos (din)"
                value={iznos}
                onChange={(e) => setIznos(e.target.value)}
                inputProps={{ min: 1, step: 1 }}
              />
              <TextField
                select
                required
                label="Način plaćanja"
                value={nacinPlacanja}
                onChange={(e) => setNacinPlacanja(e.target.value)}
              >
                <MenuItem value="kes">Keš</MenuItem>
                <MenuItem value="kartica">Kartica</MenuItem>
              </TextField>
              <TextField
                required
                label="Broj fiskalnog računa"
                value={brojRacuna}
                onChange={(e) => setBrojRacuna(e.target.value)}
              />
              <TextField
                required
                type="datetime-local"
                label="Datum i vreme naplate"
                value={vremeNaplate}
                onChange={(e) => setVremeNaplate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button type="button" variant="outlined" color="inherit" onClick={() => setFormaOtvorena(false)} disabled={saljem}>
              Otkaži
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="success"
              disabled={saljem}
              startIcon={saljem ? <CircularProgress size={18} color="inherit" /> : undefined}
            >
              Sačuvaj naplatu
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Container>
  )
}
