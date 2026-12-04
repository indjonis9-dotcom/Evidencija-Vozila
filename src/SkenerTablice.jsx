// Unutar SkenerTablice.jsx

const handleSlika = async (e) => {
  const file = e.target.files ? e.target.files[0] : null;
  if (!file) return;

  setSkeniram(true);
  setStatus('Prepoznajem tablicu...');

  try {
    // 1. Smanji sliku (tvoja postojeća funkcija)
    const base64Slika = await smanjiSliku(file);

    // 2. Pošalji sliku na TVOJU Vercel funkciju (ne direktno Google-u)
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64Slika })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Greška na serveru');
    }

    const odgovor = data.tablica;

    if (!odgovor || odgovor.toUpperCase().includes('NEMA')) {
      setStatus('Tablica nije pronađena na slici. Pokušajte ponovo.');
    } else {
      const cistaTablica = ocistiTablicu(odgovor);
      onSkenirano(cistaTablica);
      setStatus('');
    }
  } catch (err) {
    console.error('Greška:', err);
    setStatus(err.message || 'Greška pri čitanju.');
  } finally {
    setSkeniram(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }
};