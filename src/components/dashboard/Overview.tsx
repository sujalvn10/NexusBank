import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { formatCurrency, maskAccountNumber, cn } from '../../lib/utils';
import { collection, onSnapshot, query, orderBy, limit, updateDoc, doc, arrayUnion } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import { 
  CreditCard, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Plus, 
  Eye, 
  EyeOff,
  Building,
  Smartphone,
  Wifi,
  Zap,
  ShieldAlert,
  Bell,
  X,
  User,
  Send,
  History as HistoryIcon,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../ui/Button';

interface OverviewProps {
  onAction: (tab: any, data?: any) => void;
}

export default function Overview({ onAction }: OverviewProps) {
  const { profile } = useAuth();
  const [showBalance, setShowBalance] = useState(true);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'broadcasts'), orderBy('timestamp', 'desc'), limit(1));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const b = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Persistent filter: only show if not viewed by user
      if (profile) {
        setBroadcasts(b.filter(alert => !profile.viewedBroadcasts?.includes(alert.id)));
      } else {
        setBroadcasts(b);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'broadcasts');
    });
    return () => unsubscribe();
  }, [profile?.viewedBroadcasts]);

  const handleDismiss = async (alertId: string) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        viewedBroadcasts: arrayUnion(alertId)
      });
      setBroadcasts(prev => prev.filter(b => b.id !== alertId));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  };

  const quickBills = [
    { name: 'Electricity', icon: Zap, color: 'bg-yellow-50 text-yellow-600', emoji: '💡' },
    { name: 'Mobile', icon: Smartphone, color: 'bg-blue-50 text-blue-600', emoji: '📱' },
    { name: 'Internet', icon: Wifi, color: 'bg-purple-50 text-purple-600', emoji: '📡' },
    { name: 'Rent', icon: Building, color: 'bg-green-50 text-green-600', emoji: '🏢' },
    { name: 'FastTag', icon: Zap, color: 'bg-orange-50 text-orange-600', emoji: '🛣️' },
  ];

  return (
    <div className="space-y-8">
      {/* Broadcast Alerts */}
      <AnimatePresence>
        {broadcasts.length > 0 && broadcasts.map(alert => (
          <motion.div 
            key={alert.id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-brand text-white px-6 py-4 rounded-2xl flex items-center justify-between shadow-lg shadow-brand/20 border-b-4 border-brand-dark">
              <div className="flex items-center space-x-4">
                <div className="bg-white/20 p-2 rounded-xl animate-pulse">
                  <ShieldAlert size={20} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-60">System Protocol Alert</p>
                  <p className="text-sm font-bold">{alert.message}</p>
                </div>
              </div>
              <button 
                onClick={() => handleDismiss(alert.id)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Hero Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <motion.div 
          initial={{ scale: 0.95 }}
          animate={{ scale: 1 }}
          className="lg:col-span-2 relative overflow-hidden bg-gradient-to-br from-brand to-brand-dark rounded-3xl p-8 text-white shadow-xl shadow-brand/20"
        >
          {/* Decorative Pattern */}
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <div className="w-48 h-48 bg-white rounded-full -translate-x-12 -translate-y-12" />
          </div>

          <div className="relative z-10 space-y-10">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <div className="flex items-center space-x-3 mb-2">
                  <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/20 bg-white/10 shrink-0">
                    {profile?.photoURL ? (
                      <img src={profile.photoURL} alt="Hero Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-40">
                        <User size={16} />
                      </div>
                    )}
                  </div>
                  <p className="text-white font-bold text-xs uppercase tracking-tighter italic">Welcome back, {profile?.displayName?.split(' ')[0]}</p>
                </div>
                <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest leading-none">Savings Account - Total Available Balance</p>
                <div className="flex items-center space-x-4">
                  <h3 className="text-4xl lg:text-5xl font-black italic tracking-tight">
                    {showBalance ? formatCurrency(profile?.balance || 0) : '••••••••'}
                  </h3>
                  <button 
                    onClick={() => setShowBalance(!showBalance)}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  >
                    {showBalance ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
              <div className="bg-accent text-white px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider shadow-sm">
                SECURED
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="flex space-x-8">
                <div className="space-y-1">
                  <p className="text-white/40 text-[10px] font-bold uppercase tracking-wider">Account Number</p>
                  <p className="text-lg font-mono tracking-widest">
                    {profile?.accountNumber || '0000 0000 0000'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-white/40 text-[10px] font-bold uppercase tracking-wider">IFSC Code</p>
                  <p className="text-lg font-mono font-bold">NEXU0001010</p>
                </div>
              </div>
              <div className="flex space-x-3">
                <Button 
                  variant="secondary" 
                  size="sm" 
                  className="rounded-xl shadow-lg border-2 border-accent hover:bg-accent hover:text-white transition-all bg-white text-accent"
                  onClick={() => onAction('deposit')}
                >
                  <Plus className="mr-2" size={18} /> Add Money
                </Button>
                <Button 
                  onClick={() => onAction('transfer')}
                  className="bg-white text-brand hover:bg-slate-100 rounded-xl font-bold" 
                  size="sm"
                >
                  <Send className="mr-2" size={18} /> Pay & Transfer
                </Button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Quick Actions */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-soft space-y-6">
          <h3 className="text-lg font-bold text-slate-800">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => onAction('transfer')} className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center hover:border-brand hover:bg-brand/5 transition-all group">
              <Send className="mx-auto mb-2 text-slate-400 group-hover:text-brand" size={20} />
              <span className="text-xs font-bold text-slate-600 group-hover:text-brand">Transfer</span>
            </button>
            <button onClick={() => onAction('bill_pay', 'Electricity')} className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center hover:border-brand hover:bg-brand/5 transition-all group">
              <Zap className="mx-auto mb-2 text-slate-400 group-hover:text-brand" size={20} />
              <span className="text-xs font-bold text-slate-600 group-hover:text-brand">Quick Pay</span>
            </button>
            <button onClick={() => onAction('history')} className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center hover:border-brand hover:bg-brand/5 transition-all group">
              <HistoryIcon className="mx-auto mb-2 text-slate-400 group-hover:text-brand" size={20} />
              <span className="text-xs font-bold text-slate-600 group-hover:text-brand">Statement</span>
            </button>
            <button onClick={() => onAction('cards')} className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center hover:border-brand hover:bg-brand/5 transition-all group">
              <CreditCard className="mx-auto mb-2 text-slate-400 group-hover:text-brand" size={20} />
              <span className="text-xs font-bold text-slate-600 group-hover:text-brand">Cards</span>
            </button>
            <button onClick={() => onAction('autopay')} className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center hover:border-brand hover:bg-brand/5 transition-all group">
              <Calendar className="mx-auto mb-2 text-slate-400 group-hover:text-brand" size={20} />
              <span className="text-xs font-bold text-slate-600 group-hover:text-brand">Autopay</span>
            </button>
            <button onClick={() => onAction('withdraw')} className="bg-slate-50 border border-slate-100 p-4 rounded-xl text-center hover:border-brand hover:bg-brand/5 transition-all group">
              <ArrowDownLeft className="mx-auto mb-2 text-slate-400 group-hover:text-brand" size={20} />
              <span className="text-xs font-bold text-slate-600 group-hover:text-brand">Withdraw</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bill Payments Grid */}
      <section className="space-y-6">
        <div className="flex justify-between items-center">
          <h4 className="text-xl font-bold text-slate-900">Bill Payments</h4>
          <p className="text-sm text-slate-400 hidden md:block italic">Pay your utilities instantly with secured E-Pin confirmation.</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {quickBills.map((bill) => (
            <motion.button
              key={bill.name}
              whileHover={{ y: -5 }}
              onClick={() => onAction('bill_pay', bill.name)}
              className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center space-y-4 hover:shadow-md transition-all border-b-4 hover:border-brand"
            >
              <div className="text-3xl">{bill.emoji}</div>
              <span className="font-bold text-slate-700 text-xs tracking-tight uppercase">{bill.name}</span>
            </motion.button>
          ))}
          <motion.button
            whileHover={{ y: -5 }}
            onClick={() => onAction('bill_pay', 'More')}
            className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center justify-center space-y-4 hover:shadow-md transition-all border-b-4 hover:border-accent border-dashed"
          >
            <div className="w-10 h-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400">
               <Plus size={20} />
            </div>
            <span className="font-bold text-slate-400 text-xs tracking-tight uppercase">More</span>
          </motion.button>
        </div>
      </section>
    </div>
  );
}
