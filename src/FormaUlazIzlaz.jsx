import { useState } from 'react'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { useAutomatskoPopunjavanje } from './useAutomatskoPopunjavanje'
import SkenerTablice from './SkenerTablice'

export default function FormaUlazIzlaz({ smenaId, portirId, tipUnosa, onSacuvano, onOtkazi }) {
  const [tablica, setTablica] = useState('')
  const [firmaId, setFirmaId] = useState('')
  const [tipVozila, setTipVozila] = useState('')
  const [kategorija, setKategorija] = useState('mesecni')
  const [napomena, setNapomena] = useState('')
  const [greska, setGreska] = useState(null)
  const [cuvam, setCuvam] = useState(false)

  useAutomatskoPopunjavanje(tablica, setFirmaId, setTipVozila, setKategorija)

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const tablicaUpper = ocistiTablicu(tablica)
    const jeNepoznato = tablicaUpper === 'NEPOZNATO'

    if (!tablicaUpper) { setGreska('Tablica je obavezna.'); return }
    if (!tipVozila) { setGreska('Tip vozila je obavezan.'); return }

    setCuvam(true)

    if (!jeNepoznato) {
      const { data: postojeceVozilo } = await supabase
        .from('vozila')
        .select('id')
        .eq('tablica', tablicaUpper)
        .maybeSingle()

      if (!postojeceVozilo) {
        const { error: errVozilo } = await supabase.from('vozila').insert({
          tablica: tablicaUpper,
          firma_id: firmaId || null,
          tip_vozila: tipVozila,
          kategorija: kategorija,
        })
        if (errVozilo) {
          setCuvam(false)
          setGreska('Greška pri dodavanju vozila: ' + errVozilo.message)
          return
        }
      }
    }

    const { error } = await supabase.from('evidencija').insert({
      smena_id: smenaId || null,
      portir_id: portirId || null,
      tablica: tablicaUpper,
      firma_id: firmaId || null,
      tip_vozila: tipVozila,
      kategorija: kategorija,
      tip_unosa: tipUnosa,
      napomena: napomena.trim() || null,
    })

    setCuvam(false)

    if (error) {
      setGreska(error.message)
      return
    }

    setTablica('')
    setFirmaId('')
    setTipVozila('')
    setKategorija('mesecni')
    setNapomena('')
    onSacuvano()
  }

  const boja = tipUnosa === 'ulaz' ? '#16a34a' : '#dc2626'
  const naslov = tipUnosa === 'ulaz' ? 'Ulaz vozila' : 'Izlaz vozila'

  return (
    <form onSubmit={handleSacuvaj} style={{ marginTop: 20, padding: 20, border: `2px solid ${boja}`, borderRadius: 8 }}>
      <h3 style={{ color: boja }}>{naslov}</h3>
      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      <div style={{ marginBottom: 10 }}>
        <label>Tablica *</label>
        <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
          <input
            type="text"
            value={tablica}
            onChange={(e) => setTablica(e.target.value)}
            onBlur={() => setTablica(ocistiTablicu(tablica))}
            placeholder="npr. BG123AB ili NEPOZNATO"
            style={{ flex: 1, padding: 8, textTransform: 'uppercase' }}
            required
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

      <div style={{ marginBottom: 10 }}>
        <label>Kategorija</label>
        <select value={kategorija} onChange={(e) => setKategorija(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }}>
          <option value="mesecni">Mesečni</option>
          <option value="dnevni">Dnevni</option>
          <option value="gost">Gost</option>
          <option value="utovar_istovar">Utovar/Istovar</option>
        </select>
      </div>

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
    </form>
  )
}