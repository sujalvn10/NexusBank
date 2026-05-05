import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { getUserCards, requestNewCard, toggleCardStatus } from '../../lib/cards';
import { repayCardBill } from '../../lib/banking';
import { Card as CardType } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { 
  CreditCard, 
  Plus, 
  Shield, 
  ShieldOff, 
  Eye, 
  EyeOff, 
  Lock, 
  Unlock,
  ChevronRight,
  Info,
  CheckCircle2,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatCurrency } from '../../lib/utils';

export default function Cards() {
  const { profile } = useAuth();
  const [cards, setCards] = useState<CardType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isIssuing, setIsIssuing] = useState(false);
  const [showNumbers, setShowNumbers] = useState<Record<string, boolean>>({});
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState<'credit' | 'debit'>('debit');
  
  // Repayment State
  const [showRepayModal, setShowRepayModal] = useState(false);
  const [activeCardForRepay, setActiveCardForRepay] = useState<CardType | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayPin, setRepayPin] = useState('');
  const [isRepaying, setIsRepaying] = useState(false);
  const [repaySuccess, setRepaySuccess] = useState(false);
  const [repayError, setRepayError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      loadCards();
    }
  }, [profile]);

  const loadCards = async () => {
    if (!profile) return;
    try {
      const userCards = await getUserCards(profile.uid);
      setCards(userCards);
    } catch (error) {
      console.error('Error loading cards:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleIssueCard = async () => {
    if (!profile) return;
    setIsIssuing(true);
    try {
      await requestNewCard(profile.uid, profile.displayName, 'VISA', selectedClass);
      setShowIssueModal(false);
      await loadCards();
    } catch (error) {
      console.error('Error issuing card:', error);
    } finally {
      setIsIssuing(false);
    }
  };

  const handleToggleStatus = async (cardId: string, status: string) => {
    try {
      await toggleCardStatus(cardId, status);
      await loadCards();
    } catch (error) {
      console.error('Error toggling card status:', error);
    }
  };

  const toggleVisibility = (id: string) => {
    setShowNumbers(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRepay = async () => {
    if (!profile || !activeCardForRepay || !repayAmount || !repayPin) return;
    setIsRepaying(true);
    setRepayError(null);
    try {
      await repayCardBill(profile.uid, activeCardForRepay.id, parseFloat(repayAmount), repayPin);
      setRepaySuccess(true);
      setTimeout(() => {
        setShowRepayModal(false);
        setRepaySuccess(false);
        setRepayAmount('');
        setRepayPin('');
        loadCards();
      }, 3000);
    } catch (err: any) {
      setRepayError(err.message);
    } finally {
      setIsRepaying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight italic uppercase">My Cards</h2>
          <p className="text-slate-500 font-medium italic">Manage your virtual Nexus payment assets</p>
        </div>
        <Button 
          onClick={() => setShowIssueModal(true)} 
          className="rounded-2xl shadow-lg border-2 border-accent hover:bg-accent hover:text-white transition-all bg-white text-accent font-bold"
        >
          <Plus className="mr-2" size={18} /> Request New Card
        </Button>
      </div>

      {cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center bg-white rounded-3xl border-2 border-dashed border-slate-200 space-y-4">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
            <CreditCard size={40} />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-800">No Active Cards</h3>
            <p className="text-sm text-slate-400 max-w-xs">You haven't requested any virtual cards yet. Request your first card above.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {cards.map((card, idx) => (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="space-y-4"
            >
              {/* Virtual Card */}
              <div className={cn(
                "relative h-64 rounded-[2rem] p-8 text-white shadow-2xl overflow-hidden transition-all group",
                card.status === 'blocked' || card.requestStatus !== 'approved' ? "grayscale opacity-80" : "",
                idx % 2 === 0 ? "bg-gradient-to-br from-brand to-brand-dark" : "bg-gradient-to-br from-slate-800 to-slate-950"
              )}>
                {/* Decorative Elements */}
                <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -translate-x-12 -translate-y-12" />
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-x-12 translate-y-12" />
                
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-60">Nexus Virtual Signature</p>
                      <h4 className="font-bold italic tracking-tight">{card.type} - {(card.cardClass || 'debit').toUpperCase()}</h4>
                    </div>
                    <div className={cn(
                      "p-2 rounded-xl backdrop-blur-md border border-white/10 uppercase text-[10px] font-black italic",
                      card.requestStatus === 'pending' ? "bg-amber-500/20 text-amber-200" : "bg-white/10 text-white"
                    )}>
                      {card.requestStatus === 'approved' ? 'SECURED' : (card.requestStatus || 'PENDING').toUpperCase()}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center space-x-3">
                      <p className="text-2xl font-mono tracking-[0.2em]">
                        {card.requestStatus === 'approved' 
                          ? (showNumbers[card.id] ? card.cardNumber : `•••• •••• •••• ${card.cardNumber.slice(-4)}`)
                          : '•••• •••• •••• ••••'}
                      </p>
                      {card.requestStatus === 'approved' && (
                        <button 
                          onClick={() => toggleVisibility(card.id)}
                          className="p-1 hover:bg-white/20 rounded-lg transition-colors"
                        >
                          {showNumbers[card.id] ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-end">
                    <div className="space-y-1">
                      <p className="text-[8px] uppercase font-bold tracking-widest opacity-40">Card Holder</p>
                      <p className="font-bold tracking-tight text-sm">{card.cardHolder}</p>
                    </div>
                    <div className="flex space-x-6 text-right">
                      <div className="space-y-1">
                        <p className="text-[8px] uppercase font-bold tracking-widest opacity-40">Expiry</p>
                        <p className="font-mono text-sm">{card.requestStatus === 'approved' ? card.expiry : '••/••'}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[8px] uppercase font-bold tracking-widest opacity-40">CVV</p>
                        <p className="font-mono text-sm">
                          {card.requestStatus === 'approved' 
                            ? (showNumbers[card.id] ? card.cvv : '•••')
                            : '•••'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pending Overlay */}
                {card.requestStatus === 'pending' && (
                  <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center text-center p-6">
                    <div className="space-y-2">
                      <Lock className="mx-auto text-amber-400" size={32} />
                      <p className="text-sm font-bold uppercase tracking-tight">Request Pending Approval</p>
                      <p className="text-[10px] opacity-60">Admin review typically takes less than 24 hours.</p>
                    </div>
                  </div>
                )}
                {card.requestStatus === 'declined' && (
                  <div className="absolute inset-0 bg-red-900/40 backdrop-blur-[2px] flex items-center justify-center text-center p-6">
                    <div className="space-y-2">
                      <ShieldOff className="mx-auto text-white" size={32} />
                      <p className="text-sm font-bold uppercase tracking-tight">Request Declined</p>
                      <p className="text-[10px] opacity-60">Contact customer care for more information.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Controls */}
              {card.requestStatus === 'approved' && (
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className={cn(
                      "p-3 rounded-xl",
                      card.status === 'active' ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                    )}>
                      {card.status === 'active' ? <Shield size={20} /> : <ShieldOff size={20} />}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800">Card is {card.status}</p>
                      <p className="text-xs text-slate-400">Manage security settings</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {card.cardClass === 'credit' && card.balance > 0 && (
                      <button
                        onClick={() => {
                          setActiveCardForRepay(card);
                          setShowRepayModal(true);
                        }}
                        className="px-4 py-2 bg-brand/10 text-brand text-xs font-black uppercase tracking-widest rounded-xl hover:bg-brand hover:text-white transition-all"
                      >
                        Settle Dues
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleStatus(card.id, card.status)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all",
                        card.status === 'active' 
                          ? "text-red-500 hover:bg-red-50" 
                          : "text-green-500 hover:bg-green-50"
                      )}
                    >
                      {card.status === 'active' ? 'Block' : 'Unblock'}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Security Info */}
      <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6">
        <div className="p-4 bg-brand/10 text-brand rounded-2xl">
          <Info size={32} />
        </div>
        <div className="space-y-1 text-center md:text-left">
          <h4 className="font-bold text-slate-800">Security Recommendation</h4>
          <p className="text-sm text-slate-500 max-w-xl">
            Virtual cards are perfect for online subscriptions. You can block or unblock them instantly without affecting your physical assets or account stability.
          </p>
        </div>
        <button 
          onClick={() => setShowSecurityModal(true)}
          className="md:ml-auto group flex items-center space-x-2 text-sm font-bold text-brand hover:underline underline-offset-4"
        >
          <span>Security Guide</span>
          <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* Security Modal */}
      <AnimatePresence>
        {showSecurityModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSecurityModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[3rem] p-10 shadow-huge border border-slate-100 overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-brand" />
              
              <div className="flex justify-between items-start mb-8">
                <div className="space-y-1">
                  <h3 className="text-3xl font-black uppercase italic tracking-tighter text-slate-900 leading-none">Security Protocol</h3>
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.25em]">Nexus Asset Protection Guidelines</p>
                </div>
                <button onClick={() => setShowSecurityModal(false)} className="p-2 bg-slate-50 rounded-2xl text-slate-400 hover:text-slate-600 transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                {[
                  {
                    icon: Shield,
                    title: "Dynamic Blocking",
                    color: "text-brand",
                    bg: "bg-brand/10",
                    desc: "Instantly freeze any card if you detect suspicious activity. Blocking is immediate and stops all processing nodes."
                  },
                  {
                    icon: Lock,
                    title: "E-PIN Integrity",
                    color: "text-accent",
                    bg: "bg-accent/10",
                    desc: "Your 6-digit E-PIN is the mastersignature. Never share this with support or any nexus agents. It is end-to-end encrypted."
                  },
                  {
                    icon: EyeOff,
                    title: "Masking Protocol",
                    color: "text-indigo-500",
                    bg: "bg-indigo-50",
                    desc: "Card numbers are masked by default. Use the 'Reveal' toggle only in secure environments to prevent data leakage."
                  },
                  {
                    icon: CheckCircle2,
                    title: "Credit Control",
                    color: "text-green-500",
                    bg: "bg-green-50",
                    desc: "Virtual credit cards allow you to set strict limits. If a subscription goes rogue, just block the card without killing your main account."
                  }
                ].map((item, i) => (
                  <div key={i} className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 space-y-3">
                    <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", item.bg, item.color)}>
                      <item.icon size={24} />
                    </div>
                    <h4 className="font-black italic uppercase tracking-tight text-slate-900">{item.title}</h4>
                    <p className="text-xs text-slate-500 leading-relaxed font-medium">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-8 border-t border-slate-50 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-brand text-white rounded-xl flex items-center justify-center italic font-black">N</div>
                  <div>
                    <p className="text-[10px] font-black uppercase text-slate-900">Nexus Security</p>
                    <p className="text-[8px] font-mono text-slate-400">VERIFIED PROTOCOL REV-4.2</p>
                  </div>
                </div>
                <Button 
                  className="px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px]"
                  onClick={() => setShowSecurityModal(false)}
                >
                  Confirm Awareness
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Issue Modal */}
      {/* ... keeping Issue Modal ... */}

      {/* Repay Modal */}
      <AnimatePresence>
        {showRepayModal && activeCardForRepay && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRepayModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] p-8 shadow-2xl space-y-6"
            >
              {repaySuccess ? (
                <div className="py-12 flex flex-col items-center space-y-4">
                   <div className="w-20 h-20 bg-green-50 text-green-500 rounded-[1.5rem] flex items-center justify-center">
                      <CheckCircle2 size={40} />
                   </div>
                   <h3 className="text-xl font-black uppercase italic tracking-tighter text-slate-900">Sync Completed</h3>
                   <p className="text-sm text-slate-500 font-medium">Debt settlement for card ending {activeCardForRepay.cardNumber.slice(-4)} processed.</p>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h3 className="text-2xl font-black uppercase italic tracking-tighter text-slate-900">Settle Dues</h3>
                      <p className="text-xs text-slate-400 font-medium italic">Nexus Virtual Credit Sync</p>
                    </div>
                    <button onClick={() => setShowRepayModal(false)} className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:text-slate-600 transition-colors">
                      <X size={20} />
                    </button>
                  </div>

                  {repayError && (
                    <div className="bg-red-50 text-red-600 p-4 rounded-xl text-[10px] font-black uppercase border border-red-100 italic">
                      [PROTOCOL_FAILURE] {repayError}
                    </div>
                  )}

                  <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 space-y-4">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">
                      <span>Total Utilized</span>
                      <span className="text-slate-900 italic">{formatCurrency(activeCardForRepay.balance)}</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black italic">₹</span>
                      <input 
                        type="number"
                        placeholder="0.00"
                        value={repayAmount}
                        onChange={(e) => setRepayAmount(e.target.value)}
                        className="w-full bg-white border-2 border-slate-200 rounded-2xl pl-10 pr-4 py-4 text-xl font-black tracking-tighter focus:border-brand transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <Input 
                       type="password"
                       label="Nexus E-PIN"
                       placeholder="••••••"
                       maxLength={6}
                       value={repayPin}
                       onChange={(e) => setRepayPin(e.target.value)}
                       className="text-center tracking-[0.5em] font-black py-4 text-xl bg-slate-50"
                    />
                    <Button 
                      className="w-full py-5 text-sm font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-brand/20 active:scale-95 transition-transform"
                      isLoading={isRepaying}
                      disabled={!repayAmount || parseFloat(repayAmount) <= 0 || repayPin.length !== 6}
                      onClick={handleRepay}
                    >
                      Authenticate Repayment
                    </Button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showIssueModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowIssueModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl space-y-8"
            >
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-brand/10 text-brand rounded-2xl flex items-center justify-center mx-auto">
                  <CreditCard size={32} />
                </div>
                <h3 className="text-2xl font-black text-slate-900 tracking-tight italic uppercase">Select Card Type</h3>
                <p className="text-sm text-slate-500">Choose the best card for your needs</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setSelectedClass('debit')}
                  className={cn(
                    "p-6 rounded-2xl border-2 transition-all text-left space-y-3",
                    selectedClass === 'debit' 
                      ? "border-brand bg-brand/5 shadow-md" 
                      : "border-slate-100 hover:border-slate-200"
                  )}
                >
                  <div className={cn("p-2 rounded-lg w-fit", selectedClass === 'debit' ? "bg-brand text-white" : "bg-slate-100 text-slate-400")}>
                    <Unlock size={20} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Debit Card</p>
                    <p className="text-xs text-slate-500">Linked to balance</p>
                  </div>
                </button>
                <button
                  onClick={() => setSelectedClass('credit')}
                  className={cn(
                    "p-6 rounded-2xl border-2 transition-all text-left space-y-3",
                    selectedClass === 'credit' 
                      ? "border-accent bg-accent/5 shadow-md" 
                      : "border-slate-100 hover:border-slate-200"
                  )}
                >
                  <div className={cn("p-2 rounded-lg w-fit", selectedClass === 'credit' ? "bg-accent text-white" : "bg-slate-100 text-slate-400")}>
                    <Plus size={20} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Credit Card</p>
                    <p className="text-xs text-slate-500">50 Lakhs Limit</p>
                  </div>
                </button>
              </div>

              <div className="space-y-3">
                <Button 
                  className="w-full py-4 text-lg" 
                  onClick={handleIssueCard}
                  isLoading={isIssuing}
                >
                  Confirm Request
                </Button>
                <button 
                  onClick={() => setShowIssueModal(false)}
                  className="w-full text-sm font-bold text-slate-400 hover:text-slate-600 py-2"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
