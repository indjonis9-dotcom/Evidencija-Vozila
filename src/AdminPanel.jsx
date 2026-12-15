import AdminIzvestaji from './AdminIzvestaji'
import { useState } from 'react'
import { Assessment, Business, Email, LocalShipping, PeopleAlt, Schedule } from '@mui/icons-material'
import { Box, Button, Container, Tab, Tabs, Typography } from '@mui/material'
import AdminSmene from './AdminSmene'
import AdminFirme from './AdminFirme'
import AdminVozila from './AdminVozila'
import AdminKorisnici from './AdminKorisnici'
import AdminPrimaoci from './AdminPrimaoci'

export default function AdminPanel({ onZatvori }) {
  const [sekcija, setSekcija] = useState('izvestaji')

  return (
    <Container maxWidth="md" sx={{ py: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 2 }}>
        <Typography component="h1" variant="h5" fontWeight={800}>
          Administratorski panel
        </Typography>
        <Button variant="outlined" color="inherit" onClick={onZatvori}>
          Nazad
        </Button>
      </Box>

      <Tabs
        value={sekcija}
        onChange={(_, novaSekcija) => setSekcija(novaSekcija)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Administratorske sekcije"
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="izvestaji" icon={<Assessment />} label="Izveštaji" />
        <Tab value="smene" icon={<Schedule />} label="Smene" />
        <Tab value="firme" icon={<Business />} label="Firme" />
        <Tab value="vozila" icon={<LocalShipping />} label="Vozila" />
        <Tab value="korisnici" icon={<PeopleAlt />} label="Korisnici" />
        <Tab value="primaoci" icon={<Email />} label="E-mail primaoci" />
      </Tabs>

      {sekcija === 'smene' && <AdminSmene />}
      {sekcija === 'firme' && <AdminFirme />}
      {sekcija === 'vozila' && <AdminVozila />}
      {sekcija === 'korisnici' && <AdminKorisnici />}
      {sekcija === 'primaoci' && <AdminPrimaoci />}
      {sekcija === 'izvestaji' && <AdminIzvestaji />}
    </Container>
  )
}