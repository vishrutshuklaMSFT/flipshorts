export const demoSource = 'https://techcrunch.com/2026/12/09/nobody-likes-my-pretty-pink-surveillance-device/';

export function demoLanguage(value) {
  const match = value?.toLowerCase();
  if (/^(en(?:-[a-z0-9]+)*|english)$/.test(match)) return 'en';
  if (/^(kn(?:-[a-z0-9]+)*|kannada|ಕನ್ನಡ)$/.test(match)) return 'kn';
  if (/^(de(?:-[a-z0-9]+)*|german|deutsch)$/.test(match)) return 'de';
  return null;
}

const scenes = ['capture', 'transcript', 'pipeline', 'overlap', 'permission', 'attribution', 'inference', 'network', 'balance'];
const editions = {
  en: {
    title: 'Four days with a pocket listener',
    cards: [
      ['A recorder hiding in plain sight', 'TechCrunch reporter Amanda Silberling spent four days with Amazon’s Bee Eclipse. The credit-card-sized recorder snaps onto the back of a phone like a battery pack. Its recording light is so faint that it’s hard to tell when it’s on.', ['4-day test', 'Faint recording light']],
      ['From chatter to checklists', 'Bee promises to turn everyday conversation into transcripts, summaries, to-do reminders, and personal insights. Amazon pitches it as a way to remember things without stopping to make notes.', ['Spoken words', 'Transcript', 'Reminders & insights']],
      ['The audio goes. The words stay.', 'As reported, Bee processes conversations on the device, encrypts the transcripts, and immediately deletes the raw recordings. That limits some exposure, but it’s not the same as keeping no record: the transcripts still exist.', ['On-device processing', 'Encrypted transcript', 'Raw audio deleted']],
      ['A walk records people she never met', 'On a walk, Bee transcribed strangers discussing childcare, even though Silberling hadn’t noticed their conversation. The app reminds users to ask for consent; a recorder left on in public can pick up people who never got that choice.', ['Wearer’s surroundings', 'Strangers’ voices']],
      ['One permission, one unexpected task', 'Bee reminded Silberling to decide whether to keep a recent purchase. That nudge made her realize she had granted the app access to her camera roll during setup, without noticing that particular permission.', ['Camera roll access', 'Keep-or-return reminder']],
      ['It got the joke and mixed up the people', 'Bee correctly recognized her brother’s fake payment request as a joke. But on another call it attributed much of one friend’s speech to the other, combining real details into a false profile of one person.', ['Friend A', 'Friend B', 'Wrong speaker']],
      ['The jump from notes to inferences', 'Bee didn’t just record what was said. It offered interpretations of Silberling’s worries about work and identity. Those sensitive conclusions are the system’s guesses about her, not facts established by the conversation.', ['What was said', 'What Bee inferred']],
      ['Amazon isn’t the only one listening', 'The story puts Bee in a wider move toward background audio features. Meta released its Muse charm alongside its AI glasses. Apple added Live Rewind and Siri Recap to Apple Watch; a state attorney general contacted Apple about privacy concerns.', ['Amazon Bee', 'Meta Muse', 'Apple Watch']],
      ['Useful to the wearer. A choice for whom?', 'A device that remembers for you can be genuinely useful. Silberling’s test makes the cost concrete: the people it hears may not notice, may not consent, and may still end up in an inaccurate or sensitive record.', ['Wearer convenience', 'Other people’s consent']]
    ]
  },
  de: {
    title: 'Vier Tage mit einem Zuhörer im Taschenformat',
    cards: [
      ['Ein Aufnahmegerät, das kaum auffällt', 'Die TechCrunch-Reporterin Amanda Silberling testete Amazons Bee Eclipse vier Tage lang. Das kreditkartengroße Gerät haftet magnetisch am Smartphone und sieht aus wie ein Zusatzakku. An der schwachen Leuchte ist kaum zu erkennen, ob es aufnimmt.', ['Vier Tage im Test', 'Schwache Aufnahmeleuchte']],
      ['Vom Gespräch zur Aufgabenliste', 'Bee soll aus Alltagsgesprächen Transkripte, Zusammenfassungen, Erinnerungen und persönliche Erkenntnisse gewinnen. Amazon verspricht, dass man sich an Wichtiges erinnern kann, ohne ständig Notizen zu machen.', ['Gesprochene Worte', 'Transkript', 'Aufgaben und Erkenntnisse']],
      ['Der Ton verschwindet, der Text bleibt', 'Dem Bericht zufolge verarbeitet Bee Gespräche auf dem Gerät, verschlüsselt die Transkripte und löscht die Rohaufnahmen sofort. Das verringert manche Risiken, heißt aber nicht, dass kein Gesprächsprotokoll erhalten bleibt.', ['Verarbeitung am Gerät', 'Verschlüsseltes Transkript', 'Rohaufnahme gelöscht']],
      ['Beim Spaziergang nimmt Bee Fremde auf', 'Bee verschriftlichte ein Gespräch Fremder über Kinderbetreuung, das Silberling beim Spaziergang gar nicht bemerkt hatte. Die App rät, vorher um Erlaubnis zu bitten. Wer zufällig in Reichweite ist, hat diese Wahl womöglich nie.', ['Umgebung der Trägerin', 'Stimmen von Fremden']],
      ['Eine Freigabe mit überraschender Folge', 'Bee erinnerte Silberling daran, über einen neuen Kauf zu entscheiden. Dadurch bemerkte sie, dass sie der App bei der Einrichtung Zugriff auf ihre Fotos gegeben hatte, ohne auf diese einzelne Freigabe zu achten.', ['Zugriff auf die Fotomediathek', 'Behalten oder zurückgeben?']],
      ['Den Witz erkannt, die Personen verwechselt', 'Bee erkannte die ausgedachte Zahlungsforderung ihres Bruders als Scherz. In einem anderen Telefonat ordnete es jedoch viele Aussagen der falschen Freundin zu und machte aus echten Details ein falsches Personenprofil.', ['Freundin A', 'Freundin B', 'Falsche Zuordnung']],
      ['Aus Notizen werden Deutungen', 'Bee hielt nicht nur Gesagtes fest. Es interpretierte Silberlings Sorgen um Arbeit und Identität. Solche sensiblen Schlüsse sind Vermutungen des Systems, keine Tatsachen, die das Gespräch belegt.', ['Was gesagt wurde', 'Was Bee daraus schloss']],
      ['Nicht nur Amazon hört mit', 'Bee steht für einen Trend zu Audiofunktionen im Hintergrund. Meta brachte den Muse-Anhänger neben seiner KI-Brille heraus. Apple ergänzte die Watch um Live Rewind und Siri Recap; ein Generalstaatsanwalt eines US-Bundesstaats wandte sich wegen Datenschutzbedenken an Apple.', ['Amazon Bee', 'Meta Muse', 'Apple Watch']],
      ['Bequem für die einen. Wer entscheidet?', 'Ein Gerät, das einem das Erinnern abnimmt, kann nützlich sein. Der Test zeigt aber auch den Preis: Andere bemerken die Aufnahme womöglich nicht, stimmen ihr nicht zu und können dennoch in einem fehlerhaften oder sensiblen Protokoll landen.', ['Komfort für die Trägerin', 'Einwilligung anderer']]
    ]
  },
  kn: {
    title: 'ಜೇಬಿನ ಕೇಳುಗನ ಜೊತೆ ನಾಲ್ಕು ದಿನಗಳು',
    cards: [
      ['ಗಮನ ಸೆಳೆಯದ ಧ್ವನಿ ದಾಖಲಕ', 'ಟೆಕ್‌ಕ್ರಂಚ್ ವರದಿಗಾರ್ತಿ ಅಮಾಂಡಾ ಸಿಲ್ಬರ್ಲಿಂಗ್ ಅಮೆಜಾನ್‌ನ ಬೀ ಎಕ್ಲಿಪ್ಸ್ ಅನ್ನು ನಾಲ್ಕು ದಿನ ಪರೀಕ್ಷಿಸಿದರು. ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಗಾತ್ರದ ಈ ಸಾಧನ ಫೋನ್‌ಗೆ ಆಯಸ್ಕಾಂತದಿಂದ ಅಂಟುತ್ತದೆ; ಅದು ಹೆಚ್ಚುವರಿ ಬ್ಯಾಟರಿಯಂತೆ ಕಾಣುತ್ತದೆ. ಧ್ವನಿ ದಾಖಲಾಗುತ್ತಿದೆ ಎಂದು ತೋರಿಸುವ ದೀಪ ಬಹಳ ಮಂದವಾಗಿದೆ.', ['ನಾಲ್ಕು ದಿನಗಳ ಪರೀಕ್ಷೆ', 'ಮಂದ ಸೂಚಕ ದೀಪ']],
      ['ಮಾತಿನಿಂದ ಮಾಡಬೇಕಾದ ಕೆಲಸಗಳ ಪಟ್ಟಿ', 'ದಿನನಿತ್ಯದ ಮಾತುಕತೆಯನ್ನು ಬರಹ, ಸಾರಾಂಶ, ನೆನಪಿನ ಸೂಚನೆ ಮತ್ತು ವೈಯಕ್ತಿಕ ವಿಶ್ಲೇಷಣೆಯಾಗಿ ಪರಿವರ್ತಿಸುವುದೇ ಬೀ ನೀಡುವ ಭರವಸೆ. ಆಗಾಗ ಟಿಪ್ಪಣಿ ಮಾಡದೆ ಮುಖ್ಯ ವಿಷಯ ನೆನಪಿಟ್ಟುಕೊಳ್ಳಲು ಇದು ನೆರವಾಗುತ್ತದೆ ಎನ್ನುವುದು ಅಮೆಜಾನ್‌ನ ವಾದ.', ['ಮಾತು', 'ಮಾತಿನ ಬರಹ', 'ನೆನಪಿನ ಸೂಚನೆಗಳು']],
      ['ಧ್ವನಿ ಅಳಿದರೂ ಬರಹ ಉಳಿಯುತ್ತದೆ', 'ವರದಿಯ ಪ್ರಕಾರ, ಬೀ ಮಾತುಕತೆಯನ್ನು ಸಾಧನದಲ್ಲೇ ಸಂಸ್ಕರಿಸುತ್ತದೆ, ಬರಹವನ್ನು ಗೂಢಲಿಪಿಯಲ್ಲಿ ಉಳಿಸುತ್ತದೆ ಮತ್ತು ಮೂಲ ಧ್ವನಿಯನ್ನು ತಕ್ಷಣ ಅಳಿಸುತ್ತದೆ. ಇದರಿಂದ ಕೆಲವು ಅಪಾಯಗಳು ಕಡಿಮೆಯಾಗುತ್ತವೆ; ಆದರೆ ಮಾತಿನ ದಾಖಲೆ ಉಳಿಯುವುದೇ ಇಲ್ಲ ಎಂದಲ್ಲ.', ['ಸಾಧನದಲ್ಲೇ ಸಂಸ್ಕರಣೆ', 'ಗೂಢಲಿಪಿಯ ಬರಹ', 'ಮೂಲ ಧ್ವನಿ ಅಳಿಸಲಾಗಿದೆ']],
      ['ನಡಿಗೆಯಲ್ಲಿ ಅಪರಿಚಿತರ ಮಾತೂ ಸೆರೆಯಾಯಿತು', 'ನಡೆಯುವಾಗ ಹತ್ತಿರದಲ್ಲಿದ್ದ ಅಪರಿಚಿತರು ಮಕ್ಕಳ ಆರೈಕೆಯ ಬಗ್ಗೆ ಮಾತನಾಡುತ್ತಿದ್ದರು. ಸಿಲ್ಬರ್ಲಿಂಗ್ ಅದನ್ನು ಗಮನಿಸದಿದ್ದರೂ, ಬೀ ಮಾತನ್ನು ಬರಹಕ್ಕೆ ಇಳಿಸಿತು. ಅನುಮತಿ ಕೇಳಿ ಎಂದು ಆ್ಯಪ್ ನೆನಪಿಸುತ್ತದೆ; ಆದರೆ ಸಾರ್ವಜನಿಕ ಸ್ಥಳದಲ್ಲಿ ಸಾಧನ ಚಾಲನೆಯಲ್ಲಿದ್ದರೆ ಸುತ್ತಲಿನ ಜನರಿಗೆ ಒಪ್ಪುವ ಅಥವಾ ನಿರಾಕರಿಸುವ ಅವಕಾಶ ಸಿಗದೇ ಹೋಗಬಹುದು.', ['ಬಳಕೆದಾರರ ಸುತ್ತಮುತ್ತ', 'ಅಪರಿಚಿತರ ಧ್ವನಿ']],
      ['ಒಂದು ಅನುಮತಿ, ಅನಿರೀಕ್ಷಿತ ನೆನಪಿನ ಸೂಚನೆ', 'ಇತ್ತೀಚೆಗೆ ಖರೀದಿಸಿದ ವಸ್ತುವನ್ನು ಇಟ್ಟುಕೊಳ್ಳಬೇಕೋ ಬೇಡವೋ ಎಂದು ನಿರ್ಧರಿಸಲು ಬೀ ನೆನಪಿಸಿತು. ಆ ಸೂಚನೆಯಿಂದ, ಆರಂಭಿಕ ಸೆಟಪ್‌ನಲ್ಲಿ ಆ್ಯಪ್‌ಗೆ ಫೋನ್‌ನ ಫೋಟೋಗಳನ್ನು ನೋಡಲು ಅನುಮತಿ ನೀಡಿದ್ದನ್ನು ಸಿಲ್ಬರ್ಲಿಂಗ್ ಅರಿತುಕೊಂಡರು.', ['ಫೋಟೋಗಳಿಗೆ ಪ್ರವೇಶ', 'ಇಟ್ಟುಕೊಳ್ಳಬೇಕೋ, ಹಿಂದಿರುಗಿಸಬೇಕೋ?']],
      ['ತಮಾಷೆ ಗೊತ್ತಾಯಿತು, ವ್ಯಕ್ತಿಗಳು ಅದಲುಬದಲಾದರು', 'ಹಣ ಕಳಿಸಲು ಸಹೋದರ ಕೇಳಿದ್ದು ತಮಾಷೆ ಎಂದು ಬೀ ಸರಿಯಾಗಿ ಗುರುತಿಸಿತು. ಆದರೆ ಮತ್ತೊಂದು ಕರೆಯಲ್ಲಿ ಒಬ್ಬ ಸ್ನೇಹಿತೆಯ ಮಾತನ್ನು ಇನ್ನೊಬ್ಬಳಿಗೆ ಸೇರಿಸಿ, ಇಬ್ಬರ ನಿಜವಾದ ವಿವರಗಳನ್ನು ಬೆರೆಸಿ ತಪ್ಪಾದ ವ್ಯಕ್ತಿಚಿತ್ರವನ್ನು ಸೃಷ್ಟಿಸಿತು.', ['ಮೊದಲ ಸ್ನೇಹಿತೆ', 'ಎರಡನೇ ಸ್ನೇಹಿತೆ', 'ತಪ್ಪಾದ ಜೋಡಣೆ']],
      ['ಟಿಪ್ಪಣಿಯಿಂದ ಊಹೆಯತ್ತ', 'ಬೀ ಹೇಳಿದ ಮಾತನ್ನು ದಾಖಲಿಸುವುದಕ್ಕಷ್ಟೇ ನಿಲ್ಲಲಿಲ್ಲ. ಕೆಲಸ ಮತ್ತು ಸ್ವಂತ ಗುರುತಿನ ಬಗ್ಗೆ ಸಿಲ್ಬರ್ಲಿಂಗ್‌ಗಿದ್ದ ಚಿಂತೆಗಳನ್ನು ಅದು ತನ್ನದೇ ರೀತಿಯಲ್ಲಿ ಅರ್ಥೈಸಿತು. ಇಂಥ ಸೂಕ್ಷ್ಮ ತೀರ್ಮಾನಗಳು ವ್ಯವಸ್ಥೆಯ ಊಹೆಗಳು; ಮಾತುಕತೆಯಿಂದ ದೃಢಪಟ್ಟ ಸತ್ಯಗಳಲ್ಲ.', ['ಹೇಳಿದ ಮಾತು', 'ಬೀ ಮಾಡಿದ ಊಹೆ']],
      ['ಇದು ಅಮೆಜಾನ್‌ಗೆ ಮಾತ್ರ ಸೀಮಿತವಲ್ಲ', 'ಹಿನ್ನೆಲೆಯಲ್ಲಿ ಧ್ವನಿಯನ್ನು ಬಳಸುವ ಸಾಧನಗಳ ಪ್ರವೃತ್ತಿಯ ಭಾಗವಾಗಿ ವರದಿ ಬೀ ಅನ್ನು ನೋಡುತ್ತದೆ. ಮೆಟಾ ತನ್ನ ಎಐ ಕನ್ನಡಕದ ಜೊತೆಗೆ ಮ್ಯೂಸ್ ಸಾಧನವನ್ನು ಬಿಡುಗಡೆ ಮಾಡಿತು. ಆ್ಯಪಲ್ ವಾಚ್‌ಗೆ ಲೈವ್ ರಿವೈಂಡ್ ಮತ್ತು ಸಿರಿ ರೀಕ್ಯಾಪ್ ಸೇರಿಸಿತು; ಗೌಪ್ಯತೆಯ ಚಿಂತೆಯ ಬಗ್ಗೆ ಅಮೆರಿಕದ ಒಂದು ರಾಜ್ಯದ ಅಟಾರ್ನಿ ಜನರಲ್ ಆ್ಯಪಲ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿದರು.', ['ಅಮೆಜಾನ್ ಬೀ', 'ಮೆಟಾ ಮ್ಯೂಸ್', 'ಆ್ಯಪಲ್ ವಾಚ್']],
      ['ಧರಿಸಿದವರಿಗೆ ಅನುಕೂಲ. ಉಳಿದವರಿಗೆ ಆಯ್ಕೆ ಇದೆಯೇ?', 'ವಿಷಯಗಳನ್ನು ನೆನಪಿಟ್ಟುಕೊಳ್ಳುವ ಸಾಧನ ಉಪಯುಕ್ತವಾಗಬಹುದು. ಆದರೆ ಪರೀಕ್ಷೆ ಅದರ ಬೆಲೆಯನ್ನೂ ತೋರಿಸಿತು: ಸುತ್ತಲಿನವರಿಗೆ ಧ್ವನಿ ದಾಖಲಾಗುತ್ತಿರುವುದು ಗೊತ್ತಾಗದೇ ಇರಬಹುದು, ಅವರ ಒಪ್ಪಿಗೆಯೂ ಇಲ್ಲದಿರಬಹುದು. ಆದರೂ ಅವರ ಬಗ್ಗೆ ತಪ್ಪಾದ ಅಥವಾ ಸೂಕ್ಷ್ಮ ಮಾಹಿತಿ ದಾಖಲಾಗಿ ಉಳಿಯಬಹುದು.', ['ಧರಿಸಿದವರಿಗೆ ಅನುಕೂಲ', 'ಇತರರ ಒಪ್ಪಿಗೆ']]
    ]
  }
};

