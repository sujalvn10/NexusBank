import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { useToast } from '../ui/Toast';
import { processWithdrawal, NEXUS_LIMITS } from '../../lib/banking';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { ArrowDownCircle, CheckCircle2, DollarSign, ShieldAlert, ShieldCheck, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { formatCurrency, cn } from '../../lib/utils';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import CardSelector from './CardSelector';

interface WithdrawFormProps {
  onSuccess: () => void;
}

export default function WithdrawForm({ onSuccess }: WithdrawFormProps) {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [amount, setAmount] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string | null>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState('');
  const [dailyUsage, setDailyUsage] = useState(0);
  const [isCreditCard, setIsCreditCard] = useState(false);

  useEffect(() => {
    if (!selectedCardId) {
      setIsCreditCard(false);
      return;
    }
    const fetchCardDetails = async () => {
      try {
        const cardSnap = await getDoc(doc(db, 'cards', selectedCardId));
        if (cardSnap.exists()) {
          setIsCreditCard(cardSnap.data().cardClass === 'credit');
        }
      } catch (err) {
        console.error('Error fetching card details:', err);
      }
    };
    fetchCardDetails();
  }, [selectedCardId]);

  const limit = profile?.emailVerified 
    ? (isCreditCard ? NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT : NEXUS_LIMITS.VERIFIED.PAYMENT) 
    : NEXUS_LIMITS.UNVERIFIED.PAYMENT;
    
  const remainingLimit = Math.max(0, limit - dailyUsage);

  useEffect(() => {
    if (!profile?.uid) return;
    
    const fetchDailyUsage = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const q = query(
        collection(db, 'transactions'),
        where('senderId', '==', profile.uid),
        where('type', '==', 'transfer'), // Withdrawals share movement query logic
        where('timestamp', '>=', today.toISOString())
      );
      const snap = await getDocs(q);
      const total = snap.docs.reduce((sum, doc) => sum + (doc.data().amount || 0), 0);
      setDailyUsage(total);
    };

    fetchDailyUsage();
  }, [profile?.uid]);

  const handleWithdraw = async () => {
    if (!profile || !amount || !pin) return;

    const withdrawAmount = parseFloat(amount);
    if (dailyUsage + withdrawAmount > limit) {
      setError(`LIMIT_EXCEEDED: Daily withdrawal limit is ${formatCurrency(limit)}.`);
      setShowPinModal(false);
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      await processWithdrawal(profile.uid, withdrawAmount, pin, selectedCardId || undefined);
      showToast(`₹${amount} withdrawal prepared`, 'success');
      setCompleted(true);
      setTimeout(() => {
        onSuccess();
      }, 2500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
      setShowPinModal(false);
    }
  };

  if (completed) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-[3rem] border border-slate-100 shadow-soft">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-24 h-24 bg-brand/10 text-brand rounded-[2rem] flex items-center justify-center mb-6"
        >
          <CheckCircle2 size={48} />
        </motion.div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight italic mb-2 uppercase">DISBURSED!</h2>
        <p className="text-slate-500 font-medium">Funds have been successfully prepared for cash exit.</p>
        <div className="mt-8 p-6 bg-slate-50 rounded-[2rem] w-full max-w-md border border-slate-100 space-y-4">
          <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-400">
            <span>Terminal Code</span>
            <span className="text-slate-900">ATM-NX-{Math.random().toString(36).substring(7).toUpperCase()}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Amount</span>
            <span className="text-2xl font-black italic text-brand">{formatCurrency(parseFloat(amount))}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="bg-white p-8 rounded-[3.5rem] border border-slate-100 shadow-soft space-y-8">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-brand/10 text-brand rounded-2xl flex items-center justify-center mx-auto">
            <ArrowDownCircle size={32} />
          </div>
          <h3 className="text-xl font-black text-slate-900 uppercase italic tracking-tighter">Cash Exit</h3>
          <p className="text-[10px] text-brand font-black uppercase tracking-[0.2em] opacity-60">Nexus ATM Protocol</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-xs font-black uppercase tracking-tight italic border border-red-100 flex items-center">
            <AlertCircle size={16} className="mr-2 shrink-0" />
            <span>[PROTOCOL_ERROR] {error}</span>
          </div>
        )}

        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center justify-between">
           <div className="flex items-center space-x-3">
             <div className={cn("p-2 rounded-lg", profile?.emailVerified ? "bg-green-500/10 text-green-600" : "bg-amber-500/10 text-amber-600")}>
               <ShieldCheck size={16} />
             </div>
             <div className="space-y-0.5">
               <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Node Status</p>
               <p className="text-xs font-bold text-slate-700">{profile?.emailVerified ? 'VERIFIED_NEXUS_NODE' : 'BASIC_NODE'}</p>
             </div>
           </div>
           <div className="text-right">
             <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Daily Disbursement</p>
             <p className="text-xs font-black italic text-brand">{formatCurrency(remainingLimit)} left</p>
           </div>
        </div>

        <div className="space-y-6">
          <div className="relative">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">Withdrawal Amount</label>
            <div className="relative group">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black italic">₹</span>
              <input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-100 rounded-[2rem] pl-10 pr-4 py-4 text-xl font-black tracking-tighter focus:bg-white focus:border-brand focus:ring-0 transition-all outline-none"
              />
            </div>
          </div>

          <CardSelector 
            selectedCardId={selectedCardId}
            onSelect={(id) => setSelectedCardId(id)}
          />

          <Button 
            className="w-full py-5 text-sm font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-brand/20 active:scale-95 transition-transform" 
            disabled={!amount || parseFloat(amount) <= 0 || parseFloat(amount) > (profile?.balance || 0)}
            onClick={() => setShowPinModal(true)}
          >
            Authenticate & Disburse
          </Button>
        </div>
      </div>

      {/* PIN Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white p-8 rounded-[2.5rem] shadow-2xl max-w-sm w-full space-y-6 text-center"
          >
            <div className="space-y-1">
              <h3 className="text-xl font-black uppercase italic tracking-tighter">Security Protocol</h3>
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Enter your 6-digit Nexus E-PIN</p>
            </div>

            <div className="space-y-4">
              {profile?.pinLocked ? (
                <div className="bg-red-50 p-6 rounded-[1.5rem] border border-red-100 flex items-center space-x-4 text-red-600">
                  <ShieldAlert size={32} className="shrink-0" />
                  <p className="text-xs font-black uppercase italic tracking-tight leading-4 text-left">
                    Security Lockdown Triggered <br/>
                    <span className="text-[10px] opacity-70 font-bold">Node isolated due to excessive failed attempts. Contact admin.</span>
                  </p>
                </div>
              ) : (
                <>
                  <Input 
                     type="password"
                     placeholder="••••••"
                     maxLength={6}
                     value={pin}
                     onChange={(e) => setPin(e.target.value)}
                     className="text-center tracking-[0.5em] font-black py-4 text-xl bg-slate-50"
                     autoFocus
                  />
                  <div className="flex space-x-3">
                    <Button 
                      variant="outline" 
                      className="flex-1 py-4 uppercase font-black text-[10px] tracking-widest"
                      onClick={() => setShowPinModal(false)}
                    >
                      Abort
                    </Button>
                    <Button 
                      className="flex-[2] py-4 uppercase font-black text-[10px] tracking-widest shadow-lg shadow-brand/20"
                      isLoading={isProcessing}
                      onClick={handleWithdraw}
                    >
                      Verify & Execute
                    </Button>
                  </div>
                </>
              )}
              {profile?.pinLocked && (
                <Button 
                  variant="outline"
                  className="w-full py-4 uppercase font-black text-[10px] tracking-widest"
                  onClick={() => setShowPinModal(false)}
                >
                  Close Secure Modal
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
