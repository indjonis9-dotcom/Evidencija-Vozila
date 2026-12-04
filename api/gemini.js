module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const apiKey = (process.env.GEMINI_API_KEY || '')
      .replace(/\s+/g, '')
      .trim();

    if (!apiKey) {
      return res.status(500).json({ error: 'API ključ nije podešen na serveru.' });
    }

    const { base64Slika } = req.body;
    if (!base64Slika) {
      return res.status(400).json({ error: 'Nedostaje slika.' });
    }

    const modeli = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];
    const baseUrl = ['https://', 'https://googleapis.com', '/v1beta/models/'].join('');
    let poslednjaGreska = null;

    for (const model of modeli) {
      const url = baseUrl + model + ':generateContent';

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                text: 'Pročitaj isključivo registarsku tablicu vozila sa ove slike. Vrati SAMO oznaku tablice velikim slovima bez razmaka i crtica (npr. NS123ĐŽ ili BG1234AB). Obrati posebnu pažnju na srpska slova Č, Ć, Ž, Š, Đ. Ako na slici nema tablice, odgovori samo rečju NEMA.'
              },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: base64Slika
                }
              }
            ]
          }]
        })
      });

      const data = await response.json();

      if (response.status === 503 || response.status === 429 || response.status === 404) {
        poslednjaGreska = data.error?.message || 'Model je trenutno preopterećen';
        continue;
      }

      if (!response.ok) {
        console.error('Gemini API greška:', data);
        return res.status(response.status).json({ error: data.error?.message || 'Greška od Gemini API-ja' });
      }

      const tekst = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return res.status(200).json({ tablica: tekst.trim() });
    }

    return res.status(503).json({ error: poslednjaGreska || 'Svi modeli su trenutno zauzeti, pokušajte ponovo.' });

  } catch (error) {
    console.error('Server greška:', error);
    return res.status(500).json({ error: error.message || 'Greška na serveru.' });
  }
};
