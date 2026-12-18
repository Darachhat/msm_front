import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLang } from '@/app/LangContext';
import TelegramIcon from '@/components/brand/TelegramIcon';
import { errMsg } from '@/lib/api';
import { useAuth } from './AuthContext';

export default function TelegramCallback() {
  const { tr } = useLang();
  const { loginWithTelegramSso } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState('');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const oauthErr = params.get('error');
    const code = params.get('code');
    const state = params.get('state');

    if (oauthErr) {
      setError(
        params.get('error_description') ||
          tr('ការអនុញ្ញាត Telegram ត្រូវបានបោះបង់។', 'Telegram authorization was cancelled.'),
      );
      return;
    }

    if (!code || !state) {
      setError(tr('ទិន្នន័យតំណភ្ជាប់ Telegram SSO មិនគ្រប់គ្រាន់។', 'Invalid Telegram SSO callback parameters.'));
      return;
    }

    loginWithTelegramSso(code, state)
      .then(() => {
        navigate('/', { replace: true });
      })
      .catch((err) => {
        setError(errMsg(err));
      });
  }, [params, loginWithTelegramSso, navigate, tr]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f2f4f7] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center">
          <TelegramIcon className="h-12 w-12" />
        </div>
        {!error ? (
          <>
            <h1 className="text-base font-semibold text-slate-900">
              {tr('កំពុងផ្ទៀងផ្ទាត់គណនី Telegram...', 'Signing in with Telegram...')}
            </h1>
            <p className="mt-1.5 text-xs text-slate-500">
              {tr('សូមរង់ចាំមួយភ្លែត កំពុងភ្ជាប់ចូលប្រព័ន្ធ។', 'Please wait while we verify your Telegram account.')}
            </p>
            <div className="mt-5 flex justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#229ED9] border-t-transparent" />
            </div>
          </>
        ) : (
          <>
            <h1 className="text-base font-semibold text-slate-900">
              {tr('មិនអាចចូលប្រព័ន្ធតាម Telegram បានទេ', 'Telegram Sign-In Failed')}
            </h1>
            <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
            <Link to="/login" className="btn-primary mt-5 inline-flex w-full justify-center">
              {tr('ត្រឡប់ទៅទំព័រចូលប្រព័ន្ធ', 'Back to Sign In')}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
