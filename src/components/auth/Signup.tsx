import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Mail, Lock, User, ShieldCheck, CreditCard } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { generateAccountNumber } from '../../lib/utils';
import { motion } from 'motion/react';

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  pin: z.string().length(6, 'E-PIN must be exactly 6 digits').regex(/^\d+$/, 'E-PIN must contain only numbers'),
});

type SignupFormValues = z.infer<typeof signupSchema>;

export default function Signup() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data: SignupFormValues) => {
    setIsLoading(true);
    setError(null);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      const user = userCredential.user;
      
      const accountNumber = generateAccountNumber();
      
      const isDefaultAdmin = data.email === 'sujaln10101@gmail.com';
      
      await setDoc(doc(db, 'users', user.uid), {
        email: data.email,
        displayName: data.name,
        accountNumber,
        balance: isDefaultAdmin ? 999999 : 0,
        pinHash: data.pin, // In real app, hash this!
        pinAttempts: 0,
        pinLocked: false,
        role: isDefaultAdmin ? 'admin' : 'user',
        createdAt: new Date().toISOString(),
      });

      await setDoc(doc(db, 'accounts', accountNumber), {
        uid: user.uid
      });

      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-brand to-brand-light">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-brand italic tracking-tight">NEXUS BANK</h1>
          <p className="text-slate-500">Secure Digital Banking Experience</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm font-medium border border-red-100 italic">
            Error: {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="John Doe"
            leftIcon={<User size={18} />}
            error={errors.name?.message}
            {...register('name')}
          />
          <Input
            label="Email Address"
            type="email"
            placeholder="john@example.com"
            leftIcon={<Mail size={18} />}
            error={errors.email?.message}
            {...register('email')}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              leftIcon={<Lock size={18} />}
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label="6-Digit E-PIN"
              type="password"
              maxLength={6}
              placeholder="••••••"
              leftIcon={<ShieldCheck size={18} />}
              error={errors.pin?.message}
              {...register('pin')}
            />
          </div>

          <Button type="submit" className="w-full py-4 text-lg" isLoading={isLoading}>
            Create NexAccount
          </Button>
        </form>

        <p className="text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="text-brand font-bold hover:underline">
            Sign In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
