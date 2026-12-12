export const config = { api: { bodyParser: { sizeLimit: '12mb' } } };

const PROMPT = `Tu es un expert automobile indépendant français. Analyse les photos du véhicule endommagé et réponds UNIQUEMENT en JSON valide avec cette structure :
{
  "vehicule": {"marque":"","modele":"","annee_estimee":"","immatriculation_visible":""},
  "dommages": [{"zone":"","description":"","gravite":"leger|moyen|grave","pieces_concernees":[""]}],
  "reparations": [{"operation":"","methode":"","type":"reparation|remplacement|peinture","heures_main_oeuvre":0,"cout_pieces_eur":0,"cout_peinture_eur":0}],
  "cout_total_estime_eur":{"min":0,"max":0},
  "vehicule_economiquement_reparable":true,
  "securite":"points de sécurité à contrôler (airbags, structure, géométrie, ADAS)",
  "reserves":"limites de l'analyse sur photos, dommages cachés possibles"
}
Base-toi sur un taux horaire moyen de 70 euros TTC. Sois prudent sur les dommages cachés.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });
  try {
    const { images, infos, taux } = req.body;
    if (!images || !images.length) return res.status(400).json({ error: 'Aucune photo' });

    const parts = [{ text: PROMPT + '\nTaux horaire à utiliser : ' + (Number(taux) || 70) + ' euros TTC.' + (infos ? '\nInformations complémentaires : ' + infos : '') }];
    for (const img of images.slice(0, 8)) {
      parts.push({ inline_data: { mime_type: img.type || 'image/jpeg', data: img.data } });
    }

    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + process.env.GEMINI_API_KEY,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      }
    );
    const data = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return res.status(502).json({ error: 'Réponse IA vide', detail: data });
    res.status(200).json(JSON.parse(text));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
