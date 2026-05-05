const STORAGE_KEY = "timeo_cv_pas_a_pas";
const VOICE_PREF_KEY = "timeo_voice_preference";

/*
USAGE LOCAL / PRIVE
La cle API ElevenLabs est volontairement integree dans le front-end.
Ne pas publier publiquement cette app avec une vraie cle API.
*/
const ELEVENLABS_CONFIG = {
  enabled: false,
  apiKey: "COLLER_ICI_MA_CLE_API_ELEVENLABS",
  voiceId: "COLLER_ICI_MON_VOICE_ID",
  modelId: "eleven_multilingual_v2"
};

const emptyStudentData = {
  firstName: "",
  lastName: "",
  age: "",
  city: "",
  phone: "",
  email: "",
  school: "",
  formation: "",
  projectType: "",
  targetField: "",
  experiences: [],
  skills: [],
  qualities: [],
  interests: [],
  motivationAnswers: {}
};

let studentData = loadData();
let currentScreen = "home";
let currentIdentityIndex = 0;
let draftText = "";
let draftContext = "";
let selectedExperienceWords = [];
let selectedSkillWords = [];
let selectedQualities = [];
let listening = false;
let currentStepSpeech = "Étape 1 sur 9";
let currentAudioUrl = "";
let useRealisticVoice = localStorage.getItem(VOICE_PREF_KEY) !== "browser";

const app = document.querySelector("#app");
const stepText = document.querySelector("#stepText");
const progressFill = document.querySelector("#progressFill");
const teacherPanel = document.querySelector("#teacherPanel");
const teacherRaw = document.querySelector("#teacherRaw");
const voicePanel = document.querySelector("#voicePanel");
const voiceSettingsStatus = document.querySelector("#voiceSettingsStatus");
const voiceModeText = document.querySelector("#voiceModeText");

const identityFields = [
  { key: "firstName", label: "Prénom", question: "Dis ton prénom.", example: "Exemple : Timéo." },
  { key: "lastName", label: "Nom", question: "Dis ton nom.", example: "Exemple : Dupont." },
  { key: "age", label: "Âge", question: "Dis ton âge.", example: "Exemple : 16 ans." },
  { key: "city", label: "Ville", question: "Dis ta ville.", example: "Exemple : Lille." },
  { key: "phone", label: "Téléphone", question: "Dis ton téléphone.", example: "Exemple : 06 12 34 56 78." },
  { key: "email", label: "Adresse mail", question: "Dis ton adresse mail.", example: "Exemple : prenom.nom arobase mail point com." },
  { key: "formation", label: "Classe ou formation", question: "Dis ta classe.", example: "Exemple : CAP cuisine." },
  { key: "school", label: "Lycée", question: "Dis le nom de ton lycée.", example: "Exemple : Lycée professionnel Jean Moulin." }
];

const projectChoices = [
  ["stage", "🧰", "Pour un stage"],
  ["apprentissage", "📘", "Pour un apprentissage"],
  ["travail", "💼", "Pour un travail plus tard"],
  ["inconnu", "❔", "Je ne sais pas encore"]
];

const fields = [
  "cuisine / restauration",
  "service en salle",
  "aide à la personne",
  "vente / magasin",
  "nettoyage / entretien",
  "espaces verts",
  "autre"
];

const lexicon = [
  "préparer",
  "ranger",
  "nettoyer",
  "servir",
  "aider",
  "porter",
  "couper",
  "laver",
  "accueillir",
  "écouter",
  "respecter les consignes",
  "travailler en équipe",
  "être à l'heure",
  "demander de l'aide",
  "faire attention à la sécurité"
];

const qualities = [
  ["sérieux", "Je fais attention à mon travail."],
  ["ponctuel", "J'arrive à l'heure."],
  ["motivé", "J'ai envie d'apprendre."],
  ["calme", "Je reste calme."],
  ["poli", "Je dis bonjour et merci."],
  ["courageux", "Je fais des efforts."],
  ["attentif", "J'écoute les consignes."],
  ["soigneux", "Je fais proprement."],
  ["aidant", "J'aide quand je peux."]
];

const skillCategories = {
  "En cuisine": ["laver des légumes", "ranger le matériel", "nettoyer un plan de travail", "respecter l'hygiène", "aider à préparer"],
  "En service": ["accueillir", "mettre la table", "servir", "débarrasser", "rester poli"],
  "En magasin": ["ranger un rayon", "accueillir un client", "vérifier un prix", "aider un client", "garder son calme"],
  "En atelier": ["préparer le matériel", "ranger les outils", "respecter la sécurité", "demander de l'aide", "finir une tâche"],
  "En classe": ["écouter les consignes", "travailler avec un adulte", "faire des efforts", "préparer mon sac", "rester concentré"],
  "Avec les autres": ["travailler en équipe", "parler poliment", "aider un camarade", "attendre mon tour", "écouter les autres"]
};

