import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { useToast } from '../ui/Toast';
import { getUserByAccountNumber, processTransfer, NEXUS_LIMITS } from '../../lib/banking';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Search, Send, ShieldCheck, AlertCircle, CheckCircle2, User, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency, cn } from '../../lib/utils';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface TransferFormProps {
  onSuccess: () => void;
}

import CardSelector from './CardSelector';

export default function TransferForm({ onSuccess }: TransferFormProps) {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [accountNumber, setAccountNumber] = useState('');
  const [receiver, setReceiver] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string | null>('');
  const [isAutopay, setIsAutopay] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completed, setCompleted] = useState(false);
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
        where('type', '==', 'transfer'),
        where('timestamp', '>=', today.toISOString())
      );
      const snap = await getDocs(q);
      const total = snap.docs.reduce((sum, doc) => sum + (doc.data().amount || 0), 0);
      setDailyUsage(total);
    };

    fetchDailyUsage();
  }, [profile?.uid]);

  const handleLookup = async (val: string) => {
    if (val.length === 10 && /^\d+$/.test(val)) {
      setSearching(true);
      setError(null);
      try {
        if (val === profile?.accountNumber) {
          setError("You cannot transfer to yourself.");
          setReceiver(null);
          return;
        }
        const user = await getUserByAccountNumber(val);
        setReceiver(user);
        if (!user) {
          setError('Receiver node not found in Nexus grid.');
        }
      } catch (err) {
        setReceiver(null);
        setError('Global search protocol failed.');
      } finally {
        setSearching(false);
      }
    } else {
      setReceiver(null);
      if (val.length > 10) setError('Identification sequence exceeds 10 digits.');
    }
  };

  const handleTransfer = async () => {
    if (!profile || !receiver || !amount) return;
    
    const transferAmount = parseFloat(amount);
    if (dailyUsage + transferAmount > limit) {
      setError(`TRANSACTION_REJECTED: Amount exceeds your daily payment limit of ${formatCurrency(limit)}.`);
      setShowPinModal(false);
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      await processTransfer(
        profile.uid,
        receiver.uid,
        transferAmount,
        description || 'Funds Transfer',
        pin,
        selectedCardId || undefined,
        isAutopay
      );
      showToast(`₹${amount} transferred successfully`, 'success');
      setCompleted(true);
      setTimeout(() => {
        onSuccess();
      }, 3000);
    } catch (err: any) {
      setError(err.message);
      setShowPinModal(false);
      setPin('');
    } finally {
      setIsProcessing(false);
    }
  };

  if (completed) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-[3rem] border border-slate-100 shadow-soft">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-24 h-24 bg-green-50 text-green-500 rounded-[2rem] flex items-center justify-center mb-6"
        >
          <CheckCircle2 size={48} />
        </motion.div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight italic mb-2 uppercase">SYCHRONIZED!</h2>
        <p className="text-slate-500 max-w-sm font-medium">Funds have been securely moved to {receiver?.displayName}'s account.</p>
        {isAutopay && (
          <p className="mt-4 text-[10px] bg-brand/10 text-brand px-3 py-1 rounded-full font-black uppercase tracking-widest animate-pulse">
            Autopay Module Activated
          </p>
        )}
        <div className="mt-8 p-6 bg-slate-50 rounded-3xl w-full max-w-md border border-slate-100 items-left">
          <div className="flex justify-between text-sm py-2">
            <span className="text-slate-400 uppercase font-bold text-[10px] tracking-widest">Amount</span>
            <span className="text-slate-900 font-black italic">{formatCurrency(parseFloat(amount))}</span>
          </div>
          <div className="flex justify-between text-sm py-2">
            <span className="text-slate-400 uppercase font-bold text-[10px] tracking-widest">Protocol ID</span>
            <span className="text-slate-900 font-mono text-[10px]">NX-{Math.random().toString(36).substring(7).toUpperCase()}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white p-8 rounded-[3.5rem] border border-slate-100 shadow-soft space-y-8">
        <div className="space-y-4">
          <Input
            label="Receiver Virtual ID (Account Number)"
            placeholder="Enter 10-digit CID"
            value={accountNumber}
            maxLength={10}
            onChange={(e) => {
              setAccountNumber(e.target.value);
              handleLookup(e.target.value);
            }}
            leftIcon={<Search size={18} />}
            error={error}
            className="text-lg font-black tracking-widest"
          />
          
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center justify-between">
           <div className="flex items-center space-x-3">
             <div className={cn("p-2 rounded-lg", profile?.emailVerified ? "bg-green-500/10 text-green-600" : "bg-amber-500/10 text-amber-600")}>
               <ShieldCheck size={16} />
             </div>
             <div className="space-y-0.5">
               <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Node Level</p>
               <p className="text-xs font-bold text-slate-700">{profile?.emailVerified ? 'VERIFIED_NEXUS_NODE' : 'BASIC_NODE'}</p>
             </div>
           </div>
           <div className="text-right">
             <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Daily Transact Limit</p>
             <p className="text-xs font-black italic text-brand">{formatCurrency(remainingLimit)} left</p>
           </div>
          </div>

          <AnimatePresence>
            {receiver && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-brand/10 border border-brand/20 p-5 rounded-[2.5rem] flex items-center space-x-6"
              >
                <div className="w-16 h-16 bg-white rounded-[1.5rem] shadow-sm flex items-center justify-center text-brand">
                  <User size={32} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-[10px] font-black text-brand uppercase tracking-[0.25em]">Validated Citizen</p>
                  <p className="text-2xl font-black italic text-brand-dark tracking-tighter truncate">{receiver.displayName}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {receiver && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="relative">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">Transfer Amount</label>
                <div className="relative group">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black italic">₹</span>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={cn(
                      "w-full bg-slate-50 border-2 border-slate-100 rounded-[2rem] pl-10 pr-4 py-4 text-xl font-black tracking-tighter transition-all outline-none",
                      !selectedCardId && parseFloat(amount) > (profile?.balance || 0) ? "border-red-200 bg-red-50" : "focus:bg-white focus:border-brand"
                    )}
                  />
                </div>
                {!selectedCardId && parseFloat(amount) > (profile?.balance || 0) && (
                  <p className="text-[10px] text-red-500 font-black uppercase mt-2 px-4">[LIQUIDITY_LIMIT] Insufficient account balance</p>
                )}
              </div>
              <Input
                label="Protocol Description"
                placeholder="Rent, Groceries, etc."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <CardSelector 
              selectedCardId={selectedCardId}
              onSelect={(id) => setSelectedCardId(id)}
            />

            <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-xs font-black text-slate-900 uppercase italic">Enable Autopay</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Recurring Monthly Sync</p>
                </div>
                <button
                   onClick={() => setIsAutopay(!isAutopay)}
                   className={cn(
                     "w-12 h-6 rounded-full p-1 transition-all",
                     isAutopay ? "bg-brand" : "bg-slate-200"
                   )}
                >
                  <div className={cn(
                    "w-4 h-4 bg-white rounded-full transition-all flex items-center justify-center",
                    isAutopay ? "translate-x-6" : "translate-x-0"
                  )}>
                    {isAutopay && <CheckCircle2 size={10} className="text-brand" strokeWidth={4} />}
                  </div>
                </button>
              </div>
            </div>

            <Button 
              className="w-full py-5 text-sm font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-brand/20 active:scale-95 transition-transform" 
              disabled={!amount || parseFloat(amount) <= 0 || (!selectedCardId && parseFloat(amount) > (profile?.balance || 0))}
              onClick={() => setShowPinModal(true)}
            >
              Secure Sync Manifest <Send className="ml-2" size={18} />
            </Button>
          </motion.div>
        )}
      </div>

      {/* E-PIN Modal */}
      <AnimatePresence>
        {showPinModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPinModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white rounded-xl p-8 shadow-2xl text-center space-y-6 border-l-8 border-accent"
            >
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-accent tracking-tight uppercase">Enter E-PIN</h3>
                <p className="text-sm text-slate-500">Confirm transfer of <span className="font-bold text-slate-900">{formatCurrency(parseFloat(amount))}</span> to {receiver?.displayName}</p>
                <div className="bg-pink-50 p-2 rounded-lg text-xs text-accent font-medium mt-2">
                  Payment verification in progress for {receiver?.displayName}
                </div>
              </div>

              <div className="space-y-4">
                {profile?.pinLocked ? (
                  <div className="bg-red-50 p-4 rounded-xl border border-red-100 flex items-center space-x-3 text-red-600">
                    <ShieldAlert size={20} className="shrink-0" />
                    <p className="text-xs font-bold uppercase italic tracking-tight leading-4">
                      Security Lockdown: E-PIN services are isolated. <br/>
                      <span className="text-[10px] opacity-70">Contact administration for biometric re-sync.</span>
                    </p>
                  </div>
                ) : (
                  <>
                    <Input
                      type="password"
                      maxLength={6}
                      placeholder="••••••"
                      className="text-center text-2xl tracking-[0.5em] font-black h-14 bg-pink-50/30 border-accent/20"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      autoFocus
                    />
                    <Button 
                      className="w-full py-3 bg-accent hover:bg-accent/90" 
                      isLoading={isProcessing}
                      disabled={pin.length !== 6}
                      onClick={handleTransfer}
                    >
                      Confirm with E-Pin
                    </Button>
                  </>
                )}
                <button 
                  onClick={() => setShowPinModal(false)}
                  className="text-sm font-bold text-slate-400 hover:text-slate-600 w-full"
                >
                  Cancel Payment
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
