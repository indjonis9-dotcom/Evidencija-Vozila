import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const praznaForma = { naziv: '', email: '', aktivan: true }

export default function AdminPrimaoci() {
  const [primaoci, setPrimaoci] = useState([])
  const [forma, setForma] = useState(praznaForma)
  const [poruka, setPoruka] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)

  const ucitaj = async () => {
    setUcitavam(true)
    const { data, error } = await supabase
      .from('email_primaoci')
      .select('*')
      .order('naziv')
    setPrimaoci(error ? [] : (data || []))
    setPoruka(error ? '❌ ' + error.message : null)
    setUcitavam(false)
  }

  useEffect(() => {
    ucitaj()
  }, [])

  const dodaj = async (e) => {
    e.preventDefault()
    setPoruka(null)
    const { error } = await supabase.from('email_primaoci').insert({
      naziv: forma.naziv.trim(),
      email: forma.email.trim(),
      aktivan: forma.aktivan,
    })
    if (error) {
      setPoruka('❌ ' + error.message)
      return
    }
    setForma(praznaForma)
    setPoruka('✅ Primaoc je dodat.')
    await ucitaj()
  }

  const izmeniStatus = async (primaoc) => {
    const { error } = await supabase
      .from('email_primaoci')
      .update({ aktivan: !primaoc.aktivan })
      .eq('id', primaoc.id)
    if (error) {
      setPoruka('❌ ' + error.message)
      return
    }
    await ucitaj()
  }

  const obrisi = async (primaoc) => {
    if (!window.confirm(`Obrisati primaoca "${primaoc.naziv}"?`)) return
    const { error } = await supabase
      .from('email_primaoci')
      .delete()
      .eq('id', primaoc.id)
    if (error) {
      setPoruka('❌ ' + error.message)
      return
    }
    setPoruka('✅ Primaoc je obrisan.')
    await ucitaj()
  }

  return (
    <div>
      <h3>📧 E-mail primaoci</h3>
      <form onSubmit={dodaj} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        <input
          type="text"
          placeholder="Naziv"
          value={forma.naziv}
          onChange={(e) => setForma({ ...forma, naziv: e.target.value })}
          required
          style={{ flex: 1, minWidth: 160, padding: 8 }}
        />
        <input
          type="email"
          placeholder="email@primer.com"
          value={forma.email}
          onChange={(e) => setForma({ ...forma, email: e.target.value })}
          required
          style={{ flex: 1, minWidth: 180, padding: 8 }}
        />
        <button type="submit" style={{ padding: '8px 16px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          Dodaj
        </button>
      </form>

      {poruka && <p style={{ fontWeight: 'bold' }}>{poruka}</p>}
      {ucitavam ? (
        <p>Učitavam primaoce...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ border: '1px solid #ccc', padding: 8, textAlign: 'left' }}>Naziv</th>
              <th style={{ border: '1px solid #ccc', padding: 8, textAlign: 'left' }}>Email</th>
              <th style={{ border: '1px solid #ccc', padding: 8, textAlign: 'center' }}>Status</th>
              <th style={{ border: '1px solid #ccc', padding: 8 }}></th>
            </tr>
          </thead>
          <tbody>
            {primaoci.map((primaoc) => (
              <tr key={primaoc.id}>
                <td style={{ border: '1px solid #ccc', padding: 8 }}>{primaoc.naziv}</td>
                <td style={{ border: '1px solid #ccc', padding: 8 }}>{primaoc.email}</td>
                <td style={{ border: '1px solid #ccc', padding: 8, textAlign: 'center' }}>
                  {primaoc.aktivan ? 'Aktivan' : 'Neaktivan'}
                </td>
                <td style={{ border: '1px solid #ccc', padding: 8, textAlign: 'center' }}>
                  <button onClick={() => izmeniStatus(primaoc)} style={{ marginRight: 6, cursor: 'pointer' }}>
                    {primaoc.aktivan ? 'Deaktiviraj' : 'Aktiviraj'}
                  </button>
                  <button onClick={() => obrisi(primaoc)} style={{ color: '#b91c1c', cursor: 'pointer' }}>
                    Obriši
                  </button>
                </td>
              </tr>
            ))}
            {primaoci.length === 0 && (
              <tr>
                <td colSpan={4} style={{ border: '1px solid #ccc', padding: 12, textAlign: 'center', color: '#666' }}>
                  Nema definisanih primaoca.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  )
}
