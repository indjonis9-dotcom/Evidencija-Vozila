import { useState, useEffect } from 'react'
import { posaljiEmail } from './EmailHelper'
import { supabase } from './supabaseClient'

export default function EmailForma({
  subject,
  datum,
  portir,
  brojVozila,
  sadrzaj,
  brojUlaza,
  ulazi,
  brojIzlaza,
  izlazi,
  poFirmama,
  prekoracenja
}) {
  const [primaoci, setPrimaoci] = useState([])
  const [izabraniEmailovi, setIzabraniEmailovi] = useState([])
  const [dodatniEmail, setDodatniEmail] = useState('')
  const [saljem, setSaljem] = useState(false)
  const [poruka, setPoruka] = useState(null)
  const [greskaUcitanosti, setGreskaUcitanosti] = useState(null)

  useEffect(() => {
    async function ucitajPrimaoce() {
      const { data, error } = await supabase
        .from('email_primaoci')
        .select('*')
        .eq('aktivan', true)
        .order('naziv')
      if (error) {
        setGreskaUcitanosti(error.message)
        setPrimaoci([])
      } else {
        setGreskaUcitanosti(null)
        setPrimaoci(data || [])
      }
    }
    ucitajPrimaoce()
  }, [])

  const toggleEmail = (email) => {
    setIzabraniEmailovi(prev =>
      prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]
    )
  }

  const handlePosalji = async () => {
    const sviPrimaoci = [...izabraniEmailovi]
    if (dodatniEmail.trim()) {
      sviPrimaoci.push(dodatniEmail.trim())
    }

    if (sviPrimaoci.length === 0) {
      setPoruka('❌ Izaberi bar jednog primaoca sa liste ili unesi email.')
      return
    }

    setPoruka(null)
    setSaljem(true)

    try {
      for (const adresa of sviPrimaoci) {
        await posaljiEmail({
          toEmail: adresa,
          subject,
          datum,
          portir,
          brojVozila,
          sadrzaj,
          brojUlaza,
          ulazi,
          brojIzlaza,
          izlazi,
          poFirmama,
          prekoracenja
        })
      }
      setPoruka(`✅ Email je uspešno poslat na ${sviPrimaoci.length} adresa!`)
      setIzabraniEmailovi([])
      setDodatniEmail('')
    } catch (e) {
      setPoruka('❌ Greška: ' + e.message)
    }

    setSaljem(false)
  }

  return (
    <div style={{ marginTop: 20, padding: 15, border: '1px solid #ddd', borderRadius: 8, backgroundColor: '#f9fafb' }} className="no-print">
      <h4 style={{ marginTop: 0 }}>📧 Pošalji izveštaj na email</h4>

      {primaoci.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <p style={{ margin: '0 0 6px 0', fontSize: 14, fontWeight: 'bold' }}>Izaberi primaoce:</p>
          {primaoci.map(p => (
            <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={izabraniEmailovi.includes(p.email)}
                onChange={() => toggleEmail(p.email)}
                style={{ width: 17, height: 17 }}
              />
              <span><strong>{p.naziv}</strong> ({p.email})</span>
            </label>
          ))}
        </div>
      )}

      {greskaUcitanosti && (
        <p style={{ color: '#b91c1c', fontSize: 13 }}>
          Lista primaoca nije učitana: {greskaUcitanosti}
        </p>
      )}

      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Dodatni email (opciono):</label>
        <input
          type="email"
          placeholder="email@primer.com"
          value={dodatniEmail}
          onChange={(e) => setDodatniEmail(e.target.value)}
          style={{ width: '100%', padding: 8, boxSizing: 'border-box' }}
        />
      </div>

      <button
        onClick={handlePosalji}
        disabled={saljem}
        style={{ padding: '10px 20px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 'bold' }}
      >
        {saljem ? 'Šaljem...' : '✉️ Pošalji izveštaj'}
      </button>

      {poruka && <p style={{ marginTop: 10, fontWeight: 'bold' }}>{poruka}</p>}
    </div>
  )
}
