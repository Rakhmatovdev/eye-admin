import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  User as UserIcon,
  Mail,
  BadgeCheck,
  ShieldCheck,
  ShieldOff,
  KeyRound,
  Copy,
  Check,
  Lock,
  Monitor,
  LogOut,
  Trash2,
} from 'lucide-react';
import axios from 'axios';
import { authApi, mfaApi, sessionsApi, type MFAEnrollment, type Session } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { useT } from '../hooks/useT';

function apiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.error?.message || err.message || fallback;
  }
  return fallback;
}

// Small "select-all on click" text block for the enrollment secret / otpauth
// URL — no QR/clipboard library, just a monospace box the admin can copy
// from manually (or via the native Clipboard API on click).
function SelectableField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const t = useT();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard API unavailable — selection still works */
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xxs font-semibold text-[var(--chrome-text-500)] uppercase tracking-wider">{label}</label>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-xxs text-[var(--chrome-text-500)] hover:text-blue-400 transition-all"
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>
      <div
        onClick={(e) => {
          const range = document.createRange();
          range.selectNodeContents(e.currentTarget);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        }}
        className="w-full px-3 py-2.5 bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl text-xs text-blue-300 font-mono break-all cursor-text select-all"
      >
        {value}
      </div>
    </div>
  );
}

function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder="000000"
      className="inp tracking-[0.5em] text-center font-mono"
    />
  );
}

