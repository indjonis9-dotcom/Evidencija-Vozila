import { useCallback, useState } from 'react'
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

  const boja = tipUnosa === 'ulaz' ? '#16a34a' : '#dc2626'
  const naslov = naknadniDnevniUlaz
    ? 'Naknadni unos dnevnog vozila'
    : tipUnosa === 'ulaz' ? 'Ulaz vozila' : 'Izlaz vozila'

  return (
    <form onSubmit={handleSacuvaj} style={{ marginTop: 20, padding: 20, border: `2px solid ${boja}`, borderRadius: 8 }}>
      <h3 style={{ color: boja }}>{naslov}</h3>
      {greska && <p style={{ color: 'red' }}>{greska}</p>}
      {obavestenje && <p style={{ color: '#92400e' }}>{obavestenje}</p>}

      <div style={{ marginBottom: 10 }}>
        <label>Tablica *</label>
        <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
          <TablicaAutocomplete
            value={tablica}
            onChange={setTablica}
            placeholder="npr. BG123AB ili NEPOZNATO"
            required={true}
          />
          <SkenerTablice onSkenirano={(tablica) => setTablica(tablica)} />
        </div>
        <p style={{ fontSize: 11, color: '#666', margin: '4px 0 0 0' }}>
          Ako vozilo nema tablicu, ukucaj NEPOZNATO
        </p>
      </div>

      <div style={{ marginBottom: 10 }}>
        <label>Firma</label>
        <PretragaFirmi vrednost={firmaId} onPromena={setFirmaId} />
      </div>

      <div style={{ marginBottom: 10 }}>
        <label>Tip vozila *</label>
        <select value={tipVozila} onChange={(e) => setTipVozila(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }} required>
          <option value="">— izaberi tip —</option>
          <option value="kamion">Kamion</option>
          <option value="kombi">Kombi</option>
          <option value="putnicko">Putničko vozilo</option>
          <option value="autobus">Autobus</option>
        </select>
      </div>

      {naknadniDnevniUlaz ? (
        <div style={{ marginBottom: 10 }}>
          <label htmlFor="vreme-ulaska-dnevno">Datum i vreme ulaska *</label>
          <input
            id="vreme-ulaska-dnevno"
            type="datetime-local"
            value={vremeUlaska}
            onChange={(e) => setVremeUlaska(e.target.value)}
            required
            style={{ display: 'block', width: '100%', boxSizing: 'border-box', padding: 8, marginTop: 4 }}
          />
          <p style={{ fontSize: 12, color: '#666', margin: '4px 0 0' }}>
            Obračun dnevne naplate počinje od ovog vremena.
          </p>
        </div>
      ) : (
        <div style={{ marginBottom: 10 }}>
          <label>Kategorija</label>
          <select value={kategorija} onChange={(e) => setKategorija(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }}>
            <option value="mesecni">Mesečni</option>
            <option value="dnevni">Dnevni</option>
            <option value="gost">Gost</option>
            <option value="utovar_istovar">Utovar/Istovar</option>
          </select>
        </div>
      )}

      <div style={{ marginBottom: 15 }}>
        <label>Napomena</label>
        <input type="text" value={napomena} onChange={(e) => setNapomena(e.target.value)} placeholder="opciono" style={{ width: '100%', padding: 8, marginTop: 4 }} />
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button type="submit" disabled={cuvam} style={{ padding: '10px 20px', backgroundColor: boja, color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          {cuvam ? 'Čuvam...' : `Sačuvaj ${tipUnosa}`}
        </button>
        <button type="button" onClick={onOtkazi} style={{ padding: '10px 20px' }}>Otkaži</button>
      </div>

      {potvrdaPrekoracenja && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="potvrda-prekoracenja-naslov"
          style={{ position: 'fixed', inset: 0, zIndex: 2100, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        >
          <div style={{ width: 'min(480px, 100%)', backgroundColor: 'white', padding: 22, borderRadius: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}>
            <h3 id="potvrda-prekoracenja-naslov" style={{ marginTop: 0, color: '#b45309' }}>
              Upozorenje: prekoračenje broja mesta
            </h3>
            <p>
              Prema evidenciji, trenutno je zauzeto <strong>{potvrdaPrekoracenja.zauzeto}</strong> od{' '}
              <strong>{potvrdaPrekoracenja.dozvoljeno}</strong> mesta za firmu. Ovaj ulaz bi povećao broj na{' '}
              <strong>{potvrdaPrekoracenja.zauzeto + 1}</strong>.
            </p>
            <p>Da li ipak evidentirati ulaz kao potvrđeno prekoračenje?</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" disabled={cuvam} onClick={handleOdbijPrekoracenje} style={{ padding: '10px 14px' }}>
                Ne evidentiraj ulaz
              </button>
              <button
                type="button"
                disabled={cuvam}
                onClick={() => sacuvajUnos(potvrdaPrekoracenja.unos, true)}
                style={{ padding: '10px 14px', backgroundColor: '#b45309', color: 'white', border: 'none', borderRadius: 6 }}
              >
                {cuvam ? 'Čuvam...' : 'Evidentiraj prekoračenje'}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  )
}