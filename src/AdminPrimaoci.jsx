import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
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
    <Box>
      <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        E-mail primaoci
      </Typography>
      <Paper component="form" onSubmit={dodaj} variant="outlined" sx={{ p: { xs: 2, sm: 3 }, mb: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr)) auto' }, gap: 1.5 }}>
          <TextField
            fullWidth
            required
            label="Naziv"
            value={forma.naziv}
            onChange={(e) => setForma({ ...forma, naziv: e.target.value })}
          />
          <TextField
            fullWidth
            required
            type="email"
            label="E-mail"
            placeholder="email@primer.com"
            value={forma.email}
            onChange={(e) => setForma({ ...forma, email: e.target.value })}
          />
          <Button type="submit" variant="contained" color="success" sx={{ minHeight: 56, flexShrink: 0 }}>
            Dodaj
          </Button>
        </Box>
      </Paper>

      {poruka && (
        <Alert severity={poruka.startsWith('❌') ? 'error' : 'success'} sx={{ mb: 2 }}>
          {poruka.replace(/^[✅❌]\s*/, '')}
        </Alert>
      )}
      {ucitavam ? (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 4, justifyContent: 'center' }}>
          <CircularProgress size={22} />
          <Typography color="text.secondary">Učitavam primaoce...</Typography>
        </Stack>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="E-mail primaoci">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell>Naziv</TableCell>
                <TableCell>E-mail</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Akcije</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {primaoci.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <Typography color="text.secondary" sx={{ py: 2 }}>Nema definisanih primaoca.</Typography>
                  </TableCell>
                </TableRow>
              ) : primaoci.map((primaoc) => (
                <TableRow key={primaoc.id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{primaoc.naziv}</TableCell>
                  <TableCell>{primaoc.email}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={primaoc.aktivan ? 'Aktivan' : 'Neaktivan'}
                      color={primaoc.aktivan ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      <Button
                        size="small"
                        variant="outlined"
                        color={primaoc.aktivan ? 'warning' : 'success'}
                        onClick={() => izmeniStatus(primaoc)}
                      >
                        {primaoc.aktivan ? 'Deaktiviraj' : 'Aktiviraj'}
                      </Button>
                      <Button size="small" variant="outlined" color="error" onClick={() => obrisi(primaoc)}>
                        Obriši
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}