const motivationQuestions = [
  { key: "recipient", question: "À qui écris-tu ?", choices: ["une entreprise", "un restaurant", "un magasin", "une maison de retraite", "je ne sais pas"] },
  { key: "why", question: "Pourquoi tu veux demander ?", placeholder: "Je veux apprendre le métier." },
  { key: "canDo", question: "Qu'est-ce que tu peux faire là-bas ?", placeholder: "Je peux aider à ranger et nettoyer." },
  { key: "quality", question: "Quelle qualité veux-tu montrer ?", choices: qualities.map((q) => q[0]) }
];
let motivationIndex = 0;

function loadData() {
  try {
    return { ...emptyStudentData, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return { ...emptyStudentData };
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(studentData));
}

async function speak(text) {
  const message = cleanText(text);
  if (!message) return;

  if (
    useRealisticVoice &&
    ELEVENLABS_CONFIG.enabled &&
    ELEVENLABS_CONFIG.apiKey &&
    ELEVENLABS_CONFIG.voiceId &&
    !ELEVENLABS_CONFIG.apiKey.includes("COLLER_ICI") &&
    !ELEVENLABS_CONFIG.voiceId.includes("COLLER_ICI")
  ) {
    try {
      await speakWithElevenLabs(message);
      return;
    } catch (error) {
      console.warn("ElevenLabs indisponible, retour voix navigateur :", error);
      setFeedback("Voix réaliste indisponible. J'utilise la voix simple.", false);
      speakWithBrowser(message);
      return;
    }
  }

  speakWithBrowser(message);
}

function canUseElevenLabs() {
  return Boolean(
    useRealisticVoice &&
    ELEVENLABS_CONFIG.enabled &&
    ELEVENLABS_CONFIG.apiKey &&
    ELEVENLABS_CONFIG.voiceId &&
    !ELEVENLABS_CONFIG.apiKey.includes("COLLER_ICI") &&
    !ELEVENLABS_CONFIG.voiceId.includes("COLLER_ICI")
  );
}

function speakWithBrowser(text) {
  if (!("speechSynthesis" in window)) {
    setFeedback("La lecture vocale n'est pas disponible ici.", false);
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "fr-FR";
  utterance.rate = 0.9;
  utterance.pitch = 1;
  const voices = window.speechSynthesis.getVoices();
  const frenchVoice = voices.find((voice) => voice.lang && voice.lang.startsWith("fr"));
  if (frenchVoice) utterance.voice = frenchVoice;
  window.speechSynthesis.speak(utterance);
}

async function speakWithElevenLabs(text) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_CONFIG.voiceId}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Accept": "audio/mpeg",
      "Content-Type": "application/json",
      "xi-api-key": ELEVENLABS_CONFIG.apiKey
    },
    body: JSON.stringify({
      text: text,
      model_id: ELEVENLABS_CONFIG.modelId,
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
    throw new Error(`Erreur ElevenLabs ${response.status}: ${errorText}`);
  }

  const audioBlob = await response.blob();
  const audioUrl = URL.createObjectURL(audioBlob);
  currentAudioUrl = audioUrl;
  const audio = new Audio(audioUrl);

  return new Promise((resolve, reject) => {
    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      if (currentAudioUrl === audioUrl) currentAudioUrl = "";
      resolve();
    };
    audio.onerror = reject;
    audio.play().catch(reject);
  });
}

function setVoiceStatus(message, readNow = false) {
  voiceSettingsStatus.textContent = message;
  updateVoiceModeText();
  if (readNow) speak(message);
}

function updateVoiceModeText() {
  if (!voiceModeText) return;
  voiceModeText.textContent = canUseElevenLabs() ? "Voix réaliste ElevenLabs : activée" : "Voix réaliste ElevenLabs : désactivée";
}

function listen(onResult) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setFeedback("Le micro n'est pas disponible. Sur Chrome Android, il fonctionne souvent mieux.", true);
    return;
  }
  if (listening) return;
  const recognition = new SpeechRecognition();
  recognition.lang = "fr-FR";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  listening = true;
  setFeedback("J'écoute...", false);
  recognition.onresult = (event) => {
    const text = event.results[0][0].transcript;
    onResult(text);
    setFeedback("Réponse entendue.", true);
  };
  recognition.onerror = () => setFeedback("Je n'ai pas bien entendu. On peut recommencer doucement.", true);
  recognition.onend = () => {
    listening = false;
  };
  recognition.start();
}

// Future DOCX hook. Ajouter une librairie côté local si nécessaire.
function exportDocx() {
  alert("Export DOCX prévu plus tard. Pour l'instant, utilise HTML imprimable ou PDF.");
}

function setFeedback(message, readNow = false) {
  const feedback = document.querySelector("#feedback");
  if (feedback) feedback.textContent = message;
  const feedbackListen = document.querySelector("#feedbackListen");
  if (feedbackListen) {
    feedbackListen.dataset.speak = message;
    feedbackListen.classList.toggle("hidden", !message);
  }
  if (readNow) speak(message);
}

function cleanText(text) {
  return String(text || "").trim().replace(/\s+/g, " ");
}

