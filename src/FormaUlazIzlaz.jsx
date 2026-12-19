import { useCallback, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { useAutomatskoPopunjavanje } from './useAutomatskoPopunjavanje'
import SkenerTablice from './SkenerTablice'
import TablicaAutocomplete from './TablicaAutocomplete'

export default function FormaUlazIzlaz({ smenaId, portirId, tipUnosa, onSacuvano, onOtkazi, naknadniDnevniUlaz = false }) {
  const [tablica, setTablica] = useState('')
  const [firmaId, setFirmaId] = useState('')
  const [tipVozila, setTipVozila] = useState('')
  const [kategorija, setKategorija] = useState(naknadniDnevniUlaz ? 'dnevni' : 'mesecni')
  const [vremeUlaska, setVremeUlaska] = useState('')
  const [napomena, setNapomena] = useState('')
  const [greska, setGreska] = useState(null)
  const [obavestenje, setObavestenje] = useState(null)
  const [cuvam, setCuvam] = useState(false)
  const [potvrdaPrekoracenja, setPotvrdaPrekoracenja] = useState(null)

  const postaviAutomatskuKategoriju = useCallback((novaKategorija) => {
    if (!naknadniDnevniUlaz) setKategorija(novaKategorija)
  }, [naknadniDnevniUlaz])

  useAutomatskoPopunjavanje(tablica, setFirmaId, setTipVozila, postaviAutomatskuKategoriju)

  const sacuvajUnos = async (unos, prekoracenjePotvrdjeno = false) => {
    setCuvam(true)
    setGreska(null)
    setObavestenje(null)

    if (unos.tablica !== 'NEPOZNATO') {
      const { data: postojeceVozilo, error: greskaVozila } = await supabase
        .from('vozila')
        .select('id')
        .eq('tablica', unos.tablica)
        .maybeSingle()

      if (greskaVozila) {
        setCuvam(false)
        setGreska(`Greška pri proveri vozila: ${greskaVozila.message}`)
        return
      }

      if (!postojeceVozilo) {
        const { error: errVozilo } = await supabase.from('vozila').insert({
          tablica: unos.tablica,
          firma_id: unos.firmaId || null,
          tip_vozila: unos.tipVozila,
          kategorija: unos.kategorija,
        })
        if (errVozilo) {
          setCuvam(false)
          setGreska('Greška pri dodavanju vozila: ' + errVozilo.message)
          return
        }
      }
    }

    const napomene = [unos.napomena, prekoracenjePotvrdjeno ? 'PREKORAČENJE POTVRĐENO' : null]
      .filter(Boolean)
      .join(' — ')
    if (naknadniDnevniUlaz) {
      const { error } = await supabase.rpc('dodaj_naknadno_dnevno_vozilo', {
        p_smena_id: smenaId || null,
        p_tablica: unos.tablica,
        p_firma_id: unos.firmaId || null,
        p_tip_vozila: unos.tipVozila,
        p_vreme_ulaska: unos.vremeUlaska,
        p_napomena: napomene || null,
      })

      if (error) {
        setCuvam(false)
        setGreska(error.message)
        return
      }
    } else {
      const { error } = await supabase.from('evidencija').insert({
        smena_id: smenaId || null,
        portir_id: portirId || null,
        tablica: unos.tablica,
        firma_id: unos.firmaId || null,
        tip_vozila: unos.tipVozila,
        kategorija: unos.kategorija,
        tip_unosa: tipUnosa,
        prekoracenje_potvrdjeno: prekoracenjePotvrdjeno,
        napomena: napomene || null,
      })

      if (error) {
        setCuvam(false)
        setGreska(error.message)
        return
      }
    }

    setCuvam(false)

    setPotvrdaPrekoracenja(null)
    setTablica('')
    setFirmaId('')
    setTipVozila('')
    setKategorija(naknadniDnevniUlaz ? 'dnevni' : 'mesecni')
    setVremeUlaska('')
    setNapomena('')
    onSacuvano()
  }

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)
    setObavestenje(null)

    let vremeUlaskaISO = null
    if (naknadniDnevniUlaz) {
      const datumUlaska = new Date(vremeUlaska)
      if (!vremeUlaska || Number.isNaN(datumUlaska.getTime()) || datumUlaska.getTime() > Date.now()) {
        setGreska('Unesite ispravan datum i vreme ulaska koji nisu u budućnosti.')
        return
      }
      vremeUlaskaISO = datumUlaska.toISOString()
    }

    const unos = {
      tablica: ocistiTablicu(tablica),
      firmaId,
      tipVozila,
      kategorija,
      napomena: napomena.trim(),
      vremeUlaska: vremeUlaskaISO,
    }

    if (!unos.tablica) { setGreska('Tablica je obavezna.'); return }
    if (!unos.tipVozila) { setGreska('Tip vozila je obavezan.'); return }

    const jeMesecnoTeretno =
      tipUnosa === 'ulaz' &&
      unos.firmaId &&
      unos.kategorija === 'mesecni' &&
      ['kamion', 'kombi', 'autobus'].includes(unos.tipVozila)

    setCuvam(true)
    try {
      if (jeMesecnoTeretno) {
        const { data: firma, error: greskaFirme } = await supabase
          .from('firme')
          .select('broj_mesta, kategorija')
          .eq('id', unos.firmaId)
          .maybeSingle()

        if (greskaFirme) {
          setCuvam(false)
          setGreska(`Greška pri proveri limita firme: ${greskaFirme.message}`)
          return
        }

        if (firma?.kategorija === 'mesecni' && firma.broj_mesta !== null && firma.broj_mesta !== undefined) {
          if (!smenaId) {
            setCuvam(false)
            setGreska('Nije moguće proveriti zauzetost jer aktivna smena nije pronađena.')
            return
          }

          const { data: zapisi, error: greskaZapisa } = await supabase
            .from('evidencija')
            .select('tablica, tip_vozila, kategorija, tip_unosa')
            .eq('smena_id', smenaId)
            .eq('firma_id', unos.firmaId)
            .order('vreme', { ascending: true })

          if (greskaZapisa) {
            setCuvam(false)
            setGreska(`Greška pri proveri zauzetosti firme: ${greskaZapisa.message}`)
            return
          }

          const zauzetaMesta = new Set()
          for (const zapis of zapisi || []) {
            if (
              (zapis.tip_unosa === 'popis' || zapis.tip_unosa === 'ulaz') &&
              zapis.kategorija === 'mesecni' &&
              ['kamion', 'kombi', 'autobus'].includes(zapis.tip_vozila)
            ) {
              zauzetaMesta.add(zapis.tablica)
            } else if (zapis.tip_unosa === 'izlaz') {
              zauzetaMesta.delete(zapis.tablica)
            }
          }

          if (!zauzetaMesta.has(unos.tablica) && zauzetaMesta.size >= firma.broj_mesta) {
            setPotvrdaPrekoracenja({
              unos,
              zauzeto: zauzetaMesta.size,
              dozvoljeno: firma.broj_mesta,
            })
            setCuvam(false)
            return
          }
        }
      }

      await sacuvajUnos(unos)
    } catch (error) {
      setCuvam(false)
      setGreska(`Greška pri proveri ili čuvanju ulaza: ${error.message}`)
    }
  }

  const handleOdbijPrekoracenje = () => {
    setPotvrdaPrekoracenja(null)
    setObavestenje('Ulaz nije evidentiran. Proverite da li je neko vozilo firme izašlo bez unosa izlaza.')
  }

  const boja = tipUnosa === 'ulaz' ? 'success' : 'error'
  const naslov = naknadniDnevniUlaz
    ? 'Naknadni unos dnevnog vozila'
    : tipUnosa === 'ulaz' ? 'Ulaz vozila' : 'Izlaz vozila'

  return (
    <Paper
      component="form"
      onSubmit={handleSacuvaj}
      variant="outlined"
      sx={{
        mt: 2,
        p: { xs: 2, sm: 3 },
        borderWidth: 2,
        borderColor: `${boja}.main`,
      }}
    >
      <Typography component="h3" variant="h6" fontWeight={800} color={`${boja}.main`} sx={{ mb: 2 }}>
        {naslov}
      </Typography>
      {greska && <Alert severity="error" sx={{ mb: 2 }}>{greska}</Alert>}
      {obavestenje && <Alert severity="warning" sx={{ mb: 2 }}>{obavestenje}</Alert>}

      <Stack spacing={2}>
        <Box>
          <Typography component="label" variant="body2" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
            Tablica *
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
          <TablicaAutocomplete
            value={tablica}
            onChange={setTablica}
            placeholder="npr. BG123AB ili NEPOZNATO"
            required={true}
          />
          <SkenerTablice onSkenirano={(tablica) => setTablica(tablica)} />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Ako vozilo nema tablicu, ukucaj NEPOZNATO
          </Typography>
        </Box>

        <Box>
          <Typography component="label" variant="body2" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
            Firma
          </Typography>
          <PretragaFirmi vrednost={firmaId} onPromena={setFirmaId} />
        </Box>

        <TextField
          select
          fullWidth
          required
          label="Tip vozila"
          value={tipVozila}
          onChange={(e) => setTipVozila(e.target.value)}
        >
          <MenuItem value="">— izaberi tip —</MenuItem>
          <MenuItem value="kamion">Kamion</MenuItem>
          <MenuItem value="kombi">Kombi</MenuItem>
          <MenuItem value="putnicko">Putničko vozilo</MenuItem>
          <MenuItem value="autobus">Autobus</MenuItem>
        </TextField>

      {naknadniDnevniUlaz ? (
        <TextField
          fullWidth
          required
          type="datetime-local"
          label="Datum i vreme ulaska"
          value={vremeUlaska}
          onChange={(e) => setVremeUlaska(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          helperText="Obračun dnevne naplate počinje od ovog vremena."
        />
      ) : (
        <TextField
          select
          fullWidth
          label="Kategorija"
          value={kategorija}
          onChange={(e) => setKategorija(e.target.value)}
        >
          <MenuItem value="mesecni">Mesečni</MenuItem>
          <MenuItem value="dnevni">Dnevni</MenuItem>
          <MenuItem value="gost">Gost</MenuItem>
          <MenuItem value="utovar_istovar">Utovar/Istovar</MenuItem>
        </TextField>
      )}

        <TextField
          fullWidth
          label="Napomena"
          value={napomena}
          onChange={(e) => setNapomena(e.target.value)}
          placeholder="Opciono"
        />

        <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1} justifyContent="flex-end">
          <Button type="button" variant="outlined" color="inherit" onClick={onOtkazi}>
            Otkaži
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={boja}
            disabled={cuvam}
            startIcon={cuvam ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            {cuvam ? 'Čuvam...' : `Sačuvaj ${tipUnosa}`}
          </Button>
        </Stack>
      </Stack>

      {potvrdaPrekoracenja && (
        <Dialog
          open
          role="alertdialog"
          aria-labelledby="potvrda-prekoracenja-naslov"
          onClose={(_, reason) => {
            if (reason !== 'backdropClick') handleOdbijPrekoracenje()
          }}
          disableEscapeKeyDown
          fullWidth
          maxWidth="sm"
        >
          <DialogTitle id="potvrda-prekoracenja-naslov" color="warning.dark" fontWeight={800}>
              Upozorenje: prekoračenje broja mesta
          </DialogTitle>
          <DialogContent>
            <DialogContentText>
              Prema evidenciji, trenutno je zauzeto <strong>{potvrdaPrekoracenja.zauzeto}</strong> od{' '}
              <strong>{potvrdaPrekoracenja.dozvoljeno}</strong> mesta za firmu. Ovaj ulaz bi povećao broj na{' '}
              <strong>{potvrdaPrekoracenja.zauzeto + 1}</strong>.
            </DialogContentText>
            <DialogContentText sx={{ mt: 2 }}>
              Da li ipak evidentirati ulaz kao potvrđeno prekoračenje?
            </DialogContentText>
          </DialogContent>
          <DialogActions sx={{ flexWrap: 'wrap', p: 2 }}>
            <Button
              type="button"
              disabled={cuvam}
              onClick={handleOdbijPrekoracenje}
              color="inherit"
            >
              Ne evidentiraj ulaz
            </Button>
            <Button
              type="button"
              disabled={cuvam}
              onClick={() => sacuvajUnos(potvrdaPrekoracenja.unos, true)}
              variant="contained"
              color="warning"
              startIcon={cuvam ? <CircularProgress size={18} color="inherit" /> : undefined}
            >
              {cuvam ? 'Čuvam...' : 'Evidentiraj prekoračenje'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Paper>
  )
}