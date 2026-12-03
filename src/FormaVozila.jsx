import { useState } from 'react'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { useAutomatskoPopunjavanje } from './useAutomatskoPopunjavanje'
import SkenerTablice from './SkenerTablice'

export default function FormaVozila({ smenaId, portirId, onSacuvano, onOtkazi }) {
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

    // Ako nije NEPOZNATO — proveri i dodaj u bazu vozila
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

    // Upiši u evidenciju
    const { error } = await supabase.from('evidencija').insert({
      smena_id: smenaId || null,
      portir_id: portirId || null,
      tablica: tablicaUpper,
      firma_id: firmaId || null,
      tip_vozila: tipVozila,
      kategorija: kategorija,
      tip_unosa: 'popis',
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

  return (
    <form onSubmit={handleSacuvaj} style={{ marginTop: 20, padding: 20, border: '1px solid #ddd', borderRadius: 8 }}>
      <h3>Novo vozilo (popis)</h3>
      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      <div style={{ marginBottom: 10 }}>
        <label>Tablica *</label>
        <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
          <input
            type="text"
            value={tablica}
            onChange={(e) => setTablica(ocistiTablicu(e.target.value))}
            placeholder="npr. BG123AB ili NEPOZNATO"
            style={{ flex: 1, padding: 8 }}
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
        <button type="submit" disabled={cuvam} style={{ padding: '10px 20px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          {cuvam ? 'Čuvam...' : 'Sačuvaj'}
        </button>
        <button type="button" onClick={onOtkazi} style={{ padding: '10px 20px' }}>Otkaži</button>
      </div>
    </form>
  )
}