function titleCaseName(text) {
  return cleanText(text).replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

function reformulateSimple(input, context) {
  const text = cleanText(input).toLowerCase();
  if (!text) return "";
  const has = (word) => text.includes(word);

  if (context === "experience") {
    const actions = [];
    if (has("rang")) actions.push("rangé le matériel");
    if (has("nettoy")) actions.push("nettoyé l'espace de travail");
    if (has("serv")) actions.push("servi les personnes");
    if (has("prépar") || has("prepar")) actions.push("aidé à préparer");
    if (has("lav")) actions.push("lavé le matériel");
    if (has("accueill")) actions.push("accueilli les personnes");
    if (actions.length) return `J'ai ${joinFrench(actions)}.`;
    return `J'ai participé à cette activité : ${cleanText(input)}.`;
  }

  if (context === "skill") return `Je sais ${text}.`;
  if (context === "motivation") return firstUpper(cleanText(input));
  return firstUpper(cleanText(input));
}

function firstUpper(text) {
  if (!text) return "";
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

function joinFrench(items) {
  if (items.length <= 1) return items[0] || "";
  return `${items.slice(0, -1).join(", ")} et ${items.at(-1)}`;
}

function getStepNumber() {
  const map = {
    home: 1,
    project: 1,
    identity: 2,
    field: 3,
    experienceStart: 4,
    experienceForm: 4,
    qualities: 6,
    skills: 5,
    cv: 7,
    letter: 8,
    final: 9
  };
  return map[currentScreen] || 1;
}

function updateProgress() {
  const step = getStepNumber();
  stepText.textContent = `Étape ${step} sur 9`;
  currentStepSpeech = `Étape ${step} sur 9`;
  progressFill.style.width = `${Math.max(8, (step / 9) * 100)}%`;
}

function render() {
  updateProgress();
  saveData();
  const screens = {
    home: renderHome,
    project: renderProject,
    identity: renderIdentity,
    field: renderField,
    experienceStart: renderExperienceStart,
    experienceForm: renderExperienceForm,
    qualities: renderQualities,
    skills: renderSkills,
    cv: renderCv,
    letter: renderLetter,
    final: renderFinal
  };
  screens[currentScreen]();
  makeButtonsSpeakable();
}

function makeButtonsSpeakable() {
  document.querySelectorAll("button").forEach((button) => {
    if (button.dataset.speak || button.dataset.choice || button.dataset.dictateInput || button.id === "listenStep") return;
    const label = cleanText(button.textContent);
    if (label) button.dataset.readLabel = label;
  });
}

function shell(content) {
  app.innerHTML = `
    <section class="screen">
      <div class="question-card">
        ${content}
        <div class="feedback-row">
          <p id="feedback" class="feedback"></p>
          <button id="feedbackListen" class="listen-inline hidden" type="button" data-speak="">🔊 Feedback</button>
        </div>
      </div>
    </section>
  `;
}

function listenButton(text) {
  return `<button class="listen-button" type="button" data-speak="${escapeAttr(text)}">🔊 Écouter</button>`;
}

function audioButton(text, label = "Écouter", classes = "listen-inline") {
  return `<button class="${classes}" type="button" data-speak="${escapeAttr(text)}" aria-label="${escapeAttr(label)}">🔊</button>`;
}

function textWithAudio(tag, text, className = "") {
  return `
    <div class="text-with-audio">
      <${tag} class="${className}">${escapeHtml(text)}</${tag}>
      ${audioButton(text, `Écouter : ${text}`)}
    </div>
  `;
}

function actionButton(label, classes, attrs = "") {
  return `<button class="${classes}" type="button" data-read-label="${escapeAttr(label)}" ${attrs}>${escapeHtml(label)}</button>`;
}

function renderHome() {
  const title = "Je prépare mon CV et ma lettre";
  const text = "Je vais répondre à des questions. L'application va m'aider à préparer deux documents : mon CV et ma lettre.";
  shell(`
    ${textWithAudio("h1", title)}
    ${textWithAudio("p", text, "lead")}
    <div class="button-row">
      <button class="primary-button" type="button" data-go="project" data-read-label="Commencer">Commencer</button>
      ${listenButton(text)}
      <button class="secondary-button" type="button" data-resume data-read-label="Reprendre">Reprendre</button>
    </div>
  `);
}

function renderProject() {
  const question = "Pourquoi veux-tu préparer ces documents ?";
  shell(`
    ${textWithAudio("p", question, "question-text")}
    ${listenButton(question)}
    <div class="choice-grid">
      ${projectChoices.map(([value, icon, label]) => choiceButton(value, icon, label, studentData.projectType === value)).join("")}
    </div>
    <div class="button-row">
      <button class="secondary-button" type="button" data-go="home">Retour</button>
      <button class="primary-button" type="button" data-next-project>Valider</button>
      <button class="secondary-button" type="button" data-save>Sauvegarder</button>
    </div>
  `);
}

function renderIdentity() {
  const field = identityFields[currentIdentityIndex];
  const value = studentData[field.key] || "";
  shell(`
    ${textWithAudio("p", field.question, "question-text")}
    <div class="button-row">
      ${listenButton(field.question)}
      <button class="secondary-button" type="button" data-speak="${escapeAttr(field.example)}">Exemple audio</button>
    </div>
    <label class="field-label" for="answer">${field.label}</label>
    <input id="answer" class="answer-input" value="${escapeAttr(value)}" autocomplete="off">
    <div class="button-row">
      <button class="mic-button" type="button" data-dictate-input="answer">🎙 Répondre avec le micro</button>
      <button class="secondary-button" type="button" data-speak-input="answer">Écouter ma réponse</button>
      <button class="secondary-button" type="button" data-clear-input="answer">Corriger</button>
    </div>
    <div class="button-row">
      <button class="secondary-button" type="button" data-prev-identity>Retour</button>
      <button class="primary-button" type="button" data-save-identity>Valider</button>
    </div>
  `);
}

function renderField() {
  const question = "Dans quel domaine veux-tu travailler ?";
  shell(`
    ${textWithAudio("p", question, "question-text")}
    ${listenButton(question)}
    <div class="choice-grid">
      ${fields.map((field) => choiceButton(field, "🏷", field, studentData.targetField === field)).join("")}
    </div>
    <label class="field-label" for="otherField">Si autre, tu peux le dire.</label>
    <input id="otherField" class="answer-input" value="${studentData.targetField && !fields.includes(studentData.targetField) ? escapeAttr(studentData.targetField) : ""}">
    <div class="button-row">
      <button class="mic-button" type="button" data-dictate-input="otherField">🎙 Répondre avec le micro</button>
      <button class="secondary-button" type="button" data-go="identity">Retour</button>
      <button class="primary-button" type="button" data-next-field>Valider</button>
    </div>
  `);
}

function renderExperienceStart() {
  const question = "As-tu déjà fait un stage ?";
  shell(`
    ${textWithAudio("p", question, "question-text")}
    ${listenButton(question)}
    <div class="choice-grid">
      ${["Oui", "Non", "Je ne sais plus"].map((label) => choiceButton(label, label === "Oui" ? "✅" : "❔", label, false)).join("")}
    </div>
    <p class="hint">Si non, on peut parler de ce que tu fais en atelier au lycée.</p>
    <div class="button-row">
      <button class="secondary-button" type="button" data-go="field">Retour</button>
    </div>
  `);
}

function renderExperienceForm() {
  const question = "Dis ce que tu as déjà fait.";
  shell(`
    ${textWithAudio("p", question, "question-text")}
    ${listenButton(question)}
    <label class="field-label" for="experienceWhere">Où ?</label>
    <input id="experienceWhere" class="mini-input" placeholder="Exemple : atelier du lycée">
    <label class="field-label" for="experienceJob">Dans quel métier ?</label>
    <input id="experienceJob" class="mini-input" placeholder="Exemple : cuisine">
    <label class="field-label" for="experienceText">Qu'est-ce que tu faisais ?</label>
    <textarea id="experienceText" class="answer-input"></textarea>
    <div class="button-row">
      <button class="mic-button" type="button" data-dictate-input="experienceText">🎙 Répondre avec le micro</button>
      <button class="secondary-button" type="button" data-reformulate="experienceText" data-context="experience">Reformuler</button>
    </div>
    ${textWithAudio("h3", "Des mots pour aider")}
    <div class="lexicon-grid">${lexicon.map((word) => `<button class="word-button" type="button" data-add-word="${escapeAttr(word)}" data-read-label="${escapeAttr(word)}">${word}</button>${audioButton(word, `Écouter : ${word}`, "choice-audio")}`).join("")}</div>
    <div class="reformulation hidden" id="reformulationBox"></div>
    <div class="button-row">
      <button class="secondary-button" type="button" data-go="experienceStart">Retour</button>
      <button class="primary-button" type="button" data-save-experience>Valider</button>
      <button class="secondary-button" type="button" data-go="skills">Suivant</button>
    </div>
  `);
}

function renderSkills() {
  const question = "Qu'est-ce que tu sais déjà faire ?";
  shell(`
    ${textWithAudio("p", question, "question-text")}
    ${listenButton(question)}
    ${Object.entries(skillCategories).map(([category, words]) => `
      ${textWithAudio("h3", category)}
      <div class="lexicon-grid">
        ${words.map((word) => `<button class="word-button ${studentData.skills.includes(word) ? "selected" : ""}" type="button" data-toggle-skill="${escapeAttr(word)}" data-read-label="${escapeAttr(word)}">${word}</button>${audioButton(word, `Écouter : ${word}`, "choice-audio")}`).join("")}
      </div>
    `).join("")}
    <p class="hint">On garde 5 à 8 compétences maximum pour un CV clair.</p>
    <div class="button-row">
      <button class="secondary-button" type="button" data-go="experienceForm">Retour</button>
      <button class="primary-button" type="button" data-go="qualities">Valider</button>
    </div>
  `);
}

function renderQualities() {
  const question = "Quelles qualités peux-tu montrer au travail ?";
  shell(`
    ${textWithAudio("p", question, "question-text")}
    ${listenButton(question)}
    <div class="choice-grid">
      ${qualities.map(([word, sentence]) => `
        <div class="choice-card ${studentData.qualities.includes(word) ? "selected" : ""}">
          <button class="choice-main" type="button" data-toggle-quality="${escapeAttr(word)}" data-quality-speech="${escapeAttr(`${word}. ${sentence}`)}">
            <span class="choice-icon">⭐</span>
            <span>${word}</span>
            <span class="small-text">${sentence}</span>
          </button>
          <button class="choice-audio" type="button" data-speak="${escapeAttr(`${word}. ${sentence}`)}" aria-label="${escapeAttr(`Écouter : ${word}`)}">🔊</button>
        </div>
      `).join("")}
    </div>
    <p class="hint">Choisis 3 à 5 qualités. Chaque mot est expliqué.</p>
    <div class="button-row">
      <button class="secondary-button" type="button" data-go="skills">Retour</button>
      <button class="primary-button" type="button" data-go="cv">Valider</button>
    </div>
  `);
}

function renderCv() {
  const cv = buildCvHtml();
  const sections = buildCvSections();
  app.innerHTML = `
    <section class="screen">
      <div class="preview-card">
        <div class="rubric-head">
          <h2>Mon CV</h2>
          ${audioButton("Mon CV", "Écouter : Mon CV")}
        </div>
        <div class="document-preview">${cv}</div>
        <div class="button-row">
          ${sections.items.map((section) => `<button class="listen-button" type="button" data-speak="${escapeAttr(`${section.title}. ${section.lines.join(". ")}`)}">🔊 ${escapeHtml(section.title)}</button>`).join("")}
        </div>
        <div class="button-row">
          <button class="listen-button" type="button" data-speak="${escapeAttr(cvToText())}">Écouter tout le CV</button>
          <button class="secondary-button" type="button" data-go="identity">Modifier</button>
          <button class="secondary-button" type="button" data-download="cv">Télécharger HTML</button>
          <button class="secondary-button" type="button" data-print>Imprimer / PDF</button>
          <button class="primary-button" type="button" data-go="letter">Valider</button>
        </div>
        <div class="feedback-row">
          <p id="feedback" class="feedback"></p>
          <button id="feedbackListen" class="listen-inline hidden" type="button" data-speak="">🔊 Feedback</button>
        </div>
      </div>
    </section>
  `;
}

function renderLetter() {
  const item = motivationQuestions[motivationIndex];
  const value = studentData.motivationAnswers[item.key] || "";
  const choices = item.choices ? `<div class="choice-grid">${item.choices.map((choice) => choiceButton(choice, "✉", choice, value === choice)).join("")}</div>` : "";
  const input = !item.choices ? `
    <label class="field-label" for="motivationInput">Ma réponse</label>
    <textarea id="motivationInput" class="answer-input" placeholder="${escapeAttr(item.placeholder || "")}">${escapeHtml(value)}</textarea>
    <div class="button-row">
      <button class="mic-button" type="button" data-dictate-input="motivationInput">🎙 Répondre avec le micro</button>
      <button class="secondary-button" type="button" data-reformulate="motivationInput" data-context="motivation">Reformuler</button>
    </div>
    <div class="reformulation hidden" id="reformulationBox"></div>
  ` : "";

  shell(`
    ${textWithAudio("p", item.question, "question-text")}
    ${listenButton(item.question)}
    ${choices}
    ${input}
    <div class="button-row">
      <button class="secondary-button" type="button" data-prev-letter>Retour</button>
      <button class="primary-button" type="button" data-save-letter>Valider</button>
    </div>
  `);
}

function renderFinal() {
  const letter = buildLetterHtml();
  const paragraphs = buildLetterParagraphs();
  const cvSections = buildCvSections();
  app.innerHTML = `
    <section class="screen">
      <div class="preview-grid">
        <div class="preview-card">
          <h2>Aperçu du CV</h2>
          <div class="document-preview">${buildCvHtml()}</div>
          <div class="button-row">
            <button class="listen-button" type="button" data-speak="${escapeAttr(cvToText())}">Écouter tout le CV</button>
            ${cvSections.items.map((section) => `<button class="listen-button" type="button" data-speak="${escapeAttr(`${section.title}. ${section.lines.join(". ")}`)}">🔊 ${escapeHtml(section.title)}</button>`).join("")}
            <button class="secondary-button" type="button" data-go="identity">Modifier</button>
            <button class="secondary-button" type="button" data-download="cv">Télécharger</button>
          </div>
        </div>
        <div class="preview-card">
          <h2>Aperçu de la lettre</h2>
          <div class="document-preview">${letter}</div>
          <div class="button-row">
            <button class="listen-button" type="button" data-speak="${escapeAttr(letterToText())}">Écouter toute la lettre</button>
            ${paragraphs.map((paragraph, index) => `<button class="listen-button" type="button" data-speak="${escapeAttr(paragraph)}">🔊 Paragraphe ${index + 1}</button>`).join("")}
            <button class="secondary-button" type="button" data-go="letter">Modifier</button>
            <button class="secondary-button" type="button" data-download="letter">Télécharger</button>
          </div>
        </div>
      </div>
      <div class="question-card">
        <p class="question-text">Les deux documents sont prêts.</p>
        <div class="button-row">
          <button class="primary-button" type="button" data-print>Imprimer / enregistrer en PDF</button>
          <button class="secondary-button" type="button" data-save>Sauvegarder</button>
          <button class="danger-button" type="button" data-reset>Tout effacer avec un adulte</button>
        </div>
        <p id="feedback" class="feedback"></p>
      </div>
    </section>
  `;
}

function choiceButton(value, icon, label, selected) {
  return `
    <div class="choice-card ${selected ? "selected" : ""}">
      <button class="choice-main" type="button" data-choice="${escapeAttr(value)}" data-choice-label="${escapeAttr(label)}">
        <span class="choice-icon">${icon}</span>
        <span>${escapeHtml(label)}</span>
      </button>
      <button class="choice-audio" type="button" data-speak="${escapeAttr(label)}" aria-label="${escapeAttr(`Écouter : ${label}`)}">🔊</button>
    </div>
  `;
}

function buildCvHtml() {
  const sections = buildCvSections();
  return `
    <h1>${escapeHtml(sections.header.name)}</h1>
    <p>${escapeHtml(sections.header.contact)}</p>
    <h2>${escapeHtml(sections.header.title)}</h2>
    ${sections.items.map((section) => `
      <h2>${escapeHtml(section.title)}</h2>
      ${section.list ? `<ul>${section.lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>` : `<p>${escapeHtml(section.lines.join(" "))}</p>`}
    `).join("")}
  `;
}

function buildCvSections() {
  const name = `${titleCaseName(studentData.firstName)} ${cleanText(studentData.lastName).toUpperCase()}`.trim() || "Prénom NOM";
  const project = projectLabel();
  const skills = studentData.skills.slice(0, 8);
  const qualityList = studentData.qualities.slice(0, 5);
  const experienceItems = studentData.experiences.length ? studentData.experiences : [{ where: "Atelier du lycée", job: studentData.targetField, tasks: ["Activités réalisées au lycée"] }];
  const sections = [
    {
      title: "Profil",
      list: false,
      lines: [`Je suis élève en CAP. Je cherche ${project.toLowerCase()}${studentData.targetField ? ` dans le domaine ${studentData.targetField}` : ""}. Je suis motivé et j'ai envie d'apprendre.`]
    },
    {
      title: "Formation",
      list: false,
      lines: [`2025-2026 - ${studentData.formation || "CAP"} - ${studentData.school || "Lycée professionnel"}`]
    },
    {
      title: "Expériences",
      list: true,
      lines: experienceItems.map((exp) => `${[exp.where, exp.job].filter(Boolean).join(" - ")}. ${(exp.tasks || []).join(" ")}`)
    },
    {
      title: "Compétences",
      list: true,
      lines: skills.length ? skills : ["Respecter les consignes"]
    },
    {
      title: "Qualités",
      list: true,
      lines: qualityList.length ? qualityList : ["Motivé"]
    }
  ];
  if (studentData.interests.length) {
    sections.push({ title: "Centres d'intérêt", list: false, lines: [studentData.interests.join(", ")] });
  }

  return {
    header: {
      name,
      contact: `${studentData.city}${studentData.phone ? " · " + studentData.phone : ""}${studentData.email ? " · " + studentData.email : ""}`,
      title: `Élève en CAP - ${project}`
    },
    items: sections
  };
}

function buildLetterHtml() {
  return buildLetterParagraphs().map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("");
}

function buildLetterParagraphs() {
  const name = `${titleCaseName(studentData.firstName)} ${cleanText(studentData.lastName).toUpperCase()}`.trim() || "Prénom NOM";
  const answers = studentData.motivationAnswers;
  const field = studentData.targetField || "ce domaine";
  const canDo = answers.canDo || `Je peux aider pour ${studentData.skills.slice(0, 2).join(" et ") || "des tâches simples"}.`;
  const quality = answers.quality || studentData.qualities[0] || "motivé";
  return [
    "Madame, Monsieur,",
    `Je suis élève en ${studentData.formation || "CAP"}.`,
    `Je cherche ${projectLabel().toLowerCase()} dans le domaine ${field}.`,
    `Je suis intéressé par ${answers.recipient || "votre entreprise"} car ${answers.why || "je veux apprendre le métier."}`,
    firstUpper(canDo),
    `Je suis ${quality}, motivé et j'ai envie d'apprendre.`,
    "Je vous remercie pour votre attention.",
    name
  ];
}

function projectLabel() {
  if (studentData.projectType === "stage") return "recherche de stage";
  if (studentData.projectType === "apprentissage") return "recherche d'apprentissage";
  if (studentData.projectType === "travail") return "recherche d'expérience professionnelle";
  return "préparation d'un projet professionnel";
}

function cvToText() {
  return stripHtml(buildCvHtml());
}

function letterToText() {
  return stripHtml(buildLetterHtml());
}

function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html;
  return cleanText(div.textContent);
}

function downloadHtml(type) {
  const title = type === "cv" ? "CV Timéo" : "Lettre Timéo";
  const body = type === "cv" ? buildCvHtml() : buildLetterHtml();
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:30px auto;line-height:1.4;color:#111}h1{font-size:28px}h2{font-size:18px;border-bottom:1px solid #aaa;padding-bottom:4px;margin-top:18px}ul{padding-left:22px}@media print{body{margin:0;max-width:none}}</style></head><body>${body}</body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = type === "cv" ? "cv-timeo.html" : "lettre-timeo.html";
  link.click();
  URL.revokeObjectURL(link.href);
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function updateSelectedChoice(button) {
  document.querySelectorAll(".choice-card").forEach((item) => item.classList.remove("selected"));
  button.closest(".choice-card")?.classList.add("selected");
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.speak) speak(button.dataset.speak);
  if (button.dataset.readLabel) speak(button.dataset.readLabel);
  if (button.dataset.go) {
    if (button.dataset.go === "identity") currentIdentityIndex = 0;
    if (button.dataset.go === "letter") motivationIndex = 0;
    currentScreen = button.dataset.go;
    render();
  }
  if (button.dataset.resume) {
    studentData = loadData();
    currentScreen = studentData.projectType ? "identity" : "project";
    render();
  }
  if (button.dataset.save) {
    saveData();
    setFeedback("Les réponses sont sauvegardées.", true);
  }
  if (button.dataset.choice) {
    updateSelectedChoice(button);
    const value = button.dataset.choice;
    const label = button.dataset.choiceLabel || value;
    if (currentScreen === "project") studentData.projectType = value;
    if (currentScreen === "field") studentData.targetField = value;
    if (currentScreen === "experienceStart") {
      currentScreen = "experienceForm";
      render();
      return;
    }
    if (currentScreen === "letter") studentData.motivationAnswers[motivationQuestions[motivationIndex].key] = value;
    saveData();
    if (currentScreen !== "experienceForm") {
      setFeedback("On garde cette idée. Tu peux valider.", false);
      speak(`${label}. On garde cette idée. Tu peux valider.`);
    }
    if (button.dataset.speak) return;
  }
  if (button.dataset.nextProject) {
    speak("Valider. On continue.");
    currentScreen = "identity";
    render();
  }
  if (button.dataset.dictateInput) {
    listen((text) => {
      const input = document.querySelector(`#${button.dataset.dictateInput}`);
      input.value = cleanText([input.value, text].filter(Boolean).join(" "));
    });
  }
  if (button.dataset.speakInput) {
    const input = document.querySelector(`#${button.dataset.speakInput}`);
    speak(input.value || "Il n'y a pas encore de réponse.");
  }
  if (button.dataset.clearInput) {
    document.querySelector(`#${button.dataset.clearInput}`).value = "";
    setFeedback("On peut recommencer doucement.", true);
  }
  if (button.dataset.prevIdentity) {
    currentIdentityIndex = Math.max(0, currentIdentityIndex - 1);
    render();
  }
  if (button.dataset.saveIdentity) {
    const field = identityFields[currentIdentityIndex];
    studentData[field.key] = cleanText(document.querySelector("#answer").value);
    saveData();
    setFeedback("Tu as ajouté une information utile pour ton CV.", true);
    if (currentIdentityIndex < identityFields.length - 1) {
      currentIdentityIndex += 1;
      setTimeout(render, 450);
    } else {
      currentScreen = "field";
      setTimeout(render, 450);
    }
  }
  if (button.dataset.nextField) {
    const other = cleanText(document.querySelector("#otherField").value);
    if (other) studentData.targetField = other;
    speak("Valider. On continue.");
    currentScreen = "experienceStart";
    render();
  }
  if (button.dataset.addWord) {
    const area = document.querySelector("#experienceText");
    area.value = cleanText([area.value, button.dataset.addWord].filter(Boolean).join(" "));
    speak(button.dataset.addWord);
  }
  if (button.dataset.reformulate) {
    const input = document.querySelector(`#${button.dataset.reformulate}`);
    draftText = reformulateSimple(input.value, button.dataset.context);
    draftContext = button.dataset.context;
    const box = document.querySelector("#reformulationBox");
    box.classList.remove("hidden");
    box.innerHTML = `
      <p><strong>Phrase proposée :</strong></p>
      <p>${escapeHtml(draftText)}</p>
      <p>Est-ce que cette phrase dit bien ce que tu veux dire ?</p>
      <div class="button-row">
        <button class="primary-button" type="button" data-accept-reformulation="${button.dataset.reformulate}">Oui</button>
        <button class="secondary-button" type="button" data-retry-reformulation="${button.dataset.reformulate}">Non, je recommence</button>
      </div>
    `;
    speak(draftText);
  }
  if (button.dataset.acceptReformulation) {
    document.querySelector(`#${button.dataset.acceptReformulation}`).value = draftText;
    setFeedback("Cette phrase est plus claire maintenant.", true);
  }
  if (button.dataset.retryReformulation) {
    document.querySelector(`#${button.dataset.retryReformulation}`).value = "";
    document.querySelector("#reformulationBox").classList.add("hidden");
    setFeedback("On va recommencer doucement.", true);
  }
  if (button.dataset.saveExperience) {
    const where = cleanText(document.querySelector("#experienceWhere").value);
    const job = cleanText(document.querySelector("#experienceJob").value);
    const task = cleanText(document.querySelector("#experienceText").value);
    if (where || job || task) {
      studentData.experiences.push({ where, job, tasks: [reformulateSimple(task, "experience") || task] });
      saveData();
      setFeedback("On garde cette expérience.", true);
    }
  }
  if (button.dataset.toggleSkill) {
    toggleListItem(studentData.skills, button.dataset.toggleSkill, 8);
    speak(`${button.dataset.toggleSkill}. On garde cette compétence.`);
    render();
  }
  if (button.dataset.toggleQuality) {
    toggleListItem(studentData.qualities, button.dataset.toggleQuality, 5);
    speak(`${button.dataset.qualitySpeech || button.dataset.toggleQuality}. On garde cette idée.`);
    render();
  }
  if (button.dataset.prevLetter) {
    if (motivationIndex > 0) motivationIndex -= 1;
    else currentScreen = "cv";
    render();
  }
  if (button.dataset.saveLetter) {
    const item = motivationQuestions[motivationIndex];
    const input = document.querySelector("#motivationInput");
    if (input) studentData.motivationAnswers[item.key] = reformulateSimple(input.value, "motivation");
    saveData();
    speak("On garde cette réponse.");
    if (motivationIndex < motivationQuestions.length - 1) motivationIndex += 1;
    else currentScreen = "final";
    render();
  }
  if (button.dataset.download) downloadHtml(button.dataset.download);
  if (button.dataset.print) window.print();
  if (button.dataset.reset && confirm("Un adulte confirme : tout effacer ?")) {
    localStorage.removeItem(STORAGE_KEY);
    studentData = { ...emptyStudentData };
    currentScreen = "home";
    render();
  }
});

