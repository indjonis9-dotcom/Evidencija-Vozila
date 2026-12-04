const { GoogleGenAI } = require('@google/genai');

module.exports = async function handler(req, res) {
  // 1. Provera metode (samo POST)
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 2. Ključ se čita sa servera (Vercel Environment Variable)
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'API ključ nije podešen na serveru.' });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    // 3. Podaci stižu iz React aplikacije
    const { base64Slika } = req.body;

    if (!base64Slika) {
      return res.status(400).json({ error: 'Nedostaje slika.' });
    }

    // 4. Poziv Gemini modelu
    // Koristimo 'gemini-flash-latest' (brz i dobar za slike)
    const response = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: [
        {
          parts: [
            { 
              text: 'Pročitaj isključivo registarsku tablicu vozila sa ove slike. Vrati SAMO oznaku tablice velikim slovima bez razmaka i crtica (npr. NS123ĐŽ ili BG1234AB). Obrati posebnu pažnju na srpska slova Č, Ć, Ž, Š, Đ. Ako na slici nema tablice, odgovori samo rečju NEMA.' 
            },
            { 
              inlineData: { mimeType: 'image/jpeg', data: base64Slika } 
            }
          ]
        }
      ]
    });

    // 5. Vrati rezultat React aplikaciji
    const tekst = response.text || '';
    return res.status(200).json({ tablica: tekst.trim() });

  } catch (error) {
    console.error('Gemini Server Error:', error);
    // Uvek vraćamo JSON grešku, nikad HTML
    return res.status(500).json({ error: error.message || 'Greška na serveru prilikom obrade slike.' });
  }
};