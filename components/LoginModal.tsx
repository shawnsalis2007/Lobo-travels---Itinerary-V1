'use client';

import React, { useEffect, useId, useState } from 'react';
import { Lock, Mail, Shield, AlertCircle, X, KeyRound, RefreshCw } from 'lucide-react';
import { User, Brand } from '@/types';
import LoadingIndicator from './LoadingIndicator';

interface LoginModalProps {
  isOpen: boolean;
  canClose?: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User, brand: Brand) => void;
}

export default function LoginModal({ isOpen, canClose = true, onClose, onLoginSuccess }: LoginModalProps) {
  const uid = useId();
  const headingId = `${uid}-heading`;
  const emailId = `${uid}-email`;
  const passwordId = `${uid}-password`;
  const newPasswordId = `${uid}-new-password`;
  const confirmPasswordId = `${uid}-confirm-password`;
  const HeadingTag = canClose ? 'h2' : 'h1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forced password change state
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [authenticatedUser, setAuthenticatedUser] = useState<User | null>(null);
  const [authenticatedBrand, setAuthenticatedBrand] = useState<Brand | null>(null);

  useEffect(() => {
    if (!isOpen || !canClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, canClose, onClose]);

  if (!isOpen) return null;

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        setError(data.error || 'Authentication failed. Please check credentials.');
        setLoading(false);
        return;
      }

      const user = data.user as User;
      const brand = data.brand as Brand;

      if (user.mustChangePassword) {
        setAuthenticatedUser(user);
        setAuthenticatedBrand(brand);
        setMustChangePassword(true);
        setLoading(false);
        return;
      }

      onLoginSuccess(user, brand);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Network error during login.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setChangingPassword(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to update password.');
        setChangingPassword(false);
        return;
      }

      if (authenticatedUser && authenticatedBrand) {
        onLoginSuccess({ ...authenticatedUser, mustChangePassword: false }, authenticatedBrand);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div
        role={canClose ? 'dialog' : undefined}
        aria-modal={canClose ? true : undefined}
        aria-labelledby={headingId}
        className="relative w-full max-w-md bg-[#151521] border border-[#26214F] text-white rounded-2xl shadow-2xl p-6 overflow-hidden"
      >
        {/* Centered Loading Overlay */}
        {(loading || changingPassword) && (
          <div className="absolute inset-0 bg-[#151521]/85 backdrop-blur-sm z-30 flex items-center justify-center p-4">
            <LoadingIndicator
              size="md"
              variant="dark"
              message={changingPassword ? 'Updating Password...' : 'Authenticating...'}
              subtext="Verifying credentials and security session tokens..."
            />
          </div>
        )}
        
        {/* Close Button */}
        {canClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="absolute top-4 right-4 p-1.5 rounded-lg text-[#A8AAB3] hover:text-white hover:bg-white/10 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#151521]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        {/* Modal Header */}
        <div className="text-center mb-6">
          <div className="mx-auto w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-3">
            {mustChangePassword ? (
              <KeyRound className="w-6 h-6 text-amber-400" aria-hidden="true" />
            ) : (
              <Shield className="w-6 h-6 text-amber-400" aria-hidden="true" />
            )}
          </div>
          <HeadingTag id={headingId} className="text-xl font-bold tracking-tight text-white">
            {mustChangePassword ? 'Set New Password' : 'Staff & Operator Login'}
          </HeadingTag>
          <p className="text-xs text-[#A8AAB3] mt-1">
            {mustChangePassword 
              ? 'Your account requires you to set a secure new password.' 
              : 'Sign in to access your itineraries, operational fleet, and white-label tools.'}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-4 p-3 rounded-lg bg-red-950/60 border border-red-800/80 text-red-200 text-xs flex items-start gap-2 animate-shake"
          >
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Password Change Form */}
        {mustChangePassword ? (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor={newPasswordId} className="block text-xs font-medium text-slate-300 mb-1">
                New Password (min 8 chars)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A8AAB3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id={newPasswordId}
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new secure password"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#26214F]/60 border border-[#26214F] rounded-lg text-white placeholder-[#A8AAB3] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus:border-amber-300"
                />
              </div>
            </div>

            <div>
              <label htmlFor={confirmPasswordId} className="block text-xs font-medium text-slate-300 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A8AAB3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id={confirmPasswordId}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#26214F]/60 border border-[#26214F] rounded-lg text-white placeholder-[#A8AAB3] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus:border-amber-300"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={changingPassword}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-semibold text-sm shadow hover:from-amber-300 hover:to-amber-400 transition disabled:opacity-50 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#151521]"
            >
              {changingPassword && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {changingPassword ? 'Saving Password...' : 'Save & Continue'}
            </button>
          </form>
        ) : (
          /* Normal Login Form */
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor={emailId} className="block text-xs font-medium text-slate-300 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#A8AAB3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id={emailId}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#26214F]/60 border border-[#26214F] rounded-lg text-white placeholder-[#A8AAB3] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus:border-amber-300"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={passwordId} className="block text-xs font-medium text-slate-300">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A8AAB3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id={passwordId}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#26214F]/60 border border-[#26214F] rounded-lg text-white placeholder-[#A8AAB3] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus:border-amber-300"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-semibold text-sm shadow hover:from-amber-300 hover:to-amber-400 transition disabled:opacity-50 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#151521]"
            >
              {loading && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