function toggleListItem(list, item, max) {
  const index = list.indexOf(item);
  if (index >= 0) list.splice(index, 1);
  else if (list.length < max) list.push(item);
  saveData();
}

document.querySelector("#teacherButton").addEventListener("click", () => {
  const code = prompt("Code enseignant");
  if (code !== "1234") return;
  teacherRaw.value = JSON.stringify(studentData, null, 2);
  teacherPanel.classList.remove("hidden");
});

document.querySelector("#listenStep").addEventListener("click", () => {
  speak(currentStepSpeech);
});

document.querySelector("#voiceSettingsButton").addEventListener("click", () => {
  voicePanel.classList.remove("hidden");
  updateVoiceModeText();
  if (canUseElevenLabs()) {
    setVoiceStatus("La voix réaliste est prête.", false);
  } else if (!ELEVENLABS_CONFIG.enabled || !useRealisticVoice) {
    setVoiceStatus("La voix simple est utilisée.", false);
  } else {
    setVoiceStatus("Ajoute la clé API et l'ID de voix en haut du fichier app.js.", false);
  }
});

document.querySelector("#closeVoiceSettings").addEventListener("click", () => {
  voicePanel.classList.add("hidden");
});

document.querySelector("#testVoiceSettings").addEventListener("click", async () => {
  if (canUseElevenLabs()) setVoiceStatus("Je teste la voix réaliste.", false);
  else setVoiceStatus("Je teste la voix simple. Pour ElevenLabs, colle la clé et l'ID de voix dans app.js.", false);
  await speak("Bonjour Timéo. Je vais t'aider à préparer ton CV et ta lettre de motivation.");
});

