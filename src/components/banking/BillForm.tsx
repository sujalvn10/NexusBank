import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import { useToast } from '../ui/Toast';
import { processBillPayment, processTransfer, getUserByAccountNumber } from '../../lib/banking';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { ShieldCheck, CheckCircle2, Zap, Smartphone, Wifi, Building, AlertCircle, Check, CreditCard, Droplets, Flame, Cpu, Tv, MoreHorizontal, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency, cn } from '../../lib/utils';
import CardSelector from './CardSelector';

interface BillFormProps {
  billerType: string;
  onSuccess: () => void;
}

const BILL_CATEGORIES = [
  { id: 'Electricity', icon: Zap, color: 'text-yellow-600', bg: 'bg-yellow-50' },
  { id: 'Mobile', icon: Smartphone, color: 'text-blue-600', bg: 'bg-blue-50' },
  { id: 'Internet', icon: Wifi, color: 'text-purple-600', bg: 'bg-purple-50' },
  { id: 'Rent', icon: Building, color: 'text-green-600', bg: 'bg-green-50' },
  { id: 'FastTag', icon: CreditCard, color: 'text-orange-600', bg: 'bg-orange-50' },
  { id: 'Water', icon: Droplets, color: 'text-cyan-600', bg: 'bg-cyan-50' },
  { id: 'Gas', icon: Flame, color: 'text-red-500', bg: 'bg-red-50' },
  { id: 'DTH', icon: Tv, color: 'text-rose-500', bg: 'bg-rose-50' },
  { id: 'Insurance', icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { id: 'Education', icon: Cpu, color: 'text-indigo-600', bg: 'bg-indigo-50' },
];

export default function BillForm({ billerType: initialBillerType, onSuccess }: BillFormProps) {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [billerType, setBillerType] = useState(initialBillerType === 'More' ? '' : initialBillerType);
  const [isCustomMode, setIsCustomMode] = useState(initialBillerType === 'More');
  const [amount, setAmount] = useState('');
  const [consumerId, setConsumerId] = useState('');
  const [receiver, setReceiver] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>('');
  const [isAutopay, setIsAutopay] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [completed, setCompleted] = useState(false);

  const currentCategory = BILL_CATEGORIES.find(c => c.id === billerType);

  const lookupInterval = React.useRef<any>(null);

  const handleLookup = async (val: string) => {
    if (val.length === 10 && /^\d+$/.test(val)) {
      setSearching(true);
      try {
        if (val === profile?.accountNumber) {
          setReceiver(null);
          return;
        }
        const user = await getUserByAccountNumber(val);
        setReceiver(user);
        if (user) {
          // If user found, ensure we are in a "Quick Pay" mode rather than a specific utility
          // but we can still keep the billerType as the user's name for display if needed
          // Actually, let's keep billerType as 'Quick Pay' or the category if it was selected.
        }
      } catch (err) {
        setReceiver(null);
      } finally {
        setSearching(false);
      }
    } else {
      setReceiver(null);
    }
  };

  const handlePay = async () => {
    if (!profile || !amount || !billerType) return;
    setIsProcessing(true);
    setError(null);
    try {
      if (receiver) {
        // Peer-to-Peer Transfer via Quick Pay
        await processTransfer(
          profile.uid,
          receiver.uid,
          parseFloat(amount),
          `Quick Pay to ${receiver.displayName}`,
          pin,
          selectedCardId || undefined,
          isAutopay
        );
      } else {
        // Normal Utility Bill Payment
        await processBillPayment(
          profile.uid,
          billerType,
          parseFloat(amount),
          pin,
          selectedCardId || undefined,
          isAutopay
        );
      }
      showToast(`${receiver ? receiver.displayName : billerType} payment successful`, 'success');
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
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          className="w-24 h-24 bg-green-50 text-green-500 rounded-[2rem] flex items-center justify-center mb-6"
        >
          <CheckCircle2 size={48} />
        </motion.div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight italic mb-2 uppercase">SYCHRONIZED!</h2>
        <p className="text-slate-500 font-medium">Your settlement with {receiver ? receiver.displayName : billerType} has been successfully processed.</p>
        {isAutopay && (
          <p className="mt-4 text-[10px] bg-brand/10 text-brand px-3 py-1 rounded-full font-black uppercase tracking-widest animate-pulse">
            Autopay Module Activated
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white p-8 lg:p-12 rounded-[3rem] border border-slate-100 shadow-soft space-y-8">
        <div className="text-center space-y-2">
          <div className={cn(
            "w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto transition-all relative overflow-hidden",
            receiver ? "bg-brand text-white" : (currentCategory ? `${currentCategory.bg} ${currentCategory.color}` : "bg-brand/10 text-brand")
          )}>
            {receiver ? (
              <div className="text-2xl font-black italic">{receiver.displayName.charAt(0)}</div>
            ) : (
              currentCategory ? <currentCategory.icon size={40} /> : <ShieldCheck size={40} />
            )}
            {searching && (
              <div className="absolute inset-0 bg-brand/20 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
          <h3 className="text-2xl font-black text-slate-900 uppercase italic tracking-tighter">
            {receiver ? receiver.displayName : (isCustomMode ? 'Nexus Billing Protocol' : `${billerType} Settlement`)}
          </h3>
          <p className="text-[10px] text-brand font-black uppercase tracking-[0.2em] opacity-60">
            {receiver ? 'Verified Nexus Account Holder' : (isCustomMode ? 'Select a billing endpoint or enter custom node' : 'Automated Merchant Synchronization')}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-6 rounded-[2.5rem] text-xs font-black uppercase tracking-tight border border-red-100 italic space-y-1">
            <p className="flex items-center"><AlertCircle size={14} className="mr-2" /> PROTOCOL ERROR DETECTED</p>
            <p className="opacity-80 leading-relaxed font-bold">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="space-y-6">
            {!receiver && isCustomMode && (
              <div className="space-y-6">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-3">Select Category</label>
                <div className="grid grid-cols-3 gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                  {BILL_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setBillerType(cat.id);
                        setIsCustomMode(false);
                      }}
                      className={cn(
                        "p-4 rounded-2xl border transition-all flex flex-col items-center space-y-2 group hover:shadow-md",
                        billerType === cat.id ? "bg-brand text-white border-brand scale-95" : "bg-slate-50 border-slate-100 text-slate-400 hover:bg-white hover:border-slate-300"
                      )}
                    >
                      <cat.icon size={20} className={cn(billerType === cat.id ? "text-white" : cat.color)} />
                      <span className="text-[8px] font-black uppercase tracking-tighter truncate w-full text-center">{cat.id}</span>
                    </button>
                   ))}
                  <button
                    onClick={() => {
                      setBillerType('');
                      setIsCustomMode(true);
                    }}
                    className={cn(
                      "p-4 rounded-2xl border transition-all flex flex-col items-center space-y-2 group bg-slate-100 border-dashed border-slate-300 text-slate-400"
                    )}
                  >
                    <MoreHorizontal size={20} />
                    <span className="text-[8px] font-black uppercase tracking-tighter">Custom</span>
                  </button>
                </div>

                {isCustomMode && !BILL_CATEGORIES.some(c => c.id === billerType) && (
                  <Input
                    label="Merchant Name"
                    placeholder="e.g. Netflix, Amazon"
                    value={billerType}
                    onChange={(e) => setBillerType(e.target.value)}
                  />
                )}
              </div>
            )}

            {!receiver && !isCustomMode && (
               <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Selected merchant</span>
                  <button 
                    onClick={() => setIsCustomMode(true)}
                    className="px-3 py-1 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase text-brand hover:bg-brand hover:text-white transition-all shadow-sm"
                  >
                    Change
                  </button>
               </div>
            )}

            <div className="space-y-4 pt-2">
              <Input
                label="Reference ID / Account Number"
                placeholder="Enter ID or 10-digit CID"
                value={consumerId}
                onChange={(e) => {
                  setConsumerId(e.target.value);
                  handleLookup(e.target.value);
                }}
                className={cn(receiver && "border-brand bg-brand/5 focus:bg-brand/10 transition-all font-black tracking-widest")}
                leftIcon={receiver ? <ShieldCheck size={18} className="text-brand" /> : undefined}
              />
              <div className="relative">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">Settlement Value</label>
                <div className="relative group">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black italic">₹</span>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-[2rem] pl-10 pr-4 py-5 text-2xl font-black tracking-tighter focus:bg-white focus:border-brand focus:ring-0 transition-all outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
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
                    {isAutopay && <Check size={10} className="text-brand" strokeWidth={4} />}
                  </div>
                </button>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  <span>Merchant</span>
                  <span className="text-slate-900 font-black italic truncate max-w-[120px]">{receiver ? receiver.displayName : (billerType || '---')}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  <span>Tax (Included)</span>
                  <span className="text-green-600 font-black italic">₹0.00</span>
                </div>
              </div>
            </div>

            <Button 
              className="w-full py-6 text-sm font-black uppercase tracking-widest rounded-[2rem] shadow-huge active:scale-95 transition-transform" 
              disabled={!amount || !consumerId || (!receiver && !billerType) || parseFloat(amount) <= 0 || (!selectedCardId && parseFloat(amount) > (profile?.balance || 0))}
              onClick={() => setShowPinModal(true)}
            >
              Verify & Pay Settlement
            </Button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showPinModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPinModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-[3rem] p-10 shadow-huge text-center space-y-8 border-t-8 border-accent"
            >
              <div className="space-y-2">
                <div className="w-16 h-16 bg-accent/10 text-accent rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <ShieldCheck size={32} />
                </div>
                <h3 className="text-2xl font-black text-accent tracking-tighter uppercase italic">Authorize Sync</h3>
                <p className="text-xs text-slate-500 font-medium">Verify <span className="font-bold text-slate-900">{formatCurrency(parseFloat(amount))}</span> payout to <span className="font-bold italic uppercase">{receiver ? receiver.displayName : billerType}</span></p>
              </div>

              <div className="space-y-6">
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
                      maxLength={6}
                      placeholder="••••••"
                      className="text-center text-4xl tracking-[0.5em] font-black h-20 bg-slate-50 rounded-[1.5rem] border-slate-200"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      autoFocus
                    />
                    
                    <div className="grid grid-cols-2 gap-3">
                       <Button 
                        variant="outline"
                        className="py-4 font-black uppercase tracking-widest text-[10px] rounded-2xl"
                        onClick={() => setShowPinModal(false)}
                       >
                         Abort
                       </Button>
                       <Button 
                        className="py-4 bg-accent hover:bg-accent/90 border-accent font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-lg shadow-accent/20" 
                        isLoading={isProcessing}
                        disabled={pin.length !== 6}
                        onClick={handlePay}
                      >
                        Execute Pay
                      </Button>
                    </div>
                  </>
                )}
                {profile?.pinLocked && (
                  <Button 
                    variant="outline"
                    className="w-full py-4 font-black uppercase tracking-widest text-[10px] rounded-2xl"
                    onClick={() => setShowPinModal(false)}
                  >
                    Close Secure Modal
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
