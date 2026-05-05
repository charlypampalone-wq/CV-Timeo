exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Méthode non autorisée." })
    };
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Clé ElevenLabs manquante côté serveur." })
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Requête invalide." })
    };
  }

  const text = String(payload.text || "").trim();
  const voiceId = String(payload.voiceId || "").trim();
  const modelId = String(payload.modelId || "eleven_multilingual_v2").trim();

  if (!text || !voiceId) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Texte ou voix manquant." })
    };
  }

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: {
      "Accept": "audio/mpeg",
      "Content-Type": "application/json",
      "xi-api-key": apiKey
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.8,
        style: 0.0,
        use_speaker_boost: true
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    return {
      statusCode: response.status,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: errorText || "Erreur ElevenLabs." })
    };
  }

  const audio = Buffer.from(await response.arrayBuffer());
  return {
    statusCode: 200,
    isBase64Encoded: true,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store"
    },
    body: audio.toString("base64")
  };
};
