import { useState } from 'react'
import { supabase } from './supabaseClient' // Prilagodićemo ovo u koraku 2

export default function Auth() {
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleAuth = async (e) => {
    e.preventDefault()
    setLoading(true)

    const cistEmail = email.trim().toLowerCase()
    const { error } = await supabase.auth.signInWithPassword({
      email: cistEmail,
      password,
    })

    if (error) {
      alert(error.message)
    }
    setLoading(false)
  }

  return (
    <div style={{ padding: 20, maxWidth: 400, margin: 'auto' }}>
      <h2>Prijava</h2>
      <form onSubmit={handleAuth}>
        <div style={{ marginBottom: 10 }}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: '100%', padding: 8 }}
            autoComplete="email"
          />
        </div>
        <div style={{ marginBottom: 10 }}>
          <input
            type="password"
            placeholder="Šifra"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: '100%', padding: 8 }}
            autoComplete="current-password"
          />
        </div>
        <button type="submit" disabled={loading} style={{ width: '100%', padding: 10 }}>
          {loading ? 'Učitavam...' : 'Prijavi se'}
        </button>
      </form>
    </div>
  )
}