function SessionsCard() {
  const t = useT();
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const sessionsQ = useQuery({ queryKey: ['auth', 'sessions'], queryFn: sessionsApi.list });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });

  const revokeM = useMutation({
    mutationFn: (id: string) => sessionsApi.revoke(id),
    onSuccess: () => { setError(''); setNotice(''); invalidate(); },
    onError: (err) => setError(apiErrorMessage(err, t('settings.sessionsRevokeError'))),
  });

  const revokeOthersM = useMutation({
    mutationFn: () => sessionsApi.revokeOthers(),
    onSuccess: (count) => { setError(''); setNotice(`${count} ${t('settings.sessionsRevokedSuccess')}`); invalidate(); },
    onError: (err) => setError(apiErrorMessage(err, t('settings.sessionsRevokeError'))),
  });

  const sessions = sessionsQ.data ?? [];
  const hasOtherSessions = sessions.some((s) => !s.isCurrent);

  const revoke = (s: Session) => {
    if (confirm(t('settings.sessionsRevokeConfirm'))) revokeM.mutate(s.id);
  };
  const revokeOthers = () => {
    if (confirm(t('settings.sessionsRevokeOthersConfirm'))) revokeOthersM.mutate();
  };

  return (
    <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-sm font-bold text-[var(--chrome-text-200)] uppercase tracking-wider flex items-center gap-2">
          <Monitor size={16} className="text-blue-400" /> {t('settings.sessionsTitle')}
        </h2>
        <button
          onClick={revokeOthers}
          disabled={!hasOtherSessions || revokeOthersM.isPending}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[var(--accent-red-soft)] border border-red-500/20 hover:bg-red-500/10 rounded-lg text-xxs font-bold disabled:opacity-40 transition-all"
        >
          <LogOut size={12} /> {t('settings.sessionsRevokeOthers')}
        </button>
      </div>

      <p className="text-xs text-[var(--chrome-text-500)]">{t('settings.sessionsHint')}</p>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-[var(--accent-red-soft)] px-4 py-2.5 rounded-lg text-xs font-semibold">
          {error}
        </div>
      )}
      {notice && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-2.5 rounded-lg text-xs font-semibold">
          {notice}
        </div>
      )}

      {sessionsQ.isError ? (
        <p className="text-xs text-[var(--accent-red-soft)]">{t('settings.sessionsLoadError')}</p>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] border border-[color-mix(in_srgb,var(--chrome-border-800)_40%,transparent)] rounded-xl px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--chrome-text-200)] font-medium">{s.deviceLabel}</span>
                  {s.isCurrent && (
                    <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {t('settings.sessionsCurrentBadge')}
                    </span>
                  )}
                </div>
                <p className="text-xxs text-[var(--chrome-text-500)] mt-0.5">
                  {t('settings.sessionsIpPrefix')} {s.ip} · {t('settings.sessionsLastActivePrefix')} {new Date(s.lastUsedAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => revoke(s)}
                disabled={s.isCurrent || revokeM.isPending}
                title={t('settings.sessionsRevoke')}
                className="p-2 rounded-lg text-[var(--accent-red-soft)] hover:bg-red-500/10 disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const Settings: React.FC = () => {
  const t = useT();
  const navigate = useNavigate();
  const storedUser = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const logout = useAuthStore((s) => s.logout);
  const queryClient = useQueryClient();

  const meQ = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authApi.getProfile,
    initialData: storedUser ?? undefined,
  });

  const mfaEnabled = !!meQ.data?.mfaEnabled;

  const [enrollment, setEnrollment] = useState<MFAEnrollment | null>(null);
  const [otp, setOtp] = useState('');
  const [mfaError, setMfaError] = useState('');
  const [mfaSuccess, setMfaSuccess] = useState('');

  const resetMfaFeedback = () => {
    setMfaError('');
    setMfaSuccess('');
  };

  const enrollM = useMutation({
    mutationFn: mfaApi.enroll,
    onMutate: resetMfaFeedback,
    onSuccess: (data) => setEnrollment(data),
    onError: (err) => setMfaError(apiErrorMessage(err, 'Failed to start MFA enrollment.')),
  });

  const verifyM = useMutation({
    mutationFn: (code: string) => mfaApi.verify(code),
    onMutate: resetMfaFeedback,
    onSuccess: () => {
      setMfaSuccess('MFA enabled. You will be asked for a code on your next login.');
      setEnrollment(null);
      setOtp('');
      updateUser({ mfaEnabled: true });
      queryClient.setQueryData(['auth', 'me'], (prev: typeof meQ.data) =>
        prev ? { ...prev, mfaEnabled: true } : prev
      );
    },
    onError: (err) => setMfaError(apiErrorMessage(err, 'Invalid verification code.')),
  });

  const disableM = useMutation({
    mutationFn: (code: string) => mfaApi.disable(code),
    onMutate: resetMfaFeedback,
    onSuccess: () => {
      setMfaSuccess('MFA disabled for your account.');
      setOtp('');
      updateUser({ mfaEnabled: false });
      queryClient.setQueryData(['auth', 'me'], (prev: typeof meQ.data) =>
        prev ? { ...prev, mfaEnabled: false } : prev
      );
    },
    onError: (err) => setMfaError(apiErrorMessage(err, 'Invalid verification code.')),
  });

  // Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);

  const changePasswordM = useMutation({
    mutationFn: () => authApi.changePassword(currentPassword, newPassword),
    onMutate: () => setPwError(''),
    onSuccess: () => {
      setPwSuccess(true);
      // Backend revokes the refresh token on password change, but that alone
      // doesn't clear the still-live access_token cookie — call
      // authApi.logout() to actually clear both cookies server-side (they're
      // HttpOnly; client-side logout() can only clear local state) rather
      // than leaving a half-valid session until the cookie expires.
      setTimeout(() => {
        authApi.logout().finally(() => {
          logout();
          navigate('/login');
        });
      }, 1800);
    },
    onError: (err) => setPwError(apiErrorMessage(err, 'Failed to change password.')),
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)]">{t('settings.title')}</h1>
        <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('settings.subtitle')}</p>
      </div>

      {/* Account */}
      <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-4">
        <h2 className="text-sm font-bold text-[var(--chrome-text-200)] uppercase tracking-wider flex items-center gap-2">
          <UserIcon size={16} className="text-blue-400" /> {t('settings.account')}
        </h2>
        {meQ.isLoading ? (
          <p className="text-xs text-[var(--chrome-text-500)]">{t('common.loading')}</p>
        ) : meQ.data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] p-4 border border-[color-mix(in_srgb,var(--chrome-border-800)_40%,transparent)] rounded-xl">
            <div className="flex items-center gap-2 text-[var(--chrome-text-400)]">
              <UserIcon size={12} className="text-[var(--chrome-text-600)]" />
              <span>{t('settings.name')}: <span className="text-[var(--chrome-text-200)] font-medium">{meQ.data.name}</span></span>
            </div>
            <div className="flex items-center gap-2 text-[var(--chrome-text-400)]">
              <Mail size={12} className="text-[var(--chrome-text-600)]" />
              <span>{t('settings.email')}: <span className="text-[var(--chrome-text-200)] font-medium">{meQ.data.email}</span></span>
            </div>
            <div className="flex items-center gap-2 text-[var(--chrome-text-400)]">
              <BadgeCheck size={12} className="text-[var(--chrome-text-600)]" />
              <span>{t('settings.role')}: <span className="text-[var(--chrome-text-200)] font-medium capitalize">{meQ.data.role}</span></span>
            </div>
            <div className="flex items-center gap-2 text-[var(--chrome-text-400)]">
              <ShieldCheck size={12} className="text-[var(--chrome-text-600)]" />
              <span>{t('settings.clearance')}: <span className="text-[var(--chrome-text-200)] font-medium">{meQ.data.clearance}</span></span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--accent-red-soft)]">{t('common.error')}</p>
        )}
      </div>

      {/* MFA */}
      <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--chrome-text-200)] uppercase tracking-wider flex items-center gap-2">
            <KeyRound size={16} className="text-blue-400" /> {t('settings.mfa')}
          </h2>
          <span
            className={`inline-flex items-center gap-1 text-xxs font-bold px-2.5 py-0.5 rounded-full border ${
              mfaEnabled
                ? 'bg-green-500/10 text-green-400 border-green-500/20'
                : 'bg-[color-mix(in_srgb,var(--chrome-bg-500)_10%,transparent)] text-[var(--chrome-text-400)] border-[color-mix(in_srgb,var(--chrome-border-500)_20%,transparent)]'
            }`}
          >
            {mfaEnabled ? <ShieldCheck size={10} /> : <ShieldOff size={10} />}
            {mfaEnabled ? t('settings.mfaEnabled') : t('settings.mfaDisabled')}
          </span>
        </div>

        {mfaError && (
          <div className="bg-red-500/10 border border-red-500/20 text-[var(--accent-red-soft)] px-4 py-2.5 rounded-lg text-xs font-semibold">
            {mfaError}
          </div>
        )}
        {mfaSuccess && (
          <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-2.5 rounded-lg text-xs font-semibold">
            {mfaSuccess}
          </div>
        )}

        {mfaEnabled ? (
          <div className="space-y-3">
            <p className="text-xs text-[var(--chrome-text-500)]">{t('settings.mfaDisableDesc')}</p>
            <div className="max-w-[200px]">
              <OtpInput value={otp} onChange={setOtp} />
            </div>
            <button
              onClick={() => disableM.mutate(otp)}
              disabled={otp.length !== 6 || disableM.isPending}
              className="px-4 py-2 bg-red-600/80 hover:bg-red-600 text-white rounded-lg text-xs font-bold disabled:opacity-40 transition-all"
            >
              {disableM.isPending ? `${t('common.loading')}` : t('settings.disableMfa')}
            </button>
          </div>
        ) : enrollment ? (
          <div className="space-y-4">
            <p className="text-xs text-[var(--chrome-text-500)]">{t('settings.mfaEnrolledDesc')}</p>
            <SelectableField label={t('settings.secret')} value={enrollment.secret} />
            <SelectableField label={t('settings.otpauthUrl')} value={enrollment.otpauthUrl} />
            <div className="max-w-[200px]">
              <OtpInput value={otp} onChange={setOtp} />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => verifyM.mutate(otp)}
                disabled={otp.length !== 6 || verifyM.isPending}
                className="btn-primary px-4 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-40 transition-all"
              >
                {verifyM.isPending ? t('common.loading') : t('settings.verifyEnable')}
              </button>
              <button
                onClick={() => {
                  setEnrollment(null);
                  setOtp('');
                  resetMfaFeedback();
                }}
                className="px-4 py-2 text-[var(--chrome-text-500)] hover:text-[var(--chrome-text-300)] rounded-lg text-xs font-semibold transition-all"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[var(--chrome-text-500)]">{t('settings.mfaEnableDesc')}</p>
            <button
              onClick={() => enrollM.mutate()}
              disabled={enrollM.isPending}
              className="btn-primary px-4 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-40 transition-all"
            >
              {enrollM.isPending ? t('common.loading') : t('settings.enableMfa')}
            </button>
          </div>
        )}
      </div>

      {/* Active sessions */}
      <SessionsCard />

      {/* Change password */}
      <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-4">
        <h2 className="text-sm font-bold text-[var(--chrome-text-200)] uppercase tracking-wider flex items-center gap-2">
          <Lock size={16} className="text-blue-400" /> {t('settings.changePassword')}
        </h2>
        <p className="text-xs text-[var(--chrome-text-500)]">{t('settings.changePasswordDesc')}</p>

        {pwError && (
          <div className="bg-red-500/10 border border-red-500/20 text-[var(--accent-red-soft)] px-4 py-2.5 rounded-lg text-xs font-semibold">
            {pwError}
          </div>
        )}
        {pwSuccess && (
          <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-2.5 rounded-lg text-xs font-semibold">
            {t('settings.changePasswordSuccess')}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            changePasswordM.mutate();
          }}
          className="space-y-3 max-w-sm"
        >
          <div>
            <label htmlFor="settings-current-password" className="block text-xxs font-semibold text-[var(--chrome-text-500)] uppercase tracking-wider mb-1.5">
              {t('settings.currentPassword')}
            </label>
            <input
              id="settings-current-password"
              type="password"
              autoComplete="current-password"
              className="inp"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              disabled={pwSuccess}
            />
          </div>
          <div>
            <label htmlFor="settings-new-password" className="block text-xxs font-semibold text-[var(--chrome-text-500)] uppercase tracking-wider mb-1.5">
              {t('settings.newPassword')}
            </label>
            <input
              id="settings-new-password"
              type="password"
              autoComplete="new-password"
              className="inp"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
              disabled={pwSuccess}
            />
          </div>
          <button
            type="submit"
            disabled={changePasswordM.isPending || pwSuccess || !currentPassword || newPassword.length < 8}
            className="btn-primary px-4 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-40 transition-all"
          >
            {changePasswordM.isPending ? t('common.loading') : t('settings.changePasswordSubmit')}
          </button>
        </form>
      </div>
    </div>
  );
};
