import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Lock, ShieldCheck, AlertCircle, Building2, Eye, EyeOff, ChevronLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const oobCode = searchParams.get('oobCode');

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'loading', message: string } | null>(null);

  useEffect(() => {
    if (!oobCode) {
      setStatus({ type: 'error', message: 'Invalid or missing security token. Please request a new reset signal.' });
      return;
    }

    const verifyCode = async () => {
      try {
        const userEmail = await verifyPasswordResetCode(auth, oobCode);
        setEmail(userEmail);
      } catch (err: any) {
        setStatus({ type: 'error', message: 'The security token has expired or already been utilized.' });
      }
    };

    verifyCode();
  }, [oobCode]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode || newPassword !== confirmPassword) {
      if (newPassword !== confirmPassword) setStatus({ type: 'error', message: 'Cryptographic parity failure: Passwords do not match.' });
      return;
    }

    if (newPassword.length < 8) {
      setStatus({ type: 'error', message: 'Security Protocol: Password must be at least 8 characters.' });
      return;
    }

    setIsLoading(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus({ type: 'success', message: 'Protocol successfully updated. Your new security sequence is now active.' });
      setTimeout(() => navigate('/login'), 3000);
    } catch (err: any) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 relative overflow-hidden">
      <div className="absolute top-0 -left-4 w-72 h-72 bg-brand/5 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
      <div className="absolute top-0 -right-4 w-72 h-72 bg-accent/5 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100 p-10 space-y-8 relative z-10"
      >
        <div className="space-y-6">
          <button 
            onClick={() => navigate('/login')}
            className="flex items-center space-x-2 text-slate-400 hover:text-brand transition-colors"
          >
            <ChevronLeft size={20} />
            <span className="text-[10px] font-black uppercase tracking-widest">Return to Gateway</span>
          </button>

          <div className="space-y-4">
            <div className="w-16 h-16 bg-brand rounded-[1.5rem] flex items-center justify-center text-white shadow-xl shadow-brand/20">
              <Lock size={32} />
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-black text-slate-900 tracking-tighter uppercase italic">Recalibrate Access</h2>
              <p className="text-slate-500 text-sm font-medium leading-relaxed">
                Establishing new security protocol for <span className="text-brand font-bold">{email || 'verified node'}</span>
              </p>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {status && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className={cn(
                "p-4 rounded-2xl text-[10px] font-black uppercase tracking-tight flex items-center space-x-3 border",
                status.type === 'success' ? "bg-green-50 text-green-600 border-green-100" : "bg-red-50 text-red-600 border-red-100"
              )}
            >
              {status.type === 'success' ? <ShieldCheck size={18} /> : <AlertCircle size={18} />}
              <span>{status.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {status?.type !== 'error' && (
          <form onSubmit={handleReset} className="space-y-6">
            <div className="space-y-5">
              <div className="relative">
                <Input
                  label="New Security Sequence"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  leftIcon={<Lock size={18} />}
                  className="h-14 rounded-2xl bg-slate-50 border-transparent focus:bg-white"
                  required
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 bottom-4 p-1 text-slate-300 hover:text-slate-500"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              
              <Input
                label="Confirm Sequence"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                leftIcon={<ShieldCheck size={18} />}
                className="h-14 rounded-2xl bg-slate-50 border-transparent focus:bg-white"
                required
              />
            </div>

            <Button 
              type="submit" 
              className="w-full py-6 rounded-[1.5rem] shadow-2xl shadow-brand/40 bg-brand hover:bg-brand-dark text-white font-black uppercase tracking-widest text-xs h-auto" 
              isLoading={isLoading}
              disabled={!newPassword || newPassword !== confirmPassword}
            >
              Update Security Protocol
            </Button>
          </form>
        )}

        <div className="flex flex-col items-center space-y-2 opacity-30 pt-4 border-t border-slate-50">
          <p className="text-[10px] font-black uppercase tracking-widest">End-to-End Encryption Active</p>
          <div className="flex space-x-1">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="w-1 h-3 bg-slate-300 rounded-full animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
