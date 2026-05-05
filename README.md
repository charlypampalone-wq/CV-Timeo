# Mon CV pas à pas - Timéo

Micro-application pédagogique locale pour aider un élève à préparer un CV et une lettre de motivation, étape par étape.

## Utilisation

Ouvrir `index.html` dans un navigateur récent.

Pour un partage simple par lien, publier le dossier avec GitHub Pages.

## Voix réaliste ElevenLabs

La version publiée doit être déployée avec Netlify pour utiliser la fonction `/.netlify/functions/tts`.

Ajouter dans Netlify une variable d'environnement :

```text
ELEVENLABS_API_KEY=ta_cle_api
```

La clé ne doit pas être écrite dans `app.js` pour une version publique.