document.querySelector("#useBrowserVoice").addEventListener("click", () => {
  useRealisticVoice = false;
  localStorage.setItem(VOICE_PREF_KEY, "browser");
  setVoiceStatus("J'utilise la voix simple du navigateur.", true);
});

document.querySelector("#useRealisticVoice").addEventListener("click", () => {
  useRealisticVoice = true;
  localStorage.setItem(VOICE_PREF_KEY, "elevenlabs");
  if (canUseElevenLabs()) {
    setVoiceStatus("J'utilise la voix réaliste ElevenLabs.", true);
  } else {
    setVoiceStatus("Ajoute la clé API et l'ID de voix en haut du fichier app.js.", true);
  }
});

document.querySelector("#closeTeacher").addEventListener("click", () => {
  teacherPanel.classList.add("hidden");
});

document.querySelector("#saveTeacherData").addEventListener("click", () => {
  try {
    studentData = { ...emptyStudentData, ...JSON.parse(teacherRaw.value) };
    saveData();
    teacherPanel.classList.add("hidden");
    render();
  } catch {
    alert("Le texte JSON n'est pas valide.");
  }
});

document.querySelector("#teacherAddExperience").addEventListener("click", () => {
  studentData.experiences.push({ where: "À compléter", job: "", tasks: ["À compléter avec l'élève."] });
  teacherRaw.value = JSON.stringify(studentData, null, 2);
});

document.querySelector("#teacherExportCv").addEventListener("click", () => downloadHtml("cv"));
document.querySelector("#teacherExportLetter").addEventListener("click", () => downloadHtml("letter"));
document.querySelector("#teacherReset").addEventListener("click", () => {
  if (!confirm("Un adulte confirme : tout effacer ?")) return;
  localStorage.removeItem(STORAGE_KEY);
  studentData = { ...emptyStudentData };
  teacherRaw.value = JSON.stringify(studentData, null, 2);
  render();
});

render();
updateVoiceModeText();
