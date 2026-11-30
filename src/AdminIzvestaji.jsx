import { useState } from 'react'
import { supabase } from './supabaseClient'

export default function AdminIzvestaji() {
  const [datum, setDatum] = useState(() => {
    const d = new Date()
    return d.toISOString().slice(0, 10)
  })
  const [unosi, setUnosi] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [filterTip, setFilterTip] = useState('svi') // svi, popis, ulaz, izlaz

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setUnosi([])

    try {
      const pocetak = `${datum}T00:00:00`
      const kraj = new Date(new Date(datum).getTime() + 24 * 60 * 60 * 1000).toISOString()

      let query = supabase
        .from('evidencija')
        .select('*, firme(naziv), korisnici(ime)')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
        .order('vreme', { ascending: true })

      if (filterTip !== 'svi') {
        query = query.eq('tip_unosa', filterTip)
      }

      const { data, error } = await query

      if (error) throw error
      setUnosi(data || [])
    } catch (e) {
      setGreska(e.message)
    }

    setUcitavam(false)
  }

  return (
    <div>
      <h3>📊 Izveštaji</h3>

      <div style={{ marginBottom: 20, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <label><strong>Datum:</strong></label>
        <input
          type="date"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          style={{ padding: 8 }}
        />

        <label><strong>Tip unosa:</strong></label>
        <select value={filterTip} onChange={(e) => setFilterTip(e.target.value)} style={{ padding: 8 }}>
          <option value="svi">Svi</option>
          <option value="popis">Popis</option>
          <option value="ulaz">Ulaz</option>
          <option value="izlaz">Izlaz</option>
        </select>

        <button
          onClick={handleUcitaj}
          disabled={ucitavam}
          style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}
        >
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </button>
      </div>

      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      {unosi.length > 0 && (
        <>
          <p><strong>Ukupno unosa:</strong> {unosi.length}</p>

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#eee' }}>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Vreme</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tip</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tablica</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tip vozila</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Firma</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Portir</th>
              </tr>
            </thead>
            <tbody>
              {unosi.map((u) => (
                <tr key={u.id}>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{new Date(u.vreme).toLocaleTimeString('sr-RS')}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>
                    <span style={{
                      color: u.tip_unosa === 'popis' ? '#2563eb' : u.tip_unosa === 'ulaz' ? '#16a34a' : '#dc2626',
                      fontWeight: 'bold'
                    }}>
                      {u.tip_unosa}
                    </span>
                  </td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}><strong>{u.tablica}</strong></td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{u.tip_vozila}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{u.firme?.naziv || '-'}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{u.korisnici?.ime || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {!ucitavam && unosi.length === 0 && !greska && (
        <p style={{ color: '#666' }}>Klikni „Prikaži" da učitaš unose za izabrani datum.</p>
      )}
    </div>
  )
}