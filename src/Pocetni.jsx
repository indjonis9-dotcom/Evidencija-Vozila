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
  Divider,
  Stack,
  Typography,
} from '@mui/material'
import {
  Add,
  Assessment,
  Assignment,
  Description,
  EditOutlined,
  Home,
  LocalShipping,
  Logout,
  PlayArrow,
  Settings,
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
import Prekoracenja from './Prekoracenja'
import AdminPanel from './AdminPanel'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { nadjiAktivnuSmenu, nadjiKorisnika, nadjiIliKreirajSmenu, zavrsiSmenu } from './smenaHelper'

export default function Pocetni({ session, onOdjava }) {
  const [mod, setMod] = useState(null)
  const [podmod, setPodmod] = useState(null)
  const [prikaziFormu, setPrikaziFormu] = useState(false)
  const [prikaziFormuFirme, setPrikaziFormuFirme] = useState(false)
  const [prikaziFormuVozila, setPrikaziFormuVozila] = useState(false)
  const [prikaziPrekoracenja, setPrikaziPrekoracenja] = useState(false)
  const [prikaziAdmin, setPrikaziAdmin] = useState(false)
  const [prikaziDnevnaVozila, setPrikaziDnevnaVozila] = useState(false)
  const [brojPrisutnihDnevnihVozila, setBrojPrisutnihDnevnihVozila] = useState(null)
  const [greskaBrojaDnevnihVozila, setGreskaBrojaDnevnihVozila] = useState(null)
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

    if (!smena || mod || prikaziDnevnaVozila) {
      return () => {
        aktivan = false
      }
    }

    async function ucitajBrojPrisutnihDnevnihVozila() {
      const { count, error } = await supabase
        .from('dnevna_vozila_status')
        .select('id', { count: 'exact', head: true })
        .eq('prisutan', true)

      if (!aktivan) return
      if (error) {
        setGreskaBrojaDnevnihVozila(`Greška pri učitavanju broja dnevnih vozila: ${error.message}`)
        return
      }

      setBrojPrisutnihDnevnihVozila(count ?? 0)
      setGreskaBrojaDnevnihVozila(null)
    }

    ucitajBrojPrisutnihDnevnihVozila()
    return () => {
      aktivan = false
    }
  }, [smena, mod, prikaziDnevnaVozila])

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
      .select('*, firme(naziv, broj_mesta)')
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

  if (prikaziPrekoracenja) {
    if (!jeAdmin) {
      return (
        <div style={{ padding: 20 }}>
          <p style={{ color: 'red' }}>⛔ Nemate pristup ovoj stranici.</p>
          <button onClick={() => setPrikaziPrekoracenja(false)}>Nazad</button>
        </div>
      )
    }
    return <Prekoracenja onZatvori={() => setPrikaziPrekoracenja(false)} />
  }

  if (prikaziAdmin) {
    if (!jeAdmin) {
      return (
        <div style={{ padding: 20 }}>
          <p style={{ color: 'red' }}>⛔ Nemate pristup ovoj stranici.</p>
          <button onClick={() => setPrikaziAdmin(false)}>Nazad</button>
        </div>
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
            <FormaFirma onSacuvano={() => setPrikaziFormuFirme(false)} onOtkazi={() => setPrikaziFormuFirme(false)} />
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
              {greskaBrojaDnevnihVozila && (
                <Alert severity="error" sx={{ mt: 1 }}>{greskaBrojaDnevnihVozila}</Alert>
              )}
            </Box>
          )}

          {izmenaUnosa && (
            <div
              role="dialog"
              aria-modal="true"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setIzmenaUnosa(null)
              }}
              style={{ position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
            >
              <form
                onSubmit={handleSacuvajIzmenu}
                style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', backgroundColor: 'white', padding: 20, borderRadius: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                  <h4 style={{ margin: 0 }}>Izmena unosa: {izmenaUnosa.tablica}</h4>
                  <button type="button" onClick={() => setIzmenaUnosa(null)} style={{ border: 'none', background: 'transparent', fontSize: 22, cursor: 'pointer' }}>×</button>
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Tablica *</label>
                    <input
                      value={formaIzmene.tablica}
                      onChange={(e) => setFormaIzmene({ ...formaIzmene, tablica: e.target.value })}
                      onBlur={() => setFormaIzmene({ ...formaIzmene, tablica: ocistiTablicu(formaIzmene.tablica) })}
                      required
                      style={{ width: '100%', boxSizing: 'border-box', padding: 10, textTransform: 'uppercase' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Firma</label>
                    <PretragaFirmi
                      vrednost={formaIzmene.firma_id}
                      onPromena={(firmaId) => setFormaIzmene({ ...formaIzmene, firma_id: firmaId })}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Tip vozila *</label>
                    <select
                      value={formaIzmene.tip_vozila}
                      onChange={(e) => setFormaIzmene({ ...formaIzmene, tip_vozila: e.target.value })}
                      required
                      style={{ width: '100%', padding: 10 }}
                    >
                      <option value="">— izaberi tip —</option>
                      <option value="kamion">Kamion</option>
                      <option value="kombi">Kombi</option>
                      <option value="putnicko">Putničko vozilo</option>
                      <option value="autobus">Autobus</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Kategorija</label>
                    <select
                      value={formaIzmene.kategorija}
                      onChange={(e) => setFormaIzmene({ ...formaIzmene, kategorija: e.target.value })}
                      style={{ width: '100%', padding: 10 }}
                    >
                      <option value="mesecni">Mesečni</option>
                      <option value="dnevni">Dnevni</option>
                      <option value="gost">Gost</option>
                      <option value="utovar_istovar">Utovar/Istovar</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Napomena</label>
                    <input
                      value={formaIzmene.napomena}
                      onChange={(e) => setFormaIzmene({ ...formaIzmene, napomena: e.target.value })}
                      style={{ width: '100%', boxSizing: 'border-box', padding: 10 }}
                    />
                  </div>
                  {greska && <p style={{ color: 'red', margin: 0 }}>{greska}</p>}
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 5 }}>
                    <button type="button" onClick={() => setIzmenaUnosa(null)} style={{ padding: '10px 16px' }}>Otkaži</button>
                    <button type="submit" disabled={cuvamIzmenu} style={{ padding: '10px 16px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6 }}>
                      {cuvamIzmenu ? 'Čuvam...' : 'Sačuvaj izmenu'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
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