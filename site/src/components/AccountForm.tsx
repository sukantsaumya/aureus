import { useEffect, useState } from 'react';
import { backend } from '../lib/account';
import type { Lang } from '../lib/i18n';
import { Field, Notice, Segmented } from './ui';

type Mode = 'in' | 'up' | 'forgot' | 'reset';
const MIN = 10; // amplify.jsonc, backend.auth

/** Sign in, create an account, or set a new password from the emailed link (?token=). */
export default function AccountForm({ lang, onIn }: { lang: Lang; onIn: (email: string) => Promise<void> }) {
  const say = (en: string, h: string) => (lang === 'hi' ? h : en);
  const [mode, setMode] = useState<Mode>('up');
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = q.get('token');
    if (t) { setToken(t); setMode('reset'); }
    else if (q.has('confirmed')) { setMode('in'); setDone(say('Your email is confirmed. Sign in to save your list.', 'आपका ईमेल पक्का हो गया। सूची सेव करने के लिए साइन इन करें।')); }
    else return;
    document.getElementById('pf-account')?.scrollIntoView();
    q.delete('confirmed');
    q.delete('token'); // a one-time key: keep it out of the address, history and shared links
    history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
  }, []);

  const go = (m: Mode) => { setMode(m); setTried(false); setProblem(''); setDone(''); };
  const badEmail = mode !== 'reset' && !/^\S+@\S+\.\S+$/.test(email);
  const badPassword = mode !== 'forgot' && (mode === 'in' ? !password : password.length < MIN);
  const page = () => location.origin + location.pathname;

  const explain = (code?: string, status?: number) => {
    switch (code) {
      case 'INVALID_EMAIL_OR_PASSWORD': return say('That email and password don’t match. Try again, or set a new password.', 'ईमेल और पासवर्ड मेल नहीं खाते। फिर कोशिश करें, या नया पासवर्ड बनाएँ।');
      case 'EMAIL_NOT_VERIFIED': return say('Your email isn’t confirmed yet. We’ve sent the link again: open it, then sign in.', 'आपका ईमेल अभी पक्का नहीं हुआ। हमने लिंक फिर भेजा है: उसे खोलें, फिर साइन इन करें।');
      case 'INVALID_TOKEN': return say('That link has expired or was already used. Ask for a new one.', 'यह लिंक पुराना हो गया या इस्तेमाल हो चुका है। नया लिंक मँगाएँ।');
      case 'over_request_rate_limit': return say('Too many tries. Wait a minute, then try again.', 'बहुत ज़्यादा कोशिशें हुईं। एक मिनट रुककर फिर कोशिश करें।');
    }
    return status === 0
      ? say('We can’t reach the accounts service. Check your connection and try again.', 'खाता सेवा तक नहीं पहुँच पा रहे। कनेक्शन देखकर फिर कोशिश करें।')
      : say('That didn’t work. Try again in a minute.', 'यह नहीं हुआ। एक मिनट बाद फिर कोशिश करें।');
  };

  const submit = async () => {
    setTried(true); setProblem('');
    if (badEmail || badPassword) return;
    setBusy(true);
    const auth = backend().auth;
    try {
      if (mode === 'up') {
        const { error } = await auth.signUp.email({ email, password, name: 'Reader', callbackURL: `${page()}?confirmed=1` });
        if (error) setProblem(explain(error.code, error.status));
        else setDone(say(`Check ${email} for a link to confirm your address. Open it on this device and sign in, and your list will be saved.`, `${email} पर आया लिंक खोलकर पता पक्का करें। इसी डिवाइस पर लिंक खोलकर साइन इन करें, आपकी सूची सेव हो जाएगी।`));
      } else if (mode === 'in') {
        const { error } = await auth.signIn.email({ email, password });
        if (error) setProblem(explain(error.code, error.status));
        else await onIn(email);
      } else if (mode === 'forgot') {
        const { error } = await auth.requestPasswordReset({ email, redirectTo: page() });
        if (error) setProblem(explain(error.code, error.status));
        else setDone(say(`If ${email} has an account, a link to set a new password is on its way.`, `अगर ${email} का खाता है, तो नया पासवर्ड बनाने का लिंक भेज दिया गया है।`));
      } else {
        const { error } = await auth.resetPassword({ token, newPassword: password });
        if (error) setProblem(explain(error.code, error.status));
        else { go('in'); setPassword(''); setDone(say('Your new password is set. Sign in with it.', 'नया पासवर्ड बन गया। उससे साइन इन करें।')); }
      }
    } catch { setProblem(explain()); }
    setBusy(false);
  };

  const label = { up: say('Create account', 'खाता बनाएँ'), in: say('Sign in', 'साइन इन करें'), forgot: say('Email me a link', 'लिंक ईमेल करें'), reset: say('Set new password', 'नया पासवर्ड रखें') }[mode];
  return (
    <form className="card pf-form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {(mode === 'up' || mode === 'in') && <Segmented hideLabel label={say('Account', 'खाता')} value={mode} onChange={go} options={[{ value: 'up', label: say('New here', 'नया खाता') }, { value: 'in', label: say('I have an account', 'मेरा खाता है') }]} />}
      <div aria-live="polite">{done && <Notice>{done}</Notice>}</div>
      {mode !== 'reset' && (
        <Field label={say('Email', 'ईमेल')} error={tried && badEmail ? say('Enter an address such as name@example.com.', 'name@example.com जैसा पता भरें।') : undefined}>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
        </Field>
      )}
      {mode !== 'forgot' && (
        <Field label={mode === 'reset' ? say('New password', 'नया पासवर्ड') : say('Password', 'पासवर्ड')} hint={mode === 'in' ? undefined : say(`At least ${MIN} characters`, `कम से कम ${MIN} अक्षर`)}
          error={tried && badPassword ? (mode === 'in' ? say('Enter your password.', 'अपना पासवर्ड भरें।') : say(`Use at least ${MIN} characters.`, `कम से कम ${MIN} अक्षर रखें।`)) : undefined}>
          <input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      )}
      {problem && <p className="error" role="alert">{problem}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{label}</button>
      {mode === 'in' && <button type="button" className="link-button" onClick={() => go('forgot')}>{say('I forgot my password', 'पासवर्ड भूल गए')}</button>}
      {(mode === 'forgot' || mode === 'reset') && <button type="button" className="link-button" onClick={() => go('in')}>{say('Back to sign in', 'साइन इन पर वापस')}</button>}
    </form>
  );
}
