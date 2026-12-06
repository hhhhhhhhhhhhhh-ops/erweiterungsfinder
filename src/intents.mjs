import {normalize} from "./model.mjs";

const rules = [
  ["mail-search","E-Mails und Threads finden","find emails and threads", /\b(e ?mails?|gmail|outlook|postfach|mailbox|inbox|email thread|mails? suchen|correspondence)\b/,2],
  ["mail-write","E-Mails entwerfen oder senden","draft or send email", /\b(entwerf\w*|entwurf|entwurfe|neue (?:e ?mail|mail)|antwort ?mail|anschreiben|antworten|beantworten|versenden|send email|draft (?:an? )?(?:email|reply)|reply|compose|send (?:a )?mail)\b/,1],
  ["file-search","Dateien und Dokumente finden","find files and documents", /\b(datei\w*|dokument\w*|drive|sharepoint|box folder|files?|documents?|ordner|unterlag\w*)\b/,1],
  ["document","Dokumente erstellen und bearbeiten","create and edit documents", /\b(textdokument\w*|word datei|docx|textverarbeitung|google docs|word documents?|write a document|edit a document|protokoll\w*)\b/,2],
  ["pdf","PDFs lesen und aufbereiten","read and prepare PDFs", /\b(pdfs?|acrobat|scan dokument|formulare als pdf|pdf export)\b/,2],
  ["spreadsheet","Tabellen oder Daten auswerten","analyze spreadsheets or data", /\b(tabellen?\w*|excel|spreadsheet\w*|google sheets|csv|kalkulation|pivot|workbook)\b/,2],
  ["slides","Präsentationen erstellen","create presentations", /\b(prasentat\w*|folien\w*|powerpoint|pptx?|slide\w*|presentation\w*|pitch deck|vortragsfolien)\b/,2],
  ["calendar","Termine finden oder organisieren","find or organize appointments", /\b(kalender\w*|termin\w*|termine? planen|calendar|schedule|appointments?|meetings? planen|meeting einladen|meeting invitation|verfugbarkeit)\b/,2],
  ["meeting","Meetings auswerten und transkribieren","summarize or transcribe meetings", /\b(transkript\w*|aufzeichn\w*|meeting notes|meeting summary|transcri\w*|besprechungsprotokoll)\b/,2],
  ["team","Teamnachrichten und Zusammenarbeit","search team messages and coordinate", /\b(slack|teams nachrichten|kanal\w*|team ?chat|channels?|chat verlauf|nachrichten im team)\b/,2],
  ["task","Aufgaben, Tickets und Prioritäten verfolgen","track tasks, issues and priorities", /\b(aufgaben\w*|task\w*|ticket\w*|issue\w*|backlog|blocker|prioris\w*|sprint|todo\w*|jira)\b/,1],
  ["knowledge","Projektwissen und Entscheidungen festhalten","record project knowledge and decisions", /\b(wissens\w*|notiz\w*|dokumentier\w*|entscheidung\w*|wiki|kenntnis\w*|memory|knowledge base|decision log|meeting notes|projektdoku\w*)\b/,1],
  ["planning","Anforderungen, Architektur oder Umsetzung planen","plan requirements, architecture or implementation", /\b(anforder\w*|architekt\w*|spezifikat\w*|plan\w*|akzeptanzkriter\w*|requirements?|specifications?|architecture|roadmap|spec kit|scope|arbeitspaket\w*)\b/,1],
  ["debug","Softwarefehler untersuchen","debug software issues", /\b(debug\w*|fehler\w*|bug\w*|crash\w*|exception|stacktrace|defekt\w*|broken|troubleshoot\w*|runtime error|logs?)\b/,1],
  ["code-search","Relevante Code-Stellen finden","find relevant parts of the code", /\b(codebas\w*|funktionsaufruf\w*|code verstehen|code finden|code search|symbol\w*|referenz\w*|aufrufer|definitionen|callers|find symbol|code navigation|semantisch\w*)\b/,2],
  ["review","Code, Pull Requests und Änderungen prüfen","review code, pull requests and changes", /\b(code ?review|pull requests?|pr review|review code|code prufen|merge request\w*|branch\w*|github|ci checks?|commit\w*)\b/,1],
  ["browser-test","Weboberflächen im Browser testen","test web interfaces in a browser", /\b(playwright|browsertest\w*|browser test\w*|e2e|end to end|regression\w*|browser automatisier\w*|test clicks?|browser automation|browser snapshot\w*|navigation testen|browser testen|browse\w* testen|ui tests?)\b/,3],
  ["testing","Software und Funktionen testen","test software and features", /\b(test\w*|tests schreiben|verify|verification|quality assurance|pruf\w*|test coverage|unit test\w*|integrationstest\w*)\b/,0.8],
  ["web","Websites und Web-Apps bauen","build websites and web apps", /\b(websites?|webseiten?|web apps?|webapp\w*|frontend\w*|landing ?pages?|next js|nextjs|react|web dashboard|wordpress|interface\w*)\b/,1.5],
  ["deploy","Eine Anwendung bereitstellen oder hosten","deploy or host an application", /\b(deploy\w*|host\w*|veroffentlich\w*|bereitstell\w*|publis\w*|bereitstellen|cloud release|production release)\b/,2],
  ["docs","Bibliotheksdokumentation und API-Beispiele finden","find library documentation and API examples", /\b(doku\w*|dokumentation|api beispiel\w*|api docs?|api examples?|libraries|framework docs?|bibliothek\w*|context7|release notes|sdk version)\b/,1.5],
  ["database","Datenbanken abfragen oder ändern","query or change databases", /\b(datenbank\w*|database\w*|postgres\w*|sql|migration\w*|schema\w*|supabase|db query)\b/,2],
  ["payments","Zahlungen, Checkout oder Verträge bearbeiten","work with payments, checkout or contracts", /\b(stripe|zahlung\w*|paymen\w*|checkout|rechnun\w*|invoice\w*|subscription\w*)\b/,2],
  ["commerce","Shop, Bestellungen oder Produkte verwalten","manage a store, orders or products", /\b(shopify|online ?shop\w*|webshop\w*|e commerce|bestellung\w*|order management|produktkatalog\w*|store products?)\b/,2],
  ["form","Formulare oder Umfragen erstellen","create forms or surveys", /\b(formular\w*|survey\w*|umfrage\w*|jotform|form submission\w*|registrierungsformular\w*)\b/,2],
  ["design","Design, Mockup oder visuelle Assets erstellen","create designs, mockups or visual assets", /\b(figma|canva|design\w*|prototyp\w*|mockup\w*|flyer\w*|grafik\w*|benutzeroberflach\w*|brand kit|branding|wirefram\w*)\b/,1.5],
  ["image","Bilder erzeugen oder bearbeiten","generate or edit images", /\b(bild\w*|foto\w*|image\w*|photos?|photo edit\w*|illustration\w*|bildgenerier\w*|upscal\w*)\b/,1.7],
  ["video","Videos erstellen, bearbeiten oder exportieren","create, edit or export video", /\b(video\w*|trailer\w*|clips?|film\w*|footage|timeline|untertitel\w*|subtitle\w*)\b/,2],
  ["audio","Audio, Voiceover oder Sprache erzeugen","generate audio, voiceover or speech", /\b(audio\w*|voiceover\w*|musik\w*|voice synthesis|text to speech|tts|sprechstimm\w*|vertone\w*|stimmen\w*)\b/,1.7],
  ["analytics","Analyse, Traffic oder Marketing-Kennzahlen auswerten","analyze traffic, marketing or metrics", /\b(analytics|traffic|tracking|kennzahl\w*|marketing daten|werbekampagn\w*|conversion\w*|posthog|ga4|monitoring|observability|metriken|telemetr\w*)\b/,1.7],
  ["web-search","Webquellen finden und recherchieren","find and research web sources", /\b(recherch\w*|research\w*|websuche|internet suche|web search|online quellen|quellen finden|crawl\w*|scrap\w*)\b/,1],
  ["security","Sicherheit und Reputation defensiv prüfen","check security or reputation defensively", /\b(phishing|sicherheitsluck\w*|sicherheitspruf\w*|defensiv\w*|scam|malware|verdachtig\w*|vulnerabilit\w*|security review|suspicious link)\b/,2],
  ["skill-discovery","Agent Skills finden und installieren","find and install agent skills", /\b(find skills|skill ?finder|skills? (?:find\w*|such\w*|entdeck\w*|install\w*|download\w*|herunterlad\w*)|(?:find|search for|install|download)(?: [a-z]+){0,3} skills?\b)\b/,4],
  ["llm","Lokale Sprachmodelle und KI-Dienste einrichten","set up local language models and AI services", /\b(ollama|llama cpp|lokal\w* ki|local ai|local llm|llms?|sprachmodell\w*|gguf|vllm|inferen\w*|quantisier\w*)\b/,2],
  ["automation","Wiederkehrende Aufgaben und Dienste verbinden","connect services or automate tasks", /\b(automati\w*|wiederkehr\w*|recurrent|recurr\w*|workflow\w*|planmassig|scheduler|cron\w*|jede woche|daily)\b/,1.5],
  ["translation","Übersetzen oder Lokalisieren","translate or localize", /\b(ubersetz\w*|translat\w*|lokalisier\w*|localiz\w*|dubbing|synchronisier\w*)\b/,1.7]
];

export const concepts = Object.fromEntries(rules.map(([key,de,en]) => [key,{de,en}]));

export function getIntents(query) {
  const clean = normalize(query);
  const browserMode = /\b(browser|playwright|e2e|regression\w*)\b/.test(clean);
  const createWeb = /\b(bauen|erstell\w*|entwickel\w*|build|create|design|implement\w*|develop\w*)\b/.test(clean);
  const recur = /\b(recurring|wiederkehr\w*|cron|schedule\w*|integrat\w*|(?:dienste|apps) verbinden)\b/.test(clean);
  return rules.filter(([id]) => !browserMode || (id!=="web" || createWeb) && (id!=="automation" || recur)).filter(([, , , match]) => match.test(clean))
    .map(([id,de,en,,weight]) => ({id,de,en,weight}));
}
