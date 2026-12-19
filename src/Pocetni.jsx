import { useState, useEffect } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  Add,
  Assessment,
  Assignment,
  Close,
  Description,
  EditOutlined,
  Home,
  LocalShipping,
  Logout,
  PlayArrow,
  Settings,
  ReceiptLong,
  SwapHoriz,
  Stop,
} from '@mui/icons-material'
import { supabase } from './supabaseClient'
import FormaVozila from './FormaVozila'
import FormaFirma from './FormaFirma'
import FormaNovoVozilo from './FormaNovoVozilo'
import FormaUlazIzlaz from './FormaUlazIzlaz'
import Izvestaj from './Izvestaj'
import DnevnaVozila from './DnevnaVozila'
import EvidencijaNaplata from './EvidencijaNaplata'
import Prekoracenja from './Prekoracenja'
import AdminPanel from './AdminPanel'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { nadjiAktivnuSmenu, nadjiKorisnika, nadjiIliKreirajSmenu, zavrsiSmenu } from './smenaHelper'
import { sumirajNaplate } from './naplateHelper'

const formatDinara = (iznos) => `${new Intl.NumberFormat('sr-RS').format(iznos)} din`

export default function Pocetni({ session, onOdjava }) {
  const [mod, setMod] = useState(null)
  const [podmod, setPodmod] = useState(null)
  const [prikaziFormu, setPrikaziFormu] = useState(false)
  const [prikaziFormuFirme, setPrikaziFormuFirme] = useState(false)
  const [prikaziFormuVozila, setPrikaziFormuVozila] = useState(false)
  const [prikaziPrekoracenja, setPrikaziPrekoracenja] = useState(false)
  const [prikaziAdmin, setPrikaziAdmin] = useState(false)
  const [prikaziDnevnaVozila, setPrikaziDnevnaVozila] = useState(false)
  const [prikaziEvidencijuNaplata, setPrikaziEvidencijuNaplata] = useState(false)
  const [brojPrisutnihDnevnihVozila, setBrojPrisutnihDnevnihVozila] = useState(null)
  const [greskaBrojaDnevnihVozila, setGreskaBrojaDnevnihVozila] = useState(null)
  const [pregledNaplateDanas, setPregledNaplateDanas] = useState(null)
  const [greskaPregledaNaplate, setGreskaPregledaNaplate] = useState(null)
  const [popis, setPopis] = useState([])
  const [ulaziIzlazi, setUlaziIzlazi] = useState([])
  const [greska, setGreska] = useState(null)
  const [korisnik, setKorisnik] = useState(null)
  const [smena, setSmena] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [prikaziIzvestaj, setPrikaziIzvestaj] = useState(false)
  const [prikaziIzvestajSmena, setPrikaziIzvestajSmena] = useState(false)
  const [popisZavrsen, setPopisZavrsen] = useState(false)
  const [aktivnaSmena, setAktivnaSmena] = useState(null)
  const [izmenaUnosa, setIzmenaUnosa] = useState(null)
  const [formaIzmene, setFormaIzmene] = useState({
    tablica: '',
    firma_id: '',
    tip_vozila: '',
    kategorija: 'mesecni',
    napomena: '',
  })
  const [cuvamIzmenu, setCuvamIzmenu] = useState(false)

  const jeAdmin = korisnik?.uloga === 'admin'

  useEffect(() => {
    async function ucitaj() {
      try {
        const k = await nadjiKorisnika(session.user.id)
        setKorisnik(k)
        if (k) {
          const aktivna = await nadjiAktivnuSmenu(k.id)
          setAktivnaSmena(aktivna)
        }
      } catch (e) {
        setGreska('Greška pri učitavanju korisnika: ' + e.message)
      }
    }
    ucitaj()
  }, [session])

  useEffect(() => {
    let aktivan = true

    if (!smena || mod || prikaziDnevnaVozila || prikaziEvidencijuNaplata) {
      return () => {
        aktivan = false
      }
    }

    async function ucitajPregledDugmadi() {
      const sada = new Date()
      const pocetakDana = new Date(sada.getFullYear(), sada.getMonth(), sada.getDate())
      const pocetakSutra = new Date(sada.getFullYear(), sada.getMonth(), sada.getDate() + 1)
      const [{ count, error }, { data: naplate, error: greskaNaplata }] = await Promise.all([
        supabase
          .from('dnevna_vozila_status')
          .select('id', { count: 'exact', head: true })
          .eq('prisutan', true),
        supabase
          .from('naplate_dnevnih_vozila')
          .select('iznos')
          .gte('vreme_naplate', pocetakDana.toISOString())
          .lt('vreme_naplate', pocetakSutra.toISOString()),
      ])

      if (!aktivan) return
      if (error) {
        setGreskaBrojaDnevnihVozila(`Greška pri učitavanju broja dnevnih vozila: ${error.message}`)
      } else {
        setBrojPrisutnihDnevnihVozila(count ?? 0)
        setGreskaBrojaDnevnihVozila(null)
      }

      if (greskaNaplata) {
        setGreskaPregledaNaplate(`Greška pri učitavanju naplata: ${greskaNaplata.message}`)
      } else {
        setPregledNaplateDanas(sumirajNaplate(naplate || []))
        setGreskaPregledaNaplate(null)
      }
    }

    ucitajPregledDugmadi()
    return () => {
      aktivan = false
    }
  }, [smena, mod, prikaziDnevnaVozila, prikaziEvidencijuNaplata])

  const ucitajPodatke = async (smenaId) => {
    if (!smenaId) return

    const { data: popisData, error: errPopis } = await supabase
      .from('evidencija')
      .select('*, firme(naziv, broj_mesta)')
      .eq('tip_unosa', 'popis')
      .eq('smena_id', smenaId)
      .order('vreme', { ascending: false })

    if (errPopis) setGreska(errPopis.message)
    else setPopis(popisData || [])

    const { data: uiData, error: errUI } = await supabase
      .from('evidencija')
      .select('*, firme(naziv, broj_mesta), korisnici(ime)')
      .in('tip_unosa', ['ulaz', 'izlaz'])
      .eq('smena_id', smenaId)
      .order('vreme', { ascending: false })

    if (errUI) setGreska(errUI.message)
    else setUlaziIzlazi(uiData || [])
  }

  const handlePreuzmiSmenu = async () => {
    setGreska(null)
    setUcitavam(true)
    try {
      if (!korisnik) throw new Error('Korisnik nije pronađen u tabeli korisnici.')
      const nadjenaSmena = await nadjiIliKreirajSmenu(korisnik.id)
      setAktivnaSmena(nadjenaSmena)
      setSmena(nadjenaSmena)
      setPopisZavrsen(localStorage.getItem(`popis-zavrsen-${nadjenaSmena.id}`) === 'da')
      await ucitajPodatke(nadjenaSmena.id)
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleZavrsiSmenu = async () => {
    if (!smena) return
    if (!confirm('Da li želiš da završiš smenu?')) return
    try {
      await zavrsiSmenu(smena.id)
      localStorage.removeItem(`popis-zavrsen-${smena.id}`)
      setPopisZavrsen(false)
      setAktivnaSmena(null)
      setSmena({ ...smena, status: 'zavrsena', vreme_kraja: new Date().toISOString() })
      setPrikaziIzvestaj(true)
    } catch (e) {
      setGreska(e.message)
    }
  }

  const handleSacuvano = () => {
    setPrikaziFormu(false)
    ucitajPodatke(smena?.id)
  }

  const handleZatvoriIzvestaj = () => {
    setPrikaziIzvestaj(false)
    setSmena(null)
    setMod(null)
    setPodmod(null)
    setPopis([])
    setUlaziIzlazi([])
  }

  const handleZavrsiPopis = () => {
    if (!confirm('Da li želite da završite popis? Moći ćete ponovo da ga nastavite u istoj smeni.')) return
    setPopisZavrsen(true)
    if (smena?.id) localStorage.setItem(`popis-zavrsen-${smena.id}`, 'da')
  }

  const handleNastaviPopis = () => {
    setPopisZavrsen(false)
    if (smena?.id) localStorage.removeItem(`popis-zavrsen-${smena.id}`)
  }

  const handleIzmeniUnos = (unos) => {
    setIzmenaUnosa(unos)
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
    if (!izmenaUnosa) return

    const tablica = ocistiTablicu(formaIzmene.tablica)
    if (!tablica) {
      setGreska('Tablica je obavezna.')
      return
    }
    if (!formaIzmene.tip_vozila) {
      setGreska('Tip vozila je obavezan.')
      return
    }

    setCuvamIzmenu(true)
    setGreska(null)

    const podaci = {
      tablica,
      firma_id: formaIzmene.firma_id || null,
      tip_vozila: formaIzmene.tip_vozila,
      kategorija: formaIzmene.kategorija,
      napomena: formaIzmene.napomena.trim() || null,
    }

    const { error } = await supabase
      .from('evidencija')
      .update(podaci)
      .eq('id', izmenaUnosa.id)

    if (error) {
      setGreska(error.message)
      setCuvamIzmenu(false)
      return
    }

    if (tablica !== 'NEPOZNATO') {
      const { data: postojeceVozilo } = await supabase
        .from('vozila')
        .select('id')
        .eq('tablica', tablica)
        .maybeSingle()

      if (postojeceVozilo) {
        await supabase
          .from('vozila')
          .update({
            firma_id: podaci.firma_id,
            tip_vozila: podaci.tip_vozila,
            kategorija: podaci.kategorija,
            napomena: podaci.napomena,
          })
          .eq('id', postojeceVozilo.id)
      } else {
        await supabase.from('vozila').insert({
          ...podaci,
          aktivan: true,
        })
      }
    }

    setCuvamIzmenu(false)
    setIzmenaUnosa(null)
    await ucitajPodatke(smena.id)
  }

  const handlePocetniEkran = () => {
    setMod(null)
    setPodmod(null)
    setPrikaziFormu(false)
    setSmena(null)
  }

  if (!korisnik && !greska) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Stack alignItems="center" spacing={2}>
          <CircularProgress />
          <Typography color="text.secondary">Učitavam korisnika...</Typography>
        </Stack>
      </Box>
    )
  }

  if (prikaziIzvestaj && smena) {
    return <Izvestaj smena={smena} popis={popis} ulaziIzlazi={ulaziIzlazi} korisnik={korisnik} onZatvori={handleZatvoriIzvestaj} />
  }

  if (prikaziIzvestajSmena && smena) {
    return (
      <Izvestaj
        smena={smena}
        popis={popis}
        ulaziIzlazi={ulaziIzlazi}
        korisnik={korisnik}
        onZatvori={() => setPrikaziIzvestajSmena(false)}
      />
    )
  }

  if (prikaziDnevnaVozila && smena) {
    return (
      <DnevnaVozila
        smenaId={smena.id}
        portirId={korisnik?.id}
        uloga={korisnik?.uloga}
        jeAdmin={jeAdmin}
        onZatvori={() => setPrikaziDnevnaVozila(false)}
      />
    )
  }

  if (prikaziEvidencijuNaplata) {
    return <EvidencijaNaplata onZatvori={() => setPrikaziEvidencijuNaplata(false)} />
  }

  if (prikaziPrekoracenja) {
    if (!jeAdmin) {
      return (
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={2} alignItems="flex-start">
                <Alert severity="error">Nemate pristup ovoj stranici.</Alert>
                <Button variant="outlined" onClick={() => setPrikaziPrekoracenja(false)}>
                  Nazad
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Container>
      )
    }
    return <Prekoracenja onZatvori={() => setPrikaziPrekoracenja(false)} />
  }

  if (prikaziAdmin) {
    if (!jeAdmin) {
      return (
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={2} alignItems="flex-start">
                <Alert severity="error">Nemate pristup ovoj stranici.</Alert>
                <Button variant="outlined" onClick={() => setPrikaziAdmin(false)}>
                  Nazad
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Container>
      )
    }
    return <AdminPanel onZatvori={() => setPrikaziAdmin(false)} />
  }

  return (
    <Container maxWidth="sm" sx={{ minHeight: '100vh', py: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 2 }}>
        <Box>
          <Typography component="div" fontWeight={800}>
            {korisnik?.ime || session.user.email}
          </Typography>
          {korisnik?.uloga && (
            <Chip label={korisnik.uloga} size="small" variant="outlined" sx={{ mt: 0.5 }} />
          )}
        </Box>
        <Button
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<Logout />}
          onClick={onOdjava}
        >
          Odjavi se
        </Button>
      </Box>

      <Divider sx={{ mb: 3 }} />
      <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
        <Box
          aria-label="NES"
          sx={{
            width: 192,
            height: 88,
            borderRadius: '50%',
            bgcolor: '#dc2626',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 40,
            fontWeight: 900,
            letterSpacing: '0.08em',
            boxShadow: '0 6px 16px rgba(220, 38, 38, 0.24)',
          }}
        >
          NES
        </Box>
      </Box>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}

      {!smena && (
        <Box>
          <Typography component="h1" variant="h5" fontWeight={800} sx={{ mb: 2 }}>
            Izaberi mod rada
          </Typography>
          <Button
            fullWidth
            size="large"
            variant="contained"
            color={aktivnaSmena ? 'success' : 'primary'}
            startIcon={ucitavam ? <CircularProgress size={20} color="inherit" /> : <PlayArrow />}
            onClick={handlePreuzmiSmenu}
            disabled={ucitavam}
            sx={{ py: 2, mb: 3, justifyContent: 'flex-start' }}
          >
            {ucitavam
              ? (aktivnaSmena ? 'Nastavljam smenu...' : 'Kreiram smenu...')
              : aktivnaSmena
                ? 'Nastavi smenu'
                : 'Preuzmi smenu (Popis + Evidencija)'}
          </Button>

          <Divider sx={{ my: 3 }} />
          <Typography component="h2" variant="h6" fontWeight={800}>
            Baza podataka
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Dodaj novu firmu ili vozilo u bazu (opciono):
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setPrikaziFormuFirme(!prikaziFormuFirme)}
            >
              Dodaj firmu
            </Button>
            <Button
              variant="contained"
              color="success"
              startIcon={<Add />}
              onClick={() => setPrikaziFormuVozila(!prikaziFormuVozila)}
            >
              Dodaj vozilo
            </Button>
            {jeAdmin && (
              <Button
                variant="contained"
                color="error"
                startIcon={<Assessment />}
                onClick={() => setPrikaziPrekoracenja(true)}
              >
                Prekoračenja
              </Button>
            )}
            {jeAdmin && (
              <Button
                variant="contained"
                color="secondary"
                startIcon={<Settings />}
                onClick={() => setPrikaziAdmin(true)}
              >
                Admin panel
              </Button>
            )}
          </Stack>

          {prikaziFormuFirme && (
            <FormaFirma
              jeAdmin={jeAdmin}
              onSacuvano={() => setPrikaziFormuFirme(false)}
              onOtkazi={() => setPrikaziFormuFirme(false)}
            />
          )}
          {prikaziFormuVozila && (
            <FormaNovoVozilo onSacuvano={() => setPrikaziFormuVozila(false)} onOtkazi={() => setPrikaziFormuVozila(false)} />
          )}
        </Box>
      )}

      {smena && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            <Typography component="h2" variant="h5" fontWeight={800}>
              Smena u toku
            </Typography>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Home />}
                onClick={handlePocetniEkran}
              >
                Početni ekran
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Description />}
                onClick={() => setPrikaziIzvestajSmena(true)}
              >
                Izveštaj
              </Button>
              <Button
                size="small"
                variant="contained"
                color="error"
                startIcon={<Stop />}
                onClick={handleZavrsiSmenu}
              >
                Završi
              </Button>
            </Stack>
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Smena počela: {new Date(smena.vreme_pocetka).toLocaleString('sr-RS')}
            {smena.tip_smene && (
              <> — <strong>{smena.tip_smene === 'dnevna' ? 'Dnevna' : 'Noćna'} smena</strong></>
            )}
          </Typography>

          {!mod && (
            <Box sx={{ mb: 2 }}>
              <Typography component="h3" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
                Izaberi šta radiš
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
                <Card variant="outlined" sx={{ flex: 1 }}>
                  <CardActionArea onClick={() => setMod('popis')} sx={{ p: 1 }}>
                    <CardContent>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Assignment color="primary" fontSize="large" />
                        <Box>
                            <Typography variant="h6" fontWeight={800}>Popis</Typography>
                            <Typography variant="body1" color="text.secondary">Zatečeno stanje</Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </CardActionArea>
                </Card>
                <Card variant="outlined" sx={{ flex: 1 }}>
                  <CardActionArea onClick={() => setMod('evidencija')} sx={{ p: 1 }}>
                    <CardContent>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <SwapHoriz color="success" fontSize="large" />
                        <Box>
                          <Typography variant="h6" fontWeight={800}>Evidencija</Typography>
                          <Typography variant="body1" color="text.secondary">Ulaz / izlaz</Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Stack>
              <Card
                variant="outlined"
                sx={{ bgcolor: 'success.lighter', borderColor: 'success.light' }}
              >
                <CardActionArea onClick={() => setPrikaziDnevnaVozila(true)} sx={{ p: 0.5 }}>
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <LocalShipping color="success" fontSize="large" />
                      <Box>
                        <Typography variant="h6" fontWeight={800}>Prisutna dnevna vozila</Typography>
                        <Typography variant="body1" fontWeight={700} color="success.dark">
                          {brojPrisutnihDnevnihVozila ?? 'Učitavam...'}
                        </Typography>
                      </Box>
                    </Stack>
                  </CardContent>
                </CardActionArea>
              </Card>
              <Card
                variant="outlined"
                sx={{ mt: 1.5, bgcolor: 'primary.lighter', borderColor: 'primary.light' }}
              >
                <CardActionArea onClick={() => setPrikaziEvidencijuNaplata(true)} sx={{ p: 0.5 }}>
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <ReceiptLong color="primary" fontSize="large" />
                      <Box>
                        <Typography variant="h6" fontWeight={800}>Evidencija naplate</Typography>
                        <Typography variant="body1" fontWeight={700} color="primary.dark">
                          {greskaPregledaNaplate
                            ? 'Pregled naplate nije dostupan'
                            : pregledNaplateDanas
                              ? `${pregledNaplateDanas.broj} naplaćenih vozila · ${formatDinara(pregledNaplateDanas.iznos)}`
                              : 'Učitavam današnji pregled...'}
                        </Typography>
                      </Box>
                    </Stack>
                  </CardContent>
                </CardActionArea>
              </Card>
              {greskaBrojaDnevnihVozila && (
                <Alert severity="error" sx={{ mt: 1 }}>{greskaBrojaDnevnihVozila}</Alert>
              )}
              {greskaPregledaNaplate && (
                <Alert severity="error" sx={{ mt: 1 }}>{greskaPregledaNaplate}</Alert>
              )}
            </Box>
          )}

          {izmenaUnosa && (
            <Dialog
              open
              fullWidth
              maxWidth="sm"
              onClose={(_, reason) => {
                if (reason === 'backdropClick') setIzmenaUnosa(null)
              }}
              disableEscapeKeyDown
            >
              <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                Izmena unosa: {izmenaUnosa.tablica}
                <IconButton
                  type="button"
                  aria-label="Zatvori"
                  onClick={() => setIzmenaUnosa(null)}
                  edge="end"
                >
                  <Close />
                </IconButton>
              </DialogTitle>
              <Box
                component="form"
                onSubmit={handleSacuvajIzmenu}
              >
                <DialogContent>
                  <Stack spacing={2}>
                    <TextField
                      fullWidth
                      required
                      label="Tablica"
                      value={formaIzmene.tablica}
                      onChange={(e) => setFormaIzmene({ ...formaIzmene, tablica: e.target.value })}
                      onBlur={() => setFormaIzmene({ ...formaIzmene, tablica: ocistiTablicu(formaIzmene.tablica) })}
                      slotProps={{ htmlInput: { style: { textTransform: 'uppercase' } } }}
                    />
                    <Box>
                      <Typography component="label" variant="body2" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
                        Firma
                      </Typography>
                    <PretragaFirmi
                      vrednost={formaIzmene.firma_id}
                      onPromena={(firmaId) => setFormaIzmene({ ...formaIzmene, firma_id: firmaId })}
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
                  <Button type="button" variant="outlined" color="inherit" onClick={() => setIzmenaUnosa(null)}>
                    Otkaži
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    color="success"
                    disabled={cuvamIzmenu}
                    startIcon={cuvamIzmenu ? <CircularProgress size={18} color="inherit" /> : undefined}
                  >
                      {cuvamIzmenu ? 'Čuvam...' : 'Sačuvaj izmenu'}
                  </Button>
                </DialogActions>
              </Box>
            </Dialog>
          )}

          {mod === 'popis' && (
            <Box sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography component="h3" variant="h5" fontWeight={800}>Popis vozila</Typography>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={() => { setMod(null); setPrikaziFormu(false) }}
                >
                  Nazad
                </Button>
              </Box>

              {!popisZavrsen && !prikaziFormu && (
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={<Add />}
                  onClick={() => setPrikaziFormu(true)}
                  sx={{ mb: 2, py: 1.5 }}
                >
                  Dodaj vozilo u popis
                </Button>
              )}

              {prikaziFormu && !popisZavrsen && (
                <FormaVozila smenaId={smena.id} portirId={korisnik?.id} onSacuvano={handleSacuvano} onOtkazi={() => setPrikaziFormu(false)} />
              )}

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
                {!popisZavrsen ? (
                  <Button
                    variant="contained"
                    color="success"
                    onClick={handleZavrsiPopis}
                    disabled={popis.length === 0}
                  >
                    Završi popis
                  </Button>
                ) : (
                  <>
                    <Button disabled variant="outlined" color="success">
                      Popis završen
                    </Button>
                    <Button variant="contained" onClick={handleNastaviPopis}>
                      Nastavi popis
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<Description />}
                      onClick={() => setPrikaziIzvestajSmena(true)}
                    >
                      Izveštaj popisa
                    </Button>
                  </>
                )}
              </Stack>

              <Typography component="h4" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
                Popisana vozila ({popis.length})
              </Typography>
              {popis.length === 0 ? (
                <Alert severity="info">Još nema popisanih vozila.</Alert>
              ) : (
                <Stack spacing={1}>
                  {popis.map((v) => (
                    <Card
                      key={v.id}
                      variant="outlined"
                      sx={{
                        borderLeft: v.kategorija === 'dnevni' ? 4 : undefined,
                        borderLeftColor: v.kategorija === 'dnevni' ? 'success.main' : undefined,
                        bgcolor: v.kategorija === 'dnevni' ? 'success.lighter' : 'background.paper',
                      }}
                    >
                      <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', '&:last-child': { pb: 2 } }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="h6" fontWeight={800}>
                            {v.tablica}
                            {v.kategorija === 'dnevni' && <Chip label="Dnevno" color="success" size="small" sx={{ ml: 1 }} />}
                          </Typography>
                          <Typography color="text.secondary">
                            {v.tip_vozila}{v.firme?.naziv ? ` · ${v.firme.naziv}` : ''}
                          </Typography>
                        </Box>
                        <Button
                          type="button"
                          size="small"
                          variant="outlined"
                          startIcon={<EditOutlined />}
                          onClick={() => handleIzmeniUnos(v)}
                        >
                          Izmeni
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </Box>
          )}

          {mod === 'evidencija' && (
            <Box sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography component="h3" variant="h5" fontWeight={800}>
                  Evidencija ulaza/izlaza
                </Typography>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={() => { setMod(null); setPodmod(null); setPrikaziFormu(false) }}
                >
                  Nazad
                </Button>
              </Box>

              {!podmod && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
                  <Button
                    fullWidth
                    size="large"
                    variant="contained"
                    color="success"
                    onClick={() => { setPodmod('ulaz'); setPrikaziFormu(true) }}
                  >
                    ULAZ
                  </Button>
                  <Button
                    fullWidth
                    size="large"
                    variant="contained"
                    color="error"
                    onClick={() => { setPodmod('izlaz'); setPrikaziFormu(true) }}
                  >
                    IZLAZ
                  </Button>
                </Stack>
              )}

              {podmod && prikaziFormu && (
                <FormaUlazIzlaz
                  smenaId={smena.id}
                  portirId={korisnik?.id}
                  tipUnosa={podmod}
                  onSacuvano={handleSacuvano}
                  onOtkazi={() => { setPodmod(null); setPrikaziFormu(false) }}
                />
              )}

              <Typography component="h4" variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
                Ulazi i izlazi ({ulaziIzlazi.length})
              </Typography>
              {ulaziIzlazi.length === 0 ? (
                <Alert severity="info">Još nema ulaza/izlaza.</Alert>
              ) : (
                <Stack spacing={1}>
                  {ulaziIzlazi.map((v) => (
                    <Card
                      key={v.id}
                      variant="outlined"
                      sx={{
                        borderLeft: v.kategorija === 'dnevni' ? 4 : undefined,
                        borderLeftColor: v.kategorija === 'dnevni' ? 'success.main' : undefined,
                        bgcolor: v.kategorija === 'dnevni' ? 'success.lighter' : 'background.paper',
                      }}
                    >
                      <CardContent sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', '&:last-child': { pb: 2 } }}>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                            <Chip
                              label={v.tip_unosa === 'ulaz' ? 'ULAZ' : 'IZLAZ'}
                              color={v.tip_unosa === 'ulaz' ? 'success' : 'error'}
                              size="small"
                            />
                            <Typography variant="h6" fontWeight={800}>{v.tablica}</Typography>
                            {v.kategorija === 'dnevni' && <Chip label="Dnevno" color="success" size="small" />}
                          </Stack>
                          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                            {v.tip_vozila}{v.firme?.naziv ? ` · ${v.firme.naziv}` : ''}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            {new Date(v.vreme).toLocaleString('sr-RS')}
                          </Typography>
                          {v.napomena && (
                            <Alert
                              severity={v.napomena.includes('PREKORAČENJE POTVRĐENO') ? 'warning' : 'info'}
                              sx={{ mt: 1 }}
                            >
                              {v.napomena}
                            </Alert>
                          )}
                        </Box>
                        <Button
                          type="button"
                          size="small"
                          variant="outlined"
                          startIcon={<EditOutlined />}
                          onClick={() => handleIzmeniUnos(v)}
                        >
                          Izmeni
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </Box>
          )}
        </Box>
      )}
    </Container>
  )
}