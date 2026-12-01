import { useState } from 'react'
import { posaljiEmail } from './EmailHelper'

export default function EmailForma({ subject, sadrzaj }) {
  const [email, setEmail] = useState('')
  const [saljem, setSaljem] = useState(false)
  const [poruka, setPoruka] = useState(null)

  const handlePosalji = async () => {
    setPoruka(null)
    setSaljem(true)
    try {
      await posaljiEmail({ toEmail: email, subject, sadrzaj })
      setPoruka('✅ Email je poslat!')
      setEmail('')
    } catch (e) {
      setPoruka('❌ Greška: ' + e.message)
    }
    setSaljem(false)
  }

  return (
    <div style={{ marginTop: 20, padding: 15, border: '1px solid #ddd', borderRadius: 8 }} className="no-print">
      <h4>Pošalji na email</h4>
      <div style={{ display: 'flex', gap: 10 }}>
        <input
          type="email"
          placeholder="email@primer.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ flex: 1, padding: 8 }}
        />
        <button
          onClick={handlePosalji}
          disabled={saljem}
          style={{ padding: '10px 20px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}
        >
          {saljem ? 'Šaljem...' : '📧 Pošalji'}
        </button>
      </div>
      {poruka && <p style={{ marginTop: 10 }}>{poruka}</p>}
    </div>
  )
}