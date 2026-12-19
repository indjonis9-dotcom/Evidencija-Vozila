import { useState } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import ExpandMore from '@mui/icons-material/ExpandMore'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import EmailForma from './EmailForma'
import { ocistiTablicu } from './tablicaHelper'
import { izracunajMaksimumPoDanuISmeni } from './popisHelper'
import { sumirajNaplate } from './naplateHelper'
import { izracunajUkupnoPrekoracenje, jePrekoracenjePotvrdjeno } from './prekoracenjeHelper'

const formatDinara = (iznos) => `${new Intl.NumberFormat('sr-RS').format(iznos)} din`

export default function AdminIzvestaji() {
  const [tab, setTab] = useState('dnevni')

  return (
    <Box>
      <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
        Izveštaji
      </Typography>
      <Tabs
        value={tab}
        onChange={(_, novaTab) => setTab(novaTab)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Tip izveštaja"
        className="no-print"
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="dnevni" label="Dnevni" />
        <Tab value="firme" label="Po firmama" />
        <Tab value="vozila" label="Po vozilima" />
        <Tab value="mesecni" label="Mesečni" />
      </Tabs>

      {tab === 'dnevni' && <DnevniIzvestaj />}
      {tab === 'firme' && <FirmeIzvestaj />}
      {tab === 'vozila' && <VozilaIzvestaj />}
      {tab === 'mesecni' && <MesecniIzvestaj />}
    </Box>
  )
}

// ============ DNEVNI ============
function DnevniIzvestaj() {
  const [datum, setDatum] = useState(() => {
    const sada = new Date()
    return `${sada.getFullYear()}-${String(sada.getMonth() + 1).padStart(2, '0')}-${String(sada.getDate()).padStart(2, '0')}`
  })
  const [unosi, setUnosi] = useState([])
  const [naplate, setNaplate] = useState([])
  const [statistikaFirmi, setStatistikaFirmi] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [filterTip, setFilterTip] = useState('svi')
  const [filterFirma, setFilterFirma] = useState('')
  const [izmena, setIzmena] = useState(null)
  const [formaIzmene, setFormaIzmene] = useState({
    tablica: '',
    firma_id: '',
    tip_vozila: '',
    kategorija: 'mesecni',
    napomena: '',
  })
  const [cuvamIzmenu, setCuvamIzmenu] = useState(false)

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setUnosi([])
    setNaplate([])
    setStatistikaFirmi([])

    try {
      const pocetakDana = new Date(`${datum}T00:00:00`)
      const pocetakSutra = new Date(pocetakDana)
      pocetakSutra.setDate(pocetakSutra.getDate() + 1)
      const pocetak = pocetakDana.toISOString()
      const kraj = pocetakSutra.toISOString()

      // 1. Učitaj sve firme zbog kvote mesta (broj_mesta)
      const { data: firmeData, error: errFirme } = await supabase
        .from('firme')
        .select('id, naziv, broj_mesta, kategorija')
      if (errFirme) throw errFirme

      // 2. Učitaj unose za izabrani dan
      let query = supabase
        .from('evidencija')
        .select('*, firme(naziv), korisnici(ime)')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
        .order('vreme', { ascending: true })

      if (filterTip !== 'svi') query = query.eq('tip_unosa', filterTip)
      if (filterFirma) query = query.eq('firma_id', filterFirma)

      const { data, error } = await query
      if (error) throw error
      const ucitaniUnosi = data || []
      setUnosi(ucitaniUnosi)

      let upitNaplate = supabase
        .from('naplate_dnevnih_vozila')
        .select('id, firma_id, firma_naziv, tablica, iznos, nacin_placanja, broj_fiskalnog_racuna, vreme_naplate')
        .gte('vreme_naplate', pocetak)
        .lt('vreme_naplate', kraj)
        .order('vreme_naplate', { ascending: true })
      if (filterFirma) upitNaplate = upitNaplate.eq('firma_id', filterFirma)

      const { data: naplateData, error: errNaplate } = await upitNaplate
      if (errNaplate) throw errNaplate
      const ucitaneNaplate = naplateData || []
      setNaplate(ucitaneNaplate)

      // 3. Izračunaj pregled po firmama i prekoračenja tog dana (na osnovu popisa)
      const mapa = {}
      for (const f of (firmeData || [])) {
        if (f.broj_mesta !== null && f.broj_mesta !== undefined) {
          mapa[f.id] = {
            id: f.id,
            naziv: f.naziv,
            dozvoljeno: f.broj_mesta,
            mesecniTeretni: [],
            putnicka: [],
            dnevna: [],
            potvrdjenaPrekoracenja: [],
            ostala: []
          }
        }
      }

      const popisUnosi = ucitaniUnosi.filter(u => u.tip_unosa === 'popis')
      for (const v of popisUnosi) {
        const fId = v.firma_id || 'bez_firme'
        const fNaziv = v.firme?.naziv || 'Bez firme / Ostali'

        if (!mapa[fId]) {
          const nadjena = (firmeData || []).find(x => x.id === fId)
          mapa[fId] = {
            id: fId,
            naziv: fNaziv,
            dozvoljeno: nadjena?.broj_mesta ?? null,
            mesecniTeretni: [],
            putnicka: [],
            dnevna: [],
            potvrdjenaPrekoracenja: [],
            ostala: []
          }
        }

        if (v.tip_vozila === 'putnicko') {
          mapa[fId].putnicka.push(v)
        } else if (v.kategorija === 'dnevni') {
          mapa[fId].dnevna.push(v)
        } else if (v.kategorija === 'mesecni' && ['kamion', 'kombi', 'autobus'].includes(v.tip_vozila)) {
          mapa[fId].mesecniTeretni.push(v)
        } else {
          mapa[fId].ostala.push(v)
        }
      }

      for (const unos of ucitaniUnosi.filter(jePrekoracenjePotvrdjeno)) {
        const fId = unos.firma_id || 'bez_firme'
        if (!mapa[fId]) {
          const firma = (firmeData || []).find(x => x.id === fId)
          mapa[fId] = {
            id: fId,
            naziv: unos.firme?.naziv || firma?.naziv || 'Bez firme / Ostali',
            dozvoljeno: firma?.broj_mesta ?? null,
            mesecniTeretni: [],
            putnicka: [],
            dnevna: [],
            potvrdjenaPrekoracenja: [],
            ostala: [],
          }
        }
        mapa[fId].potvrdjenaPrekoracenja.push(unos)
      }

      const rezStatistika = Object.values(mapa)
        .filter(f => f.mesecniTeretni.length > 0 || f.putnicka.length > 0 || f.dnevna.length > 0 || f.potvrdjenaPrekoracenja.length > 0 || f.ostala.length > 0)
        .map(f => {
          const brMes = izracunajMaksimumPoDanuISmeni(f.mesecniTeretni).get(datum) || 0
          const brPut = izracunajMaksimumPoDanuISmeni(f.putnicka).get(datum) || 0
          const brDnev = izracunajMaksimumPoDanuISmeni(f.dnevna).get(datum) || 0
          const prekoracenjePoPopisu = (f.dozvoljeno !== null && brMes > f.dozvoljeno) ? (brMes - f.dozvoljeno) : 0
          const brojPotvrdjenihPrekoracenja = f.potvrdjenaPrekoracenja.length
          return {
            id: f.id,
            naziv: f.naziv,
            dozvoljeno: f.dozvoljeno,
            mesecni: brMes,
            putnicka: brPut,
            dnevna: brDnev,
            prekoracenjePoPopisu,
            brojPotvrdjenihPrekoracenja,
            prekoracenje: izracunajUkupnoPrekoracenje(prekoracenjePoPopisu, brojPotvrdjenihPrekoracenja),
          }
        })
        .sort((a, b) => b.prekoracenje - a.prekoracenje || a.naziv.localeCompare(b.naziv))

      setStatistikaFirmi(rezStatistika)
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const handleIzmeni = (unos) => {
    setGreska(null)
    setIzmena(unos)
    setFormaIzmene({
      tablica: unos.tablica || '',
      firma_id: unos.firma_id || '',
      tip_vozila: unos.tip_vozila || '',
      kategorija: unos.kategorija || 'mesecni',
      napomena: unos.napomena || '',
    })
  }

  const handleSacuvajIzmenu = async (e) => {
    e.preventDefault()
    if (!izmena) return

    const tablica = ocistiTablicu(formaIzmene.tablica)
    if (!tablica) {
      setGreska('Tablica je obavezna.')
      return
    }
    if (!formaIzmene.tip_vozila) {
      setGreska('Tip vozila je obavezan.')
      return
    }

    setGreska(null)
    setCuvamIzmenu(true)
    const { error } = await supabase
      .from('evidencija')
      .update({
        tablica,
        firma_id: formaIzmene.firma_id || null,
        tip_vozila: formaIzmene.tip_vozila,
        kategorija: formaIzmene.kategorija,
        napomena: formaIzmene.napomena.trim() || null,
      })
      .eq('id', izmena.id)

    setCuvamIzmenu(false)
    if (error) {
      setGreska(`Greška pri čuvanju izmene: ${error.message}`)
      return
    }

    setIzmena(null)
    await handleUcitaj()
  }

  const popisLista = unosi.filter(u => u.tip_unosa === 'popis')
  const ulaziLista = unosi.filter(u => u.tip_unosa === 'ulaz')
  const izlaziLista = unosi.filter(u => u.tip_unosa === 'izlaz')
  const prekoracenjaDanas = statistikaFirmi.filter(f => f.prekoracenje > 0)
  const potvrdjenaPrekoracenjaDanas = unosi.filter(jePrekoracenjePotvrdjeno)

  const tekstPopis = popisLista.map((u, i) =>
    `${i + 1}. ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${u.kategorija}`
  ).join('\n')

  const tekstUlazi = ulaziLista.map((u, i) =>
    `${i + 1}. ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${new Date(u.vreme).toLocaleTimeString('sr-RS')}`
  ).join('\n')

  const tekstIzlazi = izlaziLista.map((u, i) =>
    `${i + 1}. ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${new Date(u.vreme).toLocaleTimeString('sr-RS')}`
  ).join('\n')

  const tekstPoFirmama = statistikaFirmi.map(f =>
    `• ${f.naziv}: Mesečna=${f.mesecni}${f.dozvoljeno !== null ? '/' + f.dozvoljeno : ''} | Putnička=${f.putnicka} | Dnevna=${f.dnevna} | Prekoračenje ukupno=${f.prekoracenje} (popis=${f.prekoracenjePoPopisu}, potvrde=${f.brojPotvrdjenihPrekoracenja})`
  ).join('\n')

  const tekstPrekoracenja = prekoracenjaDanas.length > 0
    ? prekoracenjaDanas.map(f => `⚠️ ${f.naziv}: ukupno prekoračenje +${f.prekoracenje} (po popisu +${f.prekoracenjePoPopisu}, potvrde portira ${f.brojPotvrdjenihPrekoracenja})`).join('\n')
    : 'Nema prekoračenja utvrđenih popisom za ovaj dan.'
  const tekstPotvrdjenihPrekoracenja = potvrdjenaPrekoracenjaDanas.map(u =>
    `⚠️ ${u.firme?.naziv || 'Bez firme / Ostali'}: ${u.tablica} — ${new Date(u.vreme).toLocaleTimeString('sr-RS')} (potvrdio ${u.korisnici?.ime || 'portir'})`
  ).join('\n') || 'Nema prekoračenja potvrđenih tokom smene.'
  const zbirNaplate = sumirajNaplate(naplate)
  const tekstNaplate = naplate.map((naplata, i) =>
    `${i + 1}. ${new Date(naplata.vreme_naplate).toLocaleTimeString('sr-RS')} | ${naplata.firma_naziv} | ${naplata.tablica} | ${formatDinara(naplata.iznos)} | ${naplata.nacin_placanja === 'kartica' ? 'Kartica' : 'Keš'} | račun ${naplata.broj_fiskalnog_racuna}`
  ).join('\n') || '(nema naplata)'

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 2 }} className="no-print">
        <TextField
          type="date"
          label="Datum"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField select label="Tip" value={filterTip} onChange={(e) => setFilterTip(e.target.value)}>
          <MenuItem value="svi">Svi</MenuItem>
          <MenuItem value="popis">Popis</MenuItem>
          <MenuItem value="ulaz">Ulaz</MenuItem>
          <MenuItem value="izlaz">Izlaz</MenuItem>
        </TextField>
        <Button
          variant="contained"
          onClick={handleUcitaj}
          disabled={ucitavam}
          startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </Button>
      </Stack>

      <Box sx={{ mb: 2 }} className="no-print">
        <Typography variant="body2" fontWeight={700} sx={{ mb: 0.75 }}>Firma (opciono)</Typography>
        <PretragaFirmi vrednost={filterFirma} onPromena={setFilterFirma} placeholder="Sve firme — ili ukucaj naziv..." />
      </Box>

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {ucitavam && (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ justifyContent: 'center', py: 3 }}>
          <CircularProgress size={22} />
          <Typography color="text.secondary">Učitavam dnevni izveštaj...</Typography>
        </Stack>
      )}
      {(unosi.length > 0 || naplate.length > 0) && (
        <>
          {statistikaFirmi.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography component="h3" variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
                Pregled po firmama i prekoračenja ({datum})
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="Pregled po firmama i prekoračenja">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell>Firma</TableCell>
                      <TableCell align="center">Mesečna (teretna)</TableCell>
                      <TableCell align="center">Putnička</TableCell>
                      <TableCell align="center">Dnevna</TableCell>
                      <TableCell align="center">Ukupno prekoračenje</TableCell>
                      <TableCell align="center">Potvrdio portir</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                  {statistikaFirmi.map(f => (
                    <TableRow
                      key={f.id}
                      sx={{
                        bgcolor: f.prekoracenje > 0
                          ? 'error.lighter'
                          : f.dnevna > 0
                            ? 'success.lighter'
                            : undefined,
                      }}
                    >
                      <TableCell sx={{ fontWeight: 700 }}>{f.naziv}</TableCell>
                      <TableCell align="center">{f.mesecni} {f.dozvoljeno !== null ? `/ ${f.dozvoljeno}` : ''}</TableCell>
                      <TableCell align="center">{f.putnicka}</TableCell>
                      <TableCell align="center" sx={{ fontWeight: f.dnevna > 0 ? 700 : undefined }}>
                        {f.dnevna}
                      </TableCell>
                      <TableCell align="center">
                        <Chip
                          size="small"
                          label={f.prekoracenje > 0 ? `+${f.prekoracenje}` : 'OK'}
                          color={f.prekoracenje > 0 ? 'error' : 'success'}
                        />
                      </TableCell>
                      <TableCell align="center" sx={{ color: f.brojPotvrdjenihPrekoracenja > 0 ? 'warning.dark' : undefined, fontWeight: f.brojPotvrdjenihPrekoracenja > 0 ? 700 : undefined }}>
                        {f.brojPotvrdjenihPrekoracenja}
                      </TableCell>
                    </TableRow>
                  ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {potvrdjenaPrekoracenjaDanas.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography component="h3" variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
                Prekoračenja potvrđena tokom smene
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="Prekoračenja potvrđena tokom smene">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'warning.lighter' }}>
                      <TableCell>Vreme</TableCell>
                      <TableCell>Firma</TableCell>
                      <TableCell>Tablica</TableCell>
                      <TableCell>Tip vozila</TableCell>
                      <TableCell>Portir</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {potvrdjenaPrekoracenjaDanas.map(unos => (
                      <TableRow key={unos.id} sx={{ bgcolor: 'warning.lighter' }}>
                        <TableCell>{new Date(unos.vreme).toLocaleTimeString('sr-RS')}</TableCell>
                        <TableCell>{unos.firme?.naziv || 'Bez firme / Ostali'}</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>{unos.tablica}</TableCell>
                        <TableCell>{unos.tip_vozila}</TableCell>
                        <TableCell>{unos.korisnici?.ime || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {naplate.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography component="h3" variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>
                Naplate dnevnih vozila
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
                <Chip label={`Broj naplata: ${zbirNaplate.broj}`} />
                <Chip label={`Keš: ${formatDinara(zbirNaplate.kes.iznos)}`} color="success" />
                <Chip label={`Kartica: ${formatDinara(zbirNaplate.kartica.iznos)}`} color="primary" />
                <Chip label={`Ukupno: ${formatDinara(zbirNaplate.iznos)}`} color="secondary" />
              </Stack>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="Dnevne naplate vozila">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell>Vreme</TableCell>
                      <TableCell>Firma</TableCell>
                      <TableCell>Tablica</TableCell>
                      <TableCell align="right">Iznos</TableCell>
                      <TableCell>Način plaćanja</TableCell>
                      <TableCell>Fiskalni račun</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {naplate.map((naplata) => (
                      <TableRow key={naplata.id} hover sx={{ bgcolor: 'success.lighter' }}>
                        <TableCell>{new Date(naplata.vreme_naplate).toLocaleTimeString('sr-RS')}</TableCell>
                        <TableCell>{naplata.firma_naziv}</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>{naplata.tablica}</TableCell>
                        <TableCell align="right">{formatDinara(naplata.iznos)}</TableCell>
                        <TableCell>{naplata.nacin_placanja === 'kartica' ? 'Kartica' : 'Keš'}</TableCell>
                        <TableCell>{naplata.broj_fiskalnog_racuna}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {unosi.length > 0 && (
            <>
              <Typography sx={{ mb: 1.5 }}><strong>Ukupno unosa:</strong> {unosi.length}</Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="Dnevni unosi">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell>Vreme</TableCell>
                      <TableCell>Tip</TableCell>
                      <TableCell>Tablica</TableCell>
                      <TableCell>Tip vozila</TableCell>
                      <TableCell>Firma</TableCell>
                      <TableCell>Napomena</TableCell>
                      <TableCell>Portir</TableCell>
                      <TableCell className="no-print" align="right">Akcije</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {unosi.map((u) => (
                      <TableRow
                        key={u.id}
                        hover
                        sx={{ bgcolor: u.kategorija === 'dnevni' ? 'success.lighter' : undefined }}
                      >
                        <TableCell>{new Date(u.vreme).toLocaleTimeString('sr-RS')}</TableCell>
                        <TableCell>{u.tip_unosa}</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>{u.tablica}</TableCell>
                        <TableCell>{u.tip_vozila}</TableCell>
                        <TableCell>{u.firme?.naziv || '-'}</TableCell>
                        <TableCell sx={{ color: u.napomena?.includes('PREKORAČENJE POTVRĐENO') ? 'warning.dark' : undefined }}>
                          {u.napomena || '-'}
                        </TableCell>
                        <TableCell>{u.korisnici?.ime || '-'}</TableCell>
                        <TableCell className="no-print" align="right">
                          <Button type="button" size="small" variant="outlined" onClick={() => handleIzmeni(u)}>
                            Izmeni
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}

          <Button className="no-print" variant="contained" onClick={handleStampa} sx={{ mt: 2 }}>
            Štampaj
          </Button>

          <EmailForma
            subject={`Dnevni izveštaj — ${datum}`}
            datum={datum}
            portir="Admin izveštaj"
            brojVozila={popisLista.length}
            sadrzaj={`Popis:\n${tekstPopis || '(nema popisanih vozila)'}\n\nPo firmama:\n${tekstPoFirmama || '(nema podataka)'}\n\nPrekoračenja utvrđena popisom:\n${tekstPrekoracenja}\n\nPrekoračenja potvrđena tokom smene:\n${tekstPotvrdjenihPrekoracenja}\n\nNaplata dnevnih vozila:\nBroj naplata: ${zbirNaplate.broj} | Keš: ${formatDinara(zbirNaplate.kes.iznos)} | Kartica: ${formatDinara(zbirNaplate.kartica.iznos)} | Ukupno: ${formatDinara(zbirNaplate.iznos)}\n${tekstNaplate}`}
            brojUlaza={ulaziLista.length}
            ulazi={tekstUlazi}
            brojIzlaza={izlaziLista.length}
            izlazi={tekstIzlazi}
            poFirmama={tekstPoFirmama}
            prekoracenja={`${tekstPrekoracenja}\n\nPotvrđena tokom smene:\n${tekstPotvrdjenihPrekoracenja}`}
          />
        </>
      )}

      {izmena && (
        <Dialog
          open
          fullWidth
          maxWidth="sm"
          onClose={(_, reason) => {
            if (reason === 'backdropClick' && !cuvamIzmenu) setIzmena(null)
          }}
          disableEscapeKeyDown
        >
          <DialogTitle>Ispravka unosa: {izmena.tablica}</DialogTitle>
          <Box component="form" onSubmit={handleSacuvajIzmenu}>
            <DialogContent>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Vreme, tip unosa, smena i portir ostaju nepromenjeni.
              </Typography>
              <Stack spacing={2}>
                <TextField
                  fullWidth
                  required
                  label="Tablica"
                  value={formaIzmene.tablica}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, tablica: e.target.value })}
                  onBlur={() => setFormaIzmene((forma) => ({ ...forma, tablica: ocistiTablicu(forma.tablica) }))}
                  slotProps={{ htmlInput: { style: { textTransform: 'uppercase' } } }}
                />
                <Box>
                  <Typography variant="body2" fontWeight={600} sx={{ mb: 0.75 }}>Firma</Typography>
                <PretragaFirmi
                  vrednost={formaIzmene.firma_id}
                  onPromena={(firmaId) => setFormaIzmene((forma) => ({ ...forma, firma_id: firmaId }))}
                />
                </Box>
                <TextField
                  select
                  fullWidth
                  required
                  label="Tip vozila"
                  value={formaIzmene.tip_vozila}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, tip_vozila: e.target.value })}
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
                  value={formaIzmene.kategorija}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, kategorija: e.target.value })}
                >
                  <MenuItem value="mesecni">Mesečni</MenuItem>
                  <MenuItem value="dnevni">Dnevni</MenuItem>
                  <MenuItem value="gost">Gost</MenuItem>
                  <MenuItem value="utovar_istovar">Utovar/Istovar</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  label="Napomena"
                  value={formaIzmene.napomena}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, napomena: e.target.value })}
                />
                {greska && <Alert severity="error">{greska}</Alert>}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button type="button" disabled={cuvamIzmenu} variant="outlined" color="inherit" onClick={() => setIzmena(null)}>
                Otkaži
              </Button>
              <Button type="submit" disabled={cuvamIzmenu} variant="contained" color="success">
                  {cuvamIzmenu ? 'Čuvam...' : 'Sačuvaj izmenu'}
              </Button>
            </DialogActions>
          </Box>
        </Dialog>
      )}
    </Box>
  )
}

// ============ PO FIRMAMA ============
function FirmeIzvestaj() {
  const [mesec, setMesec] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [podaci, setPodaci] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [filterFirma, setFilterFirma] = useState('')

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setPodaci([])
    try {
      const [godina, m] = mesec.split('-').map(Number)
      const pocetak = new Date(godina, m - 1, 1).toISOString()
      const kraj = new Date(godina, m, 1).toISOString()

      let firmeQuery = supabase.from('firme').select('id, naziv, kategorija, broj_mesta').order('naziv')
      if (filterFirma) firmeQuery = firmeQuery.eq('id', filterFirma)

      const { data: firme, error: errF } = await firmeQuery
      if (errF) throw errF

      const { data: evidencija, error: errE } = await supabase
        .from('evidencija')
        .select('firma_id, tip_unosa, tip_vozila, tablica, vreme, smena_id, napomena, prekoracenje_potvrdjeno')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
      if (errE) throw errE

      const rezultat = (firme || []).map(f => {
        const vozila = (evidencija || []).filter(e => e.firma_id === f.id)
        const popis = vozila.filter(e => e.tip_unosa === 'popis')
        const ulaz = vozila.filter(e => e.tip_unosa === 'ulaz').length
        const izlaz = vozila.filter(e => e.tip_unosa === 'izlaz').length
        const jedinstveneTablice = new Set(popis.map(e => e.tablica)).size
        const poDanu = izracunajMaksimumPoDanuISmeni(
          popis.filter(e => ['kamion', 'kombi', 'autobus'].includes(e.tip_vozila)),
        )
        const mestaVozila = Math.max(0, ...poDanu.values())
        const prekoracenjePoPopisu = f.broj_mesta ? Math.max(0, mestaVozila - f.broj_mesta) : 0
        const potvrdjenaPrekoracenja = vozila.filter(jePrekoracenjePotvrdjeno).length
        const prekoracenje = izracunajUkupnoPrekoracenje(prekoracenjePoPopisu, potvrdjenaPrekoracenja)

        return {
          naziv: f.naziv,
          kategorija: f.kategorija,
          broj_mesta: f.broj_mesta,
          popis: popis.length,
          jedinstvene: jedinstveneTablice,
          mesta_vozila: mestaVozila,
          prekoracenjePoPopisu,
          prekoracenje,
          potvrdjenaPrekoracenja,
          ulaz,
          izlaz,
        }
      }).filter(r => r.popis > 0 || r.ulaz > 0 || r.izlaz > 0 || r.potvrdjenaPrekoracenja > 0)

      setPodaci(rezultat)
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (podaci.length === 0) return ''
    return podaci.map(r =>
      `${r.naziv} | mesta: ${r.broj_mesta || '-'} | teretna: ${r.mesta_vozila} | prekoračenje po popisu: ${r.prekoracenjePoPopisu} | potvrđeno tokom smene: ${r.potvrdjenaPrekoracenja} | ukupno prekoračenje: ${r.prekoracenje} | ulaz: ${r.ulaz} | izlaz: ${r.izlaz}`
    ).join('\n')
  }

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 2 }} className="no-print">
        <TextField
          type="month"
          label="Mesec"
          value={mesec}
          onChange={(e) => setMesec(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button
          variant="contained"
          onClick={handleUcitaj}
          disabled={ucitavam}
          startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </Button>
      </Stack>

      <Box sx={{ mb: 2 }} className="no-print">
        <Typography variant="body2" fontWeight={700} sx={{ mb: 0.75 }}>Firma (opciono)</Typography>
        <PretragaFirmi vrednost={filterFirma} onPromena={setFilterFirma} placeholder="Sve firme — ili ukucaj naziv..." />
      </Box>

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {ucitavam && (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ justifyContent: 'center', py: 3 }}>
          <CircularProgress size={22} />
          <Typography color="text.secondary">Učitavam izveštaj po firmama...</Typography>
        </Stack>
      )}
      {podaci.length > 0 && (
        <>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Mesečni izveštaj po firmama">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell>Firma</TableCell>
                  <TableCell>Mesta</TableCell>
                  <TableCell>Teretna</TableCell>
                  <TableCell>Po popisu</TableCell>
                  <TableCell>Potvrdio portir</TableCell>
                  <TableCell>Ukupno</TableCell>
                  <TableCell>Ulaz</TableCell>
                  <TableCell>Izlaz</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
              {podaci.map((r) => (
                <TableRow
                  key={r.naziv}
                  hover
                  sx={{ bgcolor: r.prekoracenje > 0 ? 'error.lighter' : undefined }}
                >
                  <TableCell sx={{ fontWeight: 700 }}>{r.naziv}</TableCell>
                  <TableCell>{r.broj_mesta || '-'}</TableCell>
                  <TableCell>{r.mesta_vozila}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={r.prekoracenjePoPopisu}
                      color={r.prekoracenjePoPopisu > 0 ? 'error' : 'success'}
                    />
                  </TableCell>
                  <TableCell sx={{ color: r.potvrdjenaPrekoracenja > 0 ? 'warning.dark' : undefined, fontWeight: r.potvrdjenaPrekoracenja > 0 ? 700 : undefined }}>
                    {r.potvrdjenaPrekoracenja}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={r.prekoracenje}
                      color={r.prekoracenje > 0 ? 'error' : 'success'}
                    />
                  </TableCell>
                  <TableCell>{r.ulaz}</TableCell>
                  <TableCell>{r.izlaz}</TableCell>
                </TableRow>
              ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Button className="no-print" variant="contained" onClick={handleStampa} sx={{ mt: 2 }}>
            Štampaj
          </Button>

          <EmailForma
            subject={`Mesečni izveštaj po firmama — ${mesec}`}
            datum={mesec}
            portir="Admin izveštaj"
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
    </Box>
  )
}

// ============ PO VOZILIMA ============
function VozilaIzvestaj() {
  const [odDatuma, setOdDatuma] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() - 1)
    return d.toISOString().slice(0, 10)
  })
  const [doDatuma, setDoDatuma] = useState(() => new Date().toISOString().slice(0, 10))
  const [podaci, setPodaci] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [pretraga, setPretraga] = useState('')
  const [filterFirma, setFilterFirma] = useState('')

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setPodaci([])
    try {
      const pocetak = `${odDatuma}T00:00:00`
      const kraj = new Date(new Date(doDatuma).getTime() + 24 * 60 * 60 * 1000).toISOString()

      let query = supabase
        .from('evidencija')
        .select('tablica, tip_vozila, kategorija, firma_id, vreme, firme(naziv)')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
        .order('vreme', { ascending: false })

      if (filterFirma) query = query.eq('firma_id', filterFirma)

      const { data, error } = await query
      if (error) throw error

      const mapa = {}
      for (const e of (data || [])) {
        if (!mapa[e.tablica]) {
          mapa[e.tablica] = {
            tablica: e.tablica,
            tip_vozila: e.tip_vozila,
            kategorija: e.kategorija,
            firma: e.firme?.naziv || '-',
            broj: 0,
            poslednji: e.vreme,
          }
        }
        if (e.kategorija === 'dnevni') {
          mapa[e.tablica].kategorija = 'dnevni'
        }
        mapa[e.tablica].broj++
        if (new Date(e.vreme) > new Date(mapa[e.tablica].poslednji)) {
          mapa[e.tablica].poslednji = e.vreme
        }
      }

      setPodaci(Object.values(mapa).sort((a, b) => b.broj - a.broj))
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const filtrirano = pretraga.trim()
    ? podaci.filter(p => p.tablica.toLowerCase().includes(pretraga.toLowerCase()) || p.firma.toLowerCase().includes(pretraga.toLowerCase()))
    : podaci

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (filtrirano.length === 0) return ''
    return filtrirano.map(p =>
      `${p.tablica} | ${p.tip_vozila} | ${p.firma} | broj: ${p.broj} | poslednji: ${new Date(p.poslednji).toLocaleString('sr-RS')}`
    ).join('\n')
  }

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 2 }} className="no-print">
        <TextField
          type="date"
          label="Od"
          value={odDatuma}
          onChange={(e) => setOdDatuma(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          type="date"
          label="Do"
          value={doDatuma}
          onChange={(e) => setDoDatuma(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button
          variant="contained"
          onClick={handleUcitaj}
          disabled={ucitavam}
          startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </Button>
      </Stack>

      <Box sx={{ mb: 2 }} className="no-print">
        <Typography variant="body2" fontWeight={700} sx={{ mb: 0.75 }}>Firma (opciono)</Typography>
        <PretragaFirmi vrednost={filterFirma} onPromena={setFilterFirma} placeholder="Sve firme — ili ukucaj naziv..." />
      </Box>

      {podaci.length > 0 && (
        <TextField
          fullWidth
          label="Pretraži tablicu ili firmu"
          value={pretraga}
          onChange={(e) => setPretraga(e.target.value)}
          className="no-print"
          sx={{ mb: 2 }}
        />
      )}

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {ucitavam && (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ justifyContent: 'center', py: 3 }}>
          <CircularProgress size={22} />
          <Typography color="text.secondary">Učitavam izveštaj po vozilima...</Typography>
        </Stack>
      )}

      {filtrirano.length > 0 && (
        <>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Izveštaj po vozilima">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell>Tablica</TableCell>
                  <TableCell>Tip</TableCell>
                  <TableCell>Firma</TableCell>
                  <TableCell>Broj unosa</TableCell>
                  <TableCell>Poslednji</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
              {filtrirano.map((p) => (
                <TableRow
                  key={p.tablica}
                  hover
                  sx={{ bgcolor: p.kategorija === 'dnevni' ? 'success.lighter' : undefined }}
                >
                  <TableCell sx={{ fontWeight: 700 }}>{p.tablica}</TableCell>
                  <TableCell>{p.tip_vozila}</TableCell>
                  <TableCell>{p.firma}</TableCell>
                  <TableCell>{p.broj}</TableCell>
                  <TableCell>{new Date(p.poslednji).toLocaleString('sr-RS')}</TableCell>
                </TableRow>
              ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Button className="no-print" variant="contained" onClick={handleStampa} sx={{ mt: 2 }}>
            Štampaj
          </Button>

          <EmailForma
            subject={`Izveštaj po vozilima — ${odDatuma} do ${doDatuma}`}
            datum={`${odDatuma} - ${doDatuma}`}
            portir="Admin izveštaj"
            brojVozila={filtrirano.length}
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
    </Box>
  )
}

function MesecniIzvestaj() {
  const [mesec, setMesec] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [podaci, setPodaci] = useState(null)
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setPodaci(null)
    try {
      const [godina, m] = mesec.split('-').map(Number)
      const pocetak = new Date(godina, m - 1, 1).toISOString()
      const kraj = new Date(godina, m, 1).toISOString()

      const [
        { data: evidencijaData, error: errEvidencija },
        { data: naplateData, error: errNaplate },
      ] = await Promise.all([
        supabase
          .from('evidencija')
          .select('id, firma_id, tip_unosa, tip_vozila, tablica, kategorija, vreme, smena_id, napomena, prekoracenje_potvrdjeno, portir_id, korisnici(ime), firme(naziv, broj_mesta, kategorija)')
          .gte('vreme', pocetak)
          .lt('vreme', kraj),
        supabase
          .from('naplate_dnevnih_vozila')
          .select('firma_id, firma_naziv, tablica, iznos, nacin_placanja, broj_fiskalnog_racuna, vreme_naplate')
          .gte('vreme_naplate', pocetak)
          .lt('vreme_naplate', kraj),
      ])
      if (errEvidencija) throw errEvidencija
      if (errNaplate) throw errNaplate

      const grupe = new Map()
      for (const zapis of evidencijaData || []) {
        const firmaId = zapis.firma_id || 'bez-firme'
        if (!grupe.has(firmaId)) {
          grupe.set(firmaId, {
            id: firmaId,
            naziv: zapis.firme?.naziv || 'Bez firme / Ostali',
            kategorijaFirme: zapis.firme?.kategorija || null,
            brojMesta: zapis.firme?.broj_mesta ?? null,
            unosi: [],
          })
        }
        grupe.get(firmaId).unosi.push(zapis)
      }

      const firme = [...grupe.values()].map(firma => {
        const popisi = firma.unosi.filter(z => z.tip_unosa === 'popis')
        const ulazi = firma.unosi.filter(z => z.tip_unosa === 'ulaz')
        const izlazi = firma.unosi.filter(z => z.tip_unosa === 'izlaz')
        const potvrdjenaPrekoracenja = firma.unosi.filter(jePrekoracenjePotvrdjeno)
        const vozila = new Map()
        const poTipu = {}
        const poKategoriji = {}

        for (const zapis of popisi) {
          const tablica = zapis.tablica || 'NEPOZNATO'
          if (!vozila.has(tablica)) {
            vozila.set(tablica, {
              tablica,
              tip: zapis.tip_vozila || 'Nepoznat tip',
              kategorija: zapis.kategorija || 'Bez kategorije',
              brojPopisa: 0,
            })
          }
          vozila.get(tablica).brojPopisa += 1
          const tip = zapis.tip_vozila || 'Nepoznat tip'
          const kategorija = zapis.kategorija || 'Bez kategorije'
          poTipu[tip] = (poTipu[tip] || 0) + 1
          poKategoriji[kategorija] = (poKategoriji[kategorija] || 0) + 1
        }

        const poDanu = firma.brojMesta !== null
          ? izracunajMaksimumPoDanuISmeni(popisi.filter(zapis =>
            ['kamion', 'kombi', 'autobus'].includes(zapis.tip_vozila) &&
            zapis.kategorija === 'mesecni',
          ))
          : new Map()
        const prekrseniDani = [...poDanu.entries()]
          .map(([dan, brojVozila]) => ({
            dan,
            brojVozila,
            prekoracenje: Math.max(0, brojVozila - firma.brojMesta),
          }))
          .filter(dan => dan.prekoracenje > 0)
          .sort((a, b) => a.dan.localeCompare(b.dan))
        const ukupnoPrekoracenjePoPopisu = prekrseniDani.reduce((suma, dan) => suma + dan.prekoracenje, 0)
        const ukupnoPrekoracenje = izracunajUkupnoPrekoracenje(
          ukupnoPrekoracenjePoPopisu,
          potvrdjenaPrekoracenja.length,
        )

        return {
          ...firma,
          popis: popisi.length,
          ulaz: ulazi.length,
          izlaz: izlazi.length,
          potvrdjenaPrekoracenja,
          vozila: [...vozila.values()].sort((a, b) => a.tablica.localeCompare(b.tablica, 'sr')),
          poTipu,
          poKategoriji,
          prekrseniDani,
          maxTeretnih: Math.max(0, ...poDanu.values()),
          ukupnoPrekoracenjePoPopisu,
          ukupnoPrekoracenje,
        }
      }).sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr'))

      const sviUnosi = evidencijaData || []
      const ukupno = sviUnosi.length
      const popis = sviUnosi.filter(e => e.tip_unosa === 'popis').length
      const ulaz = sviUnosi.filter(e => e.tip_unosa === 'ulaz').length
      const izlaz = sviUnosi.filter(e => e.tip_unosa === 'izlaz').length
      const jedinstveneTablice = new Set(sviUnosi.filter(e => e.tablica).map(e => e.tablica)).size
      const naplateGrupe = new Map()
      for (const naplata of naplateData || []) {
        const firmaId = naplata.firma_id || naplata.firma_naziv
        if (!naplateGrupe.has(firmaId)) {
          naplateGrupe.set(firmaId, { id: firmaId, naziv: naplata.firma_naziv, naplate: [] })
        }
        naplateGrupe.get(firmaId).naplate.push(naplata)
      }
      const naplatePoFirmama = [...naplateGrupe.values()]
        .map(firma => ({ ...firma, ...sumirajNaplate(firma.naplate) }))
        .sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr'))
      const zbirNaplate = sumirajNaplate(naplateData || [])

      setPodaci({ ukupno, popis, ulaz, izlaz, jedinstveneTablice, firme, zbirNaplate, naplatePoFirmama })
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (!podaci) return ''
    const detaljiFirmi = podaci.firme.map(firma => {
      const listaVozila = firma.vozila.map(v =>
        `  ${v.tablica} | ${v.tip} | ${v.kategorija} | popisana ${v.brojPopisa}x`
      ).join('\n') || '  (nema vozila na popisu)'
      const prekrseniDani = firma.prekrseniDani.map(d =>
        `  ${d.dan}: ${d.brojVozila} vozila, prekoračenje +${d.prekoracenje}`
      ).join('\n') || '  Nema prekoračenja'
      const potvrdjenaPrekoracenja = firma.potvrdjenaPrekoracenja.map(z =>
        `  ${new Date(z.vreme).toLocaleString('sr-RS')}: ${z.tablica} (${z.tip_vozila}), potvrdio ${z.korisnici?.ime || 'portir'}`
      ).join('\n') || '  Nema potvrđenih prekoračenja'
      const poTipu = Object.entries(firma.poTipu).map(([tip, broj]) => `${tip}: ${broj}`).join(', ') || '-'
      const poKategoriji = Object.entries(firma.poKategoriji).map(([kategorija, broj]) => `${kategorija}: ${broj}`).join(', ') || '-'
      return `${firma.naziv} | kategorija firme: ${firma.kategorijaFirme || '-'} | dozvoljeno mesta: ${firma.brojMesta ?? '-'}\nPopis: ${firma.popis} | Ulaz: ${firma.ulaz} | Izlaz: ${firma.izlaz}\nPo tipu vozila: ${poTipu}\nPo kategoriji: ${poKategoriji}\nVozila:\n${listaVozila}\nPrekoračenja po danima (popis):\n${prekrseniDani}\nPrekoračenja potvrđena tokom smene:\n${potvrdjenaPrekoracenja}\nUkupno prekoračenje: ${firma.ukupnoPrekoracenjePoPopisu} po popisu + ${firma.potvrdjenaPrekoracenja.length} potvrda = ${firma.ukupnoPrekoracenje}`
    }).join('\n\n')
    const detaljiNaplate = podaci.naplatePoFirmama.map(firma =>
      `${firma.naziv}: ${firma.broj} naplata | keš ${formatDinara(firma.kes.iznos)} | kartica ${formatDinara(firma.kartica.iznos)} | ukupno ${formatDinara(firma.iznos)}`
    ).join('\n') || '(nema naplata u izabranom mesecu)'

    return `Mesečni izveštaj: ${mesec}\nUkupno unosa: ${podaci.ukupno}\nJedinstvenih tablica u svim unosima: ${podaci.jedinstveneTablice}\nPopis: ${podaci.popis} | Ulaz: ${podaci.ulaz} | Izlaz: ${podaci.izlaz}\n\nNAPLATE DNEVNIH VOZILA\nBroj naplata: ${podaci.zbirNaplate.broj} | Keš: ${formatDinara(podaci.zbirNaplate.kes.iznos)} | Kartica: ${formatDinara(podaci.zbirNaplate.kartica.iznos)} | Ukupno: ${formatDinara(podaci.zbirNaplate.iznos)}\n${detaljiNaplate}\n\nPREGLED PO FIRMAMA\n\n${detaljiFirmi || '(nema podataka za izabrani mesec)'}`
  }

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 2 }} className="no-print">
        <TextField
          type="month"
          label="Mesec"
          value={mesec}
          onChange={(e) => setMesec(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button
          variant="contained"
          onClick={handleUcitaj}
          disabled={ucitavam}
          startIcon={ucitavam ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </Button>
      </Stack>

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {ucitavam && (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ justifyContent: 'center', py: 3 }}>
          <CircularProgress size={22} />
          <Typography color="text.secondary">Učitavam mesečni izveštaj...</Typography>
        </Stack>
      )}
      {podaci && (
        <>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography component="h3" variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
              Zbirno za {mesec}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap flexWrap="wrap">
              <Chip label={`Ukupno unosa: ${podaci.ukupno}`} />
              <Chip label={`Jedinstvenih vozila: ${podaci.jedinstveneTablice}`} />
              <Chip label={`Popis: ${podaci.popis}`} color="primary" />
              <Chip label={`Ulaz: ${podaci.ulaz}`} color="success" />
              <Chip label={`Izlaz: ${podaci.izlaz}`} color="error" />
              <Chip label={`Naplata: ${podaci.zbirNaplate.broj} unosa · ${formatDinara(podaci.zbirNaplate.iznos)}`} color="secondary" />
            </Stack>
          </Paper>

          <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
            Naplate po firmama
          </Typography>
          {podaci.naplatePoFirmama.length === 0 ? (
            <Alert severity="info" sx={{ mb: 2 }}>Nema naplata za izabrani mesec.</Alert>
          ) : (
            <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
              <Table size="small" aria-label="Mesečne naplate po firmama">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell>Firma</TableCell>
                    <TableCell align="right">Broj naplata</TableCell>
                    <TableCell align="right">Keš</TableCell>
                    <TableCell align="right">Kartica</TableCell>
                    <TableCell align="right">Ukupno</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {podaci.naplatePoFirmama.map((firma) => (
                    <TableRow key={firma.id} hover sx={{ bgcolor: 'success.lighter' }}>
                      <TableCell sx={{ fontWeight: 700 }}>{firma.naziv}</TableCell>
                      <TableCell align="right">{firma.broj}</TableCell>
                      <TableCell align="right">{formatDinara(firma.kes.iznos)}</TableCell>
                      <TableCell align="right">{formatDinara(firma.kartica.iznos)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{formatDinara(firma.iznos)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell sx={{ fontWeight: 800 }}>Ukupno</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>{podaci.zbirNaplate.broj}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>{formatDinara(podaci.zbirNaplate.kes.iznos)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>{formatDinara(podaci.zbirNaplate.kartica.iznos)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>{formatDinara(podaci.zbirNaplate.iznos)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
            Pregled po firmama ({podaci.firme.length})
          </Typography>
          {podaci.firme.length === 0 ? (
            <Alert severity="info">Nema podataka za izabrani mesec.</Alert>
          ) : podaci.firme.map(firma => (
            <Paper
              component="section"
              key={firma.id}
              variant="outlined"
              sx={{
                p: { xs: 1.5, sm: 2 },
                mb: 1.5,
                breakInside: 'avoid',
                bgcolor: firma.ukupnoPrekoracenje > 0 ? 'error.lighter' : undefined,
                borderColor: firma.ukupnoPrekoracenje > 0 ? 'error.light' : undefined,
              }}
            >
              <Typography component="h4" variant="h6" fontWeight={800} sx={{ mb: 1 }}>
                {firma.naziv}
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
                <Chip size="small" label={`Kategorija: ${firma.kategorijaFirme || '-'}`} />
                <Chip size="small" label={`Mesta: ${firma.brojMesta ?? '-'}`} />
                <Chip size="small" label={`Popis: ${firma.popis}`} color="primary" />
                <Chip size="small" label={`Ulazi: ${firma.ulaz}`} color="success" />
                <Chip size="small" label={`Izlazi: ${firma.izlaz}`} color="error" />
              </Stack>
              <Typography variant="body2" sx={{ mb: 0.75 }}>
                <strong>Popis po tipu:</strong>{' '}
                {Object.entries(firma.poTipu).map(([tip, broj]) => `${tip}: ${broj}`).join(' | ') || '-'}
              </Typography>
              <Typography variant="body2" sx={{ mb: 0.75 }}>
                <strong>Popis po kategoriji:</strong>{' '}
                {Object.entries(firma.poKategoriji).map(([kategorija, broj]) => `${kategorija}: ${broj}`).join(' | ') || '-'}
              </Typography>
              {(firma.brojMesta !== null || firma.potvrdjenaPrekoracenja.length > 0) && (
                <Alert severity={firma.ukupnoPrekoracenje > 0 ? 'error' : 'success'} sx={{ mt: 1 }}>
                  {firma.brojMesta !== null && (
                    <Typography component="div">
                      Prekoračenje po popisu: {firma.maxTeretnih} / {firma.brojMesta} — {firma.ukupnoPrekoracenjePoPopisu}
                    </Typography>
                  )}
                  <Typography component="div">
                    Potvrđeno tokom smene: {firma.potvrdjenaPrekoracenja.length}
                  </Typography>
                  <strong>Ukupno prekoračenje: {firma.ukupnoPrekoracenje}</strong>
                </Alert>
              )}
              {firma.potvrdjenaPrekoracenja.length > 0 && (
                <Accordion disableGutters elevation={0} sx={{ mt: 1, border: 1, borderColor: 'warning.light', '&:before': { display: 'none' } }}>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography color="warning.dark" fontWeight={700}>
                      Prekoračenja potvrđena tokom smene ({firma.potvrdjenaPrekoracenja.length})
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Stack spacing={0.75}>
                      {firma.potvrdjenaPrekoracenja.map(unos => (
                        <Typography key={unos.id} variant="body2">
                          {new Date(unos.vreme).toLocaleString('sr-RS')}: {unos.tablica} ({unos.tip_vozila}), potvrdio {unos.korisnici?.ime || 'portir'}
                        </Typography>
                      ))}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              )}
              <Accordion disableGutters elevation={0} sx={{ mt: 1.5, border: 1, borderColor: 'divider', '&:before': { display: 'none' } }}>
                <AccordionSummary expandIcon={<ExpandMore />}>
                  <Typography fontWeight={700}>
                    Vozila na popisu ({firma.vozila.length} jedinstvenih tablica)
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                {firma.vozila.length === 0 ? (
                  <Typography color="text.secondary">Nema vozila na popisu.</Typography>
                ) : (
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small" aria-label={`Vozila na popisu firme ${firma.naziv}`}>
                      <TableHead>
                        <TableRow sx={{ bgcolor: 'action.hover' }}>
                          <TableCell>Tablica</TableCell>
                          <TableCell>Tip vozila</TableCell>
                          <TableCell>Kategorija</TableCell>
                          <TableCell>Broj popisa</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {firma.vozila.map(vozilo => (
                          <TableRow
                            key={vozilo.tablica}
                            hover
                            sx={{ bgcolor: vozilo.kategorija === 'dnevni' ? 'success.lighter' : undefined }}
                          >
                            <TableCell sx={{ fontWeight: 700 }}>{vozilo.tablica}</TableCell>
                            <TableCell>{vozilo.tip}</TableCell>
                            <TableCell>{vozilo.kategorija}</TableCell>
                            <TableCell>{vozilo.brojPopisa}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
                </AccordionDetails>
              </Accordion>
              {firma.prekrseniDani.length > 0 && (
                <Accordion disableGutters elevation={0} sx={{ mt: 1, border: 1, borderColor: 'error.light', '&:before': { display: 'none' } }}>
                  <AccordionSummary expandIcon={<ExpandMore />}>
                    <Typography color="error.dark" fontWeight={700}>
                      Prekoračenja ({firma.prekrseniDani.length} dana)
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Stack spacing={0.75}>
                      {firma.prekrseniDani.map(dan => (
                        <Typography key={dan.dan} variant="body2">
                          {dan.dan}: {dan.brojVozila} vozila, prekoračenje +{dan.prekoracenje}
                        </Typography>
                      ))}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              )}
            </Paper>
          ))}

          <Button className="no-print" variant="contained" onClick={handleStampa} sx={{ my: 2 }}>
            Štampaj
          </Button>

          <EmailForma
            subject={`Mesečni izveštaj po firmama — ${mesec}`}
            datum={mesec}
            portir="Admin izveštaj"
            brojVozila={podaci.jedinstveneTablice}
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
    </Box>
  )
}
