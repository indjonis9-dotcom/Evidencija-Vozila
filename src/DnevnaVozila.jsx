import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { supabase } from './supabaseClient'
import { izracunajCenu } from './dnevnaVozilaHelper'
import FormaUlazIzlaz from './FormaUlazIzlaz'

const formatDinara = (iznos) => `${new Intl.NumberFormat('sr-RS').format(iznos)} din`

function uLokalniDatumVreme(vrednost) {
  const datum = vrednost ? new Date(vrednost) : new Date()
  return new Date(datum.getTime() - datum.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function prikaziDatumVreme(vrednost) {
  return vrednost ? new Date(vrednost).toLocaleString('sr-RS') : 'Nije uneto'
}

export default function DnevnaVozila({ smenaId, portirId, uloga, jeAdmin, onZatvori }) {
  const [vozila, setVozila] = useState([])
  const [ucitavam, setUcitavam] = useState(true)
  const [greska, setGreska] = useState(null)
  const [poruka, setPoruka] = useState('')
  const [trenutnoVreme, setTrenutnoVreme] = useState(0)
  const [cuvamId, setCuvamId] = useState(null)
  const [vremeIzmene, setVremeIzmene] = useState(null)
  const [prikaziDodavanje, setPrikaziDodavanje] = useState(false)
  const mozeDodatiDnevno = ['admin', 'portir'].includes(uloga)

  const preuzmiVozila = useCallback(async () => {
    const { data, error } = await supabase
      .from('dnevna_vozila_status')
      .select('*, firme(naziv)')
      .eq('prisutan', true)
      .order('vreme_poslednjeg_unosa', { ascending: true })

    if (error) throw error
    return data || []
  }, [])

  const osveziVozila = useCallback(async () => {
    setUcitavam(true)
    setGreska(null)
    try {
      setVozila(await preuzmiVozila())
      setTrenutnoVreme(Date.now())
    } catch (error) {
      setGreska(`Greška pri učitavanju dnevnih vozila: ${error.message}`)
    } finally {
      setUcitavam(false)
    }
  }, [preuzmiVozila])

  useEffect(() => {
    let aktivan = true
    const ucitaj = () => {
      preuzmiVozila()
        .then((data) => {
          if (!aktivan) return
          setVozila(data)
          setTrenutnoVreme(Date.now())
          setGreska(null)
        })
        .catch((error) => {
          if (aktivan) setGreska(`Greška pri učitavanju dnevnih vozila: ${error.message}`)
        })
        .finally(() => {
          if (aktivan) setUcitavam(false)
        })
    }

    ucitaj()
    const timer = setInterval(() => {
      setTrenutnoVreme(Date.now())
      ucitaj()
    }, 60_000)
    return () => {
      aktivan = false
      clearInterval(timer)
    }
  }, [preuzmiVozila])

  const sacuvajVremeUlaska = async (e, vozilo) => {
    e.preventDefault()
    if (!vremeIzmene?.vrednost) {
      setGreska('Unesite vreme ulaska.')
      return
    }

    const datum = new Date(vremeIzmene.vrednost)
    if (Number.isNaN(datum.getTime()) || datum.getTime() > Date.now()) {
      setGreska('Vreme ulaska nije ispravno ili je u budućnosti.')
      return
    }

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase
        .from('dnevna_vozila_status')
        .update({ vreme_ulaska: datum.toISOString() })
        .eq('id', vozilo.id)

      if (error) throw error
      setVremeIzmene(null)
      setPoruka(`Vreme ulaska za ${vozilo.tablica} je sačuvano.`)
      setTrenutnoVreme(Date.now())
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri čuvanju vremena ulaska: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  const evidentirajUplatu = async (vozilo) => {
    const iznosZaNaplatu = Math.max(
      0,
      izracunajCenu(vozilo.vreme_ulaska, Date.now()) - (vozilo.iznos_placen || 0),
    )
    if (iznosZaNaplatu === 0) {
      await osveziVozila()
      return
    }

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase
        .from('dnevna_vozila_status')
        .update({
          iznos_placen: vozilo.iznos_placen + iznosZaNaplatu,
          vreme_placanja: new Date().toISOString(),
        })
        .eq('id', vozilo.id)

      if (error) throw error
      setPoruka(`Uplata za ${vozilo.tablica} je sačuvana.`)
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri evidentiranju uplate: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  const evidentirajIzlaz = async (vozilo) => {
    const iznosZaNaplatu = vozilo.vreme_ulaska
      ? Math.max(0, izracunajCenu(vozilo.vreme_ulaska, Date.now()) - (vozilo.iznos_placen || 0))
      : 0
    const napomenaZaPotvrdu = iznosZaNaplatu > 0
      ? ` Ostaje za naplatu ${formatDinara(iznosZaNaplatu)}.`
      : ''
    if (!confirm(`Evidentirati izlaz vozila ${vozilo.tablica}?${napomenaZaPotvrdu}`)) return

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase.from('evidencija').insert({
        smena_id: smenaId || null,
        portir_id: portirId || null,
        tablica: vozilo.tablica,
        firma_id: vozilo.firma_id || null,
        tip_vozila: vozilo.tip_vozila,
        kategorija: 'dnevni',
        tip_unosa: 'izlaz',
        napomena: 'Izlaz evidentiran iz dnevnih vozila',
      })

      if (error) throw error
      setPoruka(`Izlaz za ${vozilo.tablica} je evidentiran.`)
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri evidentiranju izlaza: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  const ukloniKaoGresku = async (vozilo) => {
    if (!jeAdmin) return
    if (!confirm(`Ukloniti ${vozilo.tablica} sa aktivne liste kao grešku? Istorijski unos ostaje sačuvan.`)) return

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase.rpc('oznaci_dnevno_vozilo_greskom', {
        p_status_id: vozilo.id,
      })

      if (error) throw error
      setPoruka(`${vozilo.tablica} je uklonjeno sa aktivne liste kao greška. Istorija je sačuvana.`)
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri uklanjanju vozila: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  return (
    <Container component="main" maxWidth="md" sx={{ py: { xs: 2, sm: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 2 }}>
        <Box>
          <Typography component="h1" variant="h5" fontWeight={800}>Dnevna vozila</Typography>
          <Typography color="text.secondary">Trenutno prisutna vozila dnevnog plaćanja</Typography>
        </Box>
        <Button type="button" variant="outlined" color="inherit" onClick={onZatvori}>
          Nazad
        </Button>
      </Stack>

      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {poruka && <Alert severity="success" sx={{ mb: 2 }}>{poruka}</Alert>}

      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
        <Typography component="h2" variant="h6" fontWeight={800}>
          Prisutna vozila ({vozila.length})
        </Typography>
        <Button type="button" variant="outlined" onClick={osveziVozila} disabled={ucitavam}>
          {ucitavam ? <CircularProgress size={18} sx={{ mr: 1 }} /> : null}
          {ucitavam ? 'Osvežavam...' : 'Osveži'}
        </Button>
      </Stack>

      {mozeDodatiDnevno && (
        <Button
          type="button"
          fullWidth
          variant="outlined"
          color="success"
          onClick={() => setPrikaziDodavanje(!prikaziDodavanje)}
          sx={{ mb: 1.5, py: 1.25, fontWeight: 700 }}
        >
          {prikaziDodavanje ? 'Otkaži naknadni unos' : 'Dodaj propušteno dnevno vozilo'}
        </Button>
      )}

      {mozeDodatiDnevno && prikaziDodavanje && (
        <FormaUlazIzlaz
          smenaId={smenaId}
          portirId={portirId}
          tipUnosa="ulaz"
          naknadniDnevniUlaz
          onSacuvano={() => {
            setPrikaziDodavanje(false)
            setPoruka('Naknadni ulaz dnevnog vozila je evidentiran.')
            setTrenutnoVreme(Date.now())
            osveziVozila()
          }}
          onOtkazi={() => setPrikaziDodavanje(false)}
        />
      )}

      {ucitavam && vozila.length === 0 && (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 3, justifyContent: 'center' }}>
          <CircularProgress size={22} />
          <Typography color="text.secondary">Učitavam vozila...</Typography>
        </Stack>
      )}
      {!ucitavam && !greska && vozila.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Nema prisutnih vozila dnevnog plaćanja.
        </Alert>
      )}

      <Stack spacing={1.5}>
        {vozila.map((vozilo) => {
          const iznosZaNaplatu = vozilo.vreme_ulaska
            ? Math.max(0, izracunajCenu(vozilo.vreme_ulaska, trenutnoVreme) - (vozilo.iznos_placen || 0))
            : null
          const status = iznosZaNaplatu === null ? 'vreme-nedostaje' : iznosZaNaplatu > 0 ? 'neplaceno' : 'placeno'
          const bojaStatusa = status === 'placeno' ? 'success' : status === 'neplaceno' ? 'error' : 'warning'
          const tekstStatusa = status === 'placeno'
            ? 'PLAĆENO'
            : status === 'neplaceno'
              ? `ZA NAPLATU: ${formatDinara(iznosZaNaplatu)}`
              : 'UNESITE VREME ULAZA'

          return (
            <Card
              key={vozilo.id}
              variant="outlined"
              sx={{
                borderColor: `${bojaStatusa}.main`,
                borderLeft: 6,
                bgcolor: `${bojaStatusa}.lighter`,
              }}
            >
              <CardContent>
                <Stack direction="row" justifyContent="space-between" spacing={1.5} useFlexGap flexWrap="wrap">
                  <Box>
                    <Typography variant="h6" fontWeight={800}>{vozilo.tablica}</Typography>
                    <Typography color="text.secondary">
                      {vozilo.firme?.naziv || 'Firma nije navedena'} · {vozilo.tip_vozila}
                    </Typography>
                  </Box>
                  <Chip label={tekstStatusa} color={bojaStatusa} sx={{ fontWeight: 800, alignSelf: 'center' }} />
                </Stack>

                <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                  <Typography variant="body2">
                    Vreme ulaska: <strong>{prikaziDatumVreme(vozilo.vreme_ulaska)}</strong>
                  </Typography>
                  <Typography variant="body2">
                    Poslednji unos: {prikaziDatumVreme(vozilo.vreme_poslednjeg_unosa)} ({vozilo.tip_unosa})
                  </Typography>
                  {vozilo.vreme_ulaska && (
                    <Typography variant="body2">
                      Ukupno po obračunu: {formatDinara(izracunajCenu(vozilo.vreme_ulaska, trenutnoVreme))}
                    </Typography>
                  )}
                  <Typography variant="body2">Do sada plaćeno: {formatDinara(vozilo.iznos_placen || 0)}</Typography>
                  {vozilo.vreme_placanja && (
                    <Typography variant="body2">Poslednja uplata: {prikaziDatumVreme(vozilo.vreme_placanja)}</Typography>
                  )}
                </Stack>

              {status === 'placeno' && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  Vozilo je plaćeno, ali je i dalje evidentirano kao prisutno — proverite da li je izašlo.
                </Alert>
              )}
              {status === 'neplaceno' && vozilo.iznos_placen > 0 && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  Potrebna je doplata od {formatDinara(iznosZaNaplatu)}.
                </Alert>
              )}

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 2 }}>
                {!vozilo.vreme_ulaska && vremeIzmene?.id !== vozilo.id && (
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={() => setVremeIzmene({ id: vozilo.id, vrednost: '' })}
                  >
                    Unesi vreme ulaza
                  </Button>
                )}
                {vremeIzmene?.id === vozilo.id && (
                  <Stack
                    component="form"
                    onSubmit={(e) => sacuvajVremeUlaska(e, vozilo)}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    sx={{ width: '100%' }}
                  >
                    <TextField
                      type="datetime-local"
                      size="small"
                      label="Vreme ulaska"
                      value={vremeIzmene.vrednost}
                      onChange={(e) => setVremeIzmene({ ...vremeIzmene, vrednost: e.target.value })}
                      required
                      slotProps={{
                        inputLabel: { shrink: true },
                        htmlInput: {
                          max: trenutnoVreme ? uLokalniDatumVreme(new Date(trenutnoVreme)) : undefined,
                        },
                      }}
                    />
                    <Button type="submit" variant="contained" disabled={cuvamId === vozilo.id}>
                      Sačuvaj vreme
                    </Button>
                    <Button type="button" variant="outlined" color="inherit" onClick={() => setVremeIzmene(null)}>
                      Otkaži
                    </Button>
                  </Stack>
                )}
                {iznosZaNaplatu > 0 && (
                  <Button
                    type="button"
                    variant="contained"
                    color="success"
                    onClick={() => evidentirajUplatu(vozilo)}
                    disabled={cuvamId === vozilo.id}
                  >
                    {cuvamId === vozilo.id ? 'Čuvam...' : `Evidentiraj uplatu · ${formatDinara(iznosZaNaplatu)}`}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="contained"
                  color="error"
                  onClick={() => evidentirajIzlaz(vozilo)}
                  disabled={cuvamId === vozilo.id}
                >
                  {cuvamId === vozilo.id ? 'Čuvam...' : 'Evidentiraj izlaz'}
                </Button>
                {jeAdmin && (
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={() => ukloniKaoGresku(vozilo)}
                    disabled={cuvamId === vozilo.id}
                    color="error"
                  >
                    Ukloni kao grešku
                  </Button>
                )}
              </Stack>
              </CardContent>
            </Card>
          )
        })}
      </Stack>
    </Container>
  )
}
