import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Mail, Lock, Building2, ChevronLeft, ShieldCheck, AlertCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, data.email, data.password);
      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    
    setIsLoading(true);
    setResetStatus(null);
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setResetStatus({ type: 'success', message: 'Cryptographic reset link transmitted to your terminal.' });
    } catch (err: any) {
      setResetStatus({ type: 'error', message: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 relative overflow-hidden">
      {/* Background blobs for "perfection" */}
      <div className="absolute top-0 -left-4 w-72 h-72 bg-brand/5 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
      <div className="absolute top-0 -right-4 w-72 h-72 bg-accent/5 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100 p-10 space-y-8 relative z-10"
      >
        <AnimatePresence mode="wait">
          {!showForgotPassword ? (
            <motion.div 
              key="login"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-8"
            >
              <div className="flex flex-col items-center space-y-4">
                <div className="w-20 h-20 bg-brand rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-brand/40 transform rotate-3 hover:rotate-0 transition-transform">
                  <Building2 size={40} />
                </div>
                <div className="text-center space-y-1">
                  <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase italic">Nexus Digital</h1>
                  <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest leading-none">Global Financial Grid • v4.0.1</p>
                </div>
              </div>

              {error && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className="bg-red-50 text-red-600 p-4 rounded-2xl text-xs font-black uppercase tracking-tight border border-red-100 flex items-center space-x-3"
                >
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </motion.div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-5">
                  <Input
                    label="Terminal Identity (Email)"
                    type="email"
                    placeholder="agent@nexus.grid"
                    leftIcon={<Mail size={18} />}
                    error={errors.email?.message}
                    className="h-14 rounded-2xl bg-slate-50 border-transparent focus:bg-white"
                    {...register('email')}
                  />
                  <div className="space-y-2">
                    <Input
                      label="Security Protocol (Password)"
                      type="password"
                      placeholder="••••••••"
                      leftIcon={<Lock size={18} />}
                      error={errors.password?.message}
                      className="h-14 rounded-2xl bg-slate-50 border-transparent focus:bg-white"
                      {...register('password')}
                    />
                    <div className="flex justify-end">
                      <button 
                        type="button"
                        onClick={() => setShowForgotPassword(true)}
                        className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-brand transition-colors"
                      >
                        Emergency Reset?
                      </button>
                    </div>
                  </div>
                </div>

                <Button type="submit" className="w-full py-6 rounded-[1.5rem] shadow-2xl shadow-brand/20 bg-brand hover:bg-brand-dark text-white font-black uppercase tracking-widest text-xs h-auto" isLoading={isLoading}>
                  Authorize Access
                </Button>
              </form>
            </motion.div>
          ) : (
            <motion.div 
              key="forgot"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="space-y-6">
                <button 
                  onClick={() => {
                    setShowForgotPassword(false);
                    setResetStatus(null);
                  }}
                  className="flex items-center space-x-2 text-slate-400 hover:text-brand transition-colors"
                >
                  <ChevronLeft size={20} />
                  <span className="text-[10px] font-black uppercase tracking-widest">Return to Gateway</span>
                </button>

                <div className="space-y-4">
                  <div className="w-16 h-16 bg-accent rounded-[1.5rem] flex items-center justify-center text-white shadow-xl shadow-accent/20">
                    <ShieldCheck size={32} />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-2xl font-black text-slate-900 tracking-tighter uppercase italic">Identity Recovery</h2>
                    <p className="text-slate-500 text-sm font-medium leading-relaxed">Enter your registered terminal identity to receive a cryptographic reset sequence via email.</p>
                  </div>
                </div>
              </div>

              {resetStatus && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className={cn(
                    "p-4 rounded-2xl text-[10px] font-black uppercase tracking-tight flex items-center space-x-3 border",
                    resetStatus.type === 'success' ? "bg-green-50 text-green-600 border-green-100" : "bg-red-50 text-red-600 border-red-100"
                  )}
                >
                  {resetStatus.type === 'success' ? <ShieldCheck size={18} /> : <AlertCircle size={18} />}
                  <span>{resetStatus.message}</span>
                </motion.div>
              )}

              <form onSubmit={handleForgotPassword} className="space-y-6">
                <Input
                  label="Registered Email"
                  type="email"
                  placeholder="agent@nexus.grid"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  leftIcon={<Mail size={18} />}
                  className="h-14 rounded-2xl bg-slate-50 border-transparent focus:bg-white"
                  required
                />

                <Button 
                  type="submit" 
                  className="w-full py-6 rounded-[1.5rem] shadow-2xl shadow-accent/20 bg-accent hover:bg-accent/90 text-white font-black uppercase tracking-widest text-xs h-auto" 
                  isLoading={isLoading}
                  disabled={!resetEmail}
                >
                  Transmit Reset Signal
                </Button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-6 pt-4 border-t border-slate-50">
          {!showForgotPassword && (
            <p className="text-center text-[10px] font-black uppercase tracking-widest text-slate-400">
              New to the Grid?{' '}
              <Link to="/signup" className="text-brand hover:text-brand-dark transition-colors border-b-2 border-brand/20">
                Register Identity
              </Link>
            </p>
          )}
          <div className="flex flex-col items-center space-y-2 opacity-30">
            <p className="text-[10px] font-black uppercase tracking-widest">End-to-End Encryption Active</p>
            <div className="flex space-x-1">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="w-1 h-3 bg-slate-300 rounded-full animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
