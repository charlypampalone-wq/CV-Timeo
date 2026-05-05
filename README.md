# Mon CV pas à pas - Timéo

Micro-application pédagogique locale pour aider un élève à préparer un CV et une lettre de motivation, étape par étape.

## Utilisation

Ouvrir `index.html` dans un navigateur récent.

Pour un partage simple par lien, publier le dossier avec GitHub Pages.

## Voix réaliste ElevenLabs

Cette version utilise une intégration directe dans `app.js`.

Dans `app.js`, configurer :

```js
const ELEVENLABS_CONFIG = {
  enabled: true,
  apiKey: "sk_9bbec81b0e1232956304a43d5c263a524848f0d77290615a",
  voiceId: "Xb7hH8MSUJpSbSDYk0k2",
  modelId: "eleven_multilingual_v2"
};
