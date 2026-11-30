import { useState } from 'react'
import { supabase } from './supabaseClient'

export default function FormaFirma({ onSacuvano, onOtkazi }) {
  const [naziv, setNaziv] = useState('')
  const [greska, setGreska] = useState(null)
  const [cuvam, setCuvam] = useState(false)

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const cistNaziv = naziv.trim()
    if (!cistNaziv) {
      setGreska('Naziv firme je obavezan.')
      return
    }

    setCuvam(true)

    // Provera da li firma sa tim nazivom već postoji
    const { data: postojeca } = await supabase
      .from('firme')
      .select('id')
      .ilike('naziv', cistNaziv)
      .maybeSingle()

    if (postojeca) {
      setCuvam(false)
      setGreska('Firma sa ovim nazivom već postoji u bazi.')
      return
    }

    const { error } = await supabase.from('firme').insert({
      naziv: cistNaziv,
      aktivan: true,
    })

    setCuvam(false)

    if (error) {
      setGreska('Greška pri dodavanju firme: ' + error.message)
      return
    }

    setNaziv('')
    onSacuvano()
  }

  return (
    <form onSubmit={handleSacuvaj} style={{ marginTop: 20, padding: 20, border: '1px solid #ddd', borderRadius: 8 }}>
      <h3>Nova firma</h3>
      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      <div style={{ marginBottom: 15 }}>
        <label>Naziv firme *</label>
        <input
          type="text"
          value={naziv}
          onChange={(e) => setNaziv(e.target.value)}
          placeholder="npr. Transport DOO"
          style={{ width: '100%', padding: 8, marginTop: 4 }}
          required
        />
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="submit"
          disabled={cuvam}
          style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}
        >
          {cuvam ? 'Čuvam...' : 'Sačuvaj firmu'}
        </button>
        <button type="button" onClick={onOtkazi} style={{ padding: '10px 20px' }}>
          Otkaži
        </button>
      </div>
    </form>
  )
}
