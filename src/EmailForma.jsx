import { useState, useEffect } from 'react'
import { Alert, Box, Button, Checkbox, FormControlLabel, Paper, Stack, TextField, Typography } from '@mui/material'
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
    <Paper variant="outlined" sx={{ mt: 2, p: { xs: 2, sm: 2.5 }, bgcolor: 'action.hover' }} className="no-print">
      <Typography component="h3" variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
        📧 Pošalji izveštaj na email
      </Typography>

      {primaoci.length > 0 && (
        <Box sx={{ mb: 1.5 }}>
          <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>Izaberi primaoce:</Typography>
          <Stack>
            {primaoci.map(p => (
              <FormControlLabel
                key={p.id}
                control={
                  <Checkbox
                    checked={izabraniEmailovi.includes(p.email)}
                    onChange={() => toggleEmail(p.email)}
                  />
                }
                label={<><strong>{p.naziv}</strong> ({p.email})</>}
              />
            ))}
          </Stack>
        </Box>
      )}

      {greskaUcitanosti && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          Lista primaoca nije učitana: {greskaUcitanosti}
        </Alert>
      )}

      <TextField
        fullWidth
        type="email"
        label="Dodatni email (opciono)"
        placeholder="email@primer.com"
        value={dodatniEmail}
        onChange={(e) => setDodatniEmail(e.target.value)}
        sx={{ mb: 1.5 }}
      />

      <Button
        variant="contained"
        color="success"
        onClick={handlePosalji}
        disabled={saljem}
      >
        {saljem ? 'Šaljem...' : '✉️ Pošalji izveštaj'}
      </Button>

      {poruka && (
        <Alert severity={poruka.startsWith('✅') ? 'success' : 'error'} sx={{ mt: 1.5 }}>
          {poruka}
        </Alert>
      )}
    </Paper>
  )
}