const demoVoices = {
  comic: {
    en: ['Pocket-sized, barely visible', 'Small talk, meet the to-do list', 'Poof goes the audio. Not the words.', 'The recorder brought strangers along', 'The photo roll joined the conversation', 'A joke landed. The name tags didn’t.', 'When your notes start reading you', 'The pocket listener has company', 'Great memory. Whose permission?'],
    de: ['Taschenformat, fast unsichtbar', 'Kleine Plauderei, große Aufgabenliste', 'Der Ton ist weg. Die Worte nicht.', 'Beim Spaziergang hörte Bee bei Fremden mit', 'Die Fotos redeten plötzlich mit', 'Die Pointe saß, die Namensschilder nicht', 'Wenn die Notizen dich analysieren', 'Der kleine Zuhörer bekommt Gesellschaft', 'Gutes Gedächtnis. Wessen Erlaubnis?'],
    kn: ['ಜೇಬಿನ ಗಾತ್ರ, ಗಮನಕ್ಕೆ ಬಾರದ ಸಾಧನ', 'ಹರಟೆಯಿಂದ ಕೆಲಸಗಳ ಪಟ್ಟಿ', 'ಧ್ವನಿ ಮಾಯವಾಯಿತು, ಮಾತು ಉಳಿಯಿತು', 'ನಡಿಗೆಯಲ್ಲಿ ಅಪರಿಚಿತರ ಧ್ವನಿಯೂ ಸೇರಿತು', 'ಫೋಟೋಗಳೂ ಮಾತಿಗೆ ಸೇರಿದವು', 'ತಮಾಷೆ ಹಿಡಿಯಿತು, ಹೆಸರಿನಲ್ಲಿ ಎಡವಿತು', 'ಟಿಪ್ಪಣಿಗಳೇ ನಿಮ್ಮನ್ನು ಅರ್ಥೈಸಲು ಶುರು ಮಾಡಿದರೆ', 'ಜೇಬಿನ ಕೇಳುಗ ಈಗ ಒಬ್ಬನೇ ಅಲ್ಲ', 'ನೆನಪು ಚೆನ್ನಾಗಿದೆ. ಆದರೆ ಅನುಮತಿ ಯಾರದ್ದು?']
  },
  blueprint: {
    en: ['Test conditions and recording indicator', 'Inputs, outputs, and the advertised benefit', 'Audio deletion and transcript retention', 'Incidental capture and bystander consent', 'Photo access and an unexpected reminder', 'Sarcasm detection and speaker attribution', 'Observed statements versus system inferences', 'Background audio across three companies', 'The convenience–consent trade-off'],
    de: ['Testbedingungen und Aufnahmeanzeige', 'Eingaben, Ausgaben und versprochener Nutzen', 'Tonlöschung und Aufbewahrung des Transkripts', 'Zufallsaufnahme und Einwilligung Dritter', 'Fotozugriff und unerwartete Erinnerung', 'Sarkasmuserkennung und Sprecherzuordnung', 'Beobachtete Aussagen und Systemdeutungen', 'Hintergrund-Audio bei drei Unternehmen', 'Der Konflikt zwischen Komfort und Einwilligung'],
    kn: ['ಪರೀಕ್ಷೆಯ ಪರಿಸ್ಥಿತಿ ಮತ್ತು ದಾಖಲೆಯ ಸೂಚಕ', 'ಮಾತಿನಿಂದ ಸಿಗುವ ಮಾಹಿತಿ ಮತ್ತು ಹೇಳಲಾದ ಅನುಕೂಲ', 'ಧ್ವನಿ ಅಳಿಸುವುದು ಮತ್ತು ಬರಹ ಉಳಿಸುವುದು', 'ಅನುದ್ದೇಶಿತ ದಾಖಲೆ ಮತ್ತು ಸುತ್ತಲಿನವರ ಒಪ್ಪಿಗೆ', 'ಫೋಟೋ ಪ್ರವೇಶ ಮತ್ತು ಅನಿರೀಕ್ಷಿತ ಸೂಚನೆ', 'ತಮಾಷೆಯ ಗುರುತಿಸುವಿಕೆ ಮತ್ತು ಮಾತಿನ ಜೋಡಣೆ', 'ಹೇಳಿದ ಮಾತು ಮತ್ತು ವ್ಯವಸ್ಥೆಯ ಊಹೆ', 'ಮೂರು ಕಂಪನಿಗಳ ಹಿನ್ನೆಲೆ ಧ್ವನಿ ಸೌಲಭ್ಯಗಳು', 'ಅನುಕೂಲ ಮತ್ತು ಒಪ್ಪಿಗೆಯ ನಡುವಿನ ಸಂಘರ್ಷ']
  }
};

export function demoDeck(language, tone) {
  const { title, cards } = editions[language];
  return {
    title,
    languageTag: language,
    theme: tone === 'auto' ? 'field' : tone,
    cards: cards.map(([heading, copy, labels], index) => ({
      heading: demoVoices[tone]?.[language][index] ?? heading,
      copy,
      labels,
      scene: scenes[index]
    }))
  };
}
