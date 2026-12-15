import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import { EmailOutlined, LockOutlined, LoginOutlined } from '@mui/icons-material'
import { supabase } from './supabaseClient'

export default function Auth() {
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [greska, setGreska] = useState('')

  const handleAuth = async (e) => {
    e.preventDefault()
    setLoading(true)
    setGreska('')

    const cistEmail = email.trim().toLowerCase()
    const { error } = await supabase.auth.signInWithPassword({
      email: cistEmail,
      password,
    })

    if (error) setGreska(error.message)
    setLoading(false)
  }

  return (
    <Container maxWidth="xs" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', py: 3 }}>
      <Card sx={{ width: '100%', border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3 }}>
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                mb: 2,
              }}
            >
              <LockOutlined />
            </Box>
            <Typography component="h1" variant="h5" fontWeight={800}>
              Evidencija vozila
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              Prijavite se na svoj nalog
            </Typography>
          </Box>

          {greska && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {greska}
            </Alert>
          )}

          <Box component="form" onSubmit={handleAuth} noValidate>
            <TextField
              fullWidth
              type="email"
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              sx={{ mb: 2 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailOutlined fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              fullWidth
              type="password"
              label="Šifra"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              sx={{ mb: 3 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlined fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              type="submit"
              fullWidth
              size="large"
              variant="contained"
              disabled={loading}
              startIcon={loading ? <CircularProgress size={18} color="inherit" /> : <LoginOutlined />}
            >
              {loading ? 'Učitavam...' : 'Prijavi se'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Container>
  )
}