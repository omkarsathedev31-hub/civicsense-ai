import { Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Field, Notice, Select } from './ui.jsx';

const LANGS = [['en-IN', 'English'], ['hi-IN', 'हिन्दी (Hindi)'], ['mr-IN', 'मराठी (Marathi)']];
const ERRORS = {
  'not-allowed': 'Microphone permission was refused. Allow it in the browser, or type the description.', 'service-not-allowed': 'Speech recognition is blocked in this browser.',
  'no-speech': 'No speech was heard. Please try again.', 'audio-capture': 'No microphone was found.', network: 'Speech recognition needs an internet connection.', 'language-not-supported': 'This browser does not support the chosen language.',
};

/** Browser speech recognition. The text reaches the form only after the citizen has checked it. */
export default function VoiceInput({ onAccept }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const [lang, setLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const ref = useRef(null);
  useEffect(() => () => ref.current?.abort(), []);

  if (!Recognition) return <Notice tone="warn">Voice input is not available in this browser. Use Google Chrome or Microsoft Edge, or type the description.</Notice>;

  const start = () => {
    const r = new Recognition();
    Object.assign(r, { lang, continuous: true, interimResults: true });
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const said = e.results[i][0].transcript;
        if (e.results[i].isFinal) setText((t) => `${t} ${said}`.trim()); else live += said;
      }
      setInterim(live);
    };
    r.onerror = (e) => { if (e.error !== 'aborted') setError(ERRORS[e.error] ?? 'Speech recognition stopped unexpectedly.'); };
    r.onend = () => { setListening(false); setInterim(''); };
    setError(null);
    ref.current = r;
    try { r.start(); setListening(true); } catch { setError('The microphone could not be started. Please try again.'); }
  };
  return (
    <div className="rounded-lg border border-line bg-page p-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Speak in" className="min-w-44">{(p) => <Select {...p} options={LANGS} value={lang} disabled={listening} onChange={(e) => setLang(e.target.value)} />}</Field>
        {listening ? <Button variant="danger" icon={Square} onClick={() => ref.current.stop()}>Stop</Button> : <Button variant="secondary" icon={Mic} onClick={start}>{text ? 'Continue speaking' : 'Start speaking'}</Button>}
        <span aria-live="polite" className="pb-2 text-sm font-semibold text-danger">{listening && 'Listening…'}</span>
      </div>
      {interim && <p className="mt-3 text-sm italic text-muted">{interim}</p>}
      {error && <Notice tone="warn" className="mt-3">{error}</Notice>}
      {text && (
        <div className="mt-3">
          <Field label="Check the text and correct any mistakes">{(p) => <textarea {...p} rows={3} lang={lang.slice(0, 2)} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
          <div className="mt-2 flex gap-2"><Button disabled={listening || !text.trim()} onClick={() => { onAccept(text.trim()); setText(''); }}>Add to the description</Button><Button variant="ghost" disabled={listening} onClick={() => setText('')}>Discard</Button></div>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Your browser turns speech into text and may send the audio to its own speech service (for example, Google for Chrome). CivicSense does not store the audio.</p>
    </div>
  );
}
