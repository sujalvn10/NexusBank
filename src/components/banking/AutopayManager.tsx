import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { db } from '../../lib/firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { useToast } from '../ui/Toast';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Smartphone, Wifi, Building, CreditCard, Droplets, Flame, Cpu, Tv, ShieldCheck, Trash2, Pause, Play, Calendar, AlertCircle, User } from 'lucide-react';
import { formatCurrency, cn } from '../../lib/utils';
import { Button } from '../ui/Button';

const BILL_CATEGORIES: Record<string, any> = {
  'Electricity': { icon: Zap, color: 'text-yellow-600', bg: 'bg-yellow-50' },
  'Mobile': { icon: Smartphone, color: 'text-blue-600', bg: 'bg-blue-50' },
  'Internet': { icon: Wifi, color: 'text-purple-600', bg: 'bg-purple-50' },
  'Rent': { icon: Building, color: 'text-green-600', bg: 'bg-green-50' },
  'FastTag': { icon: CreditCard, color: 'text-orange-600', bg: 'bg-orange-50' },
  'Water': { icon: Droplets, color: 'text-cyan-600', bg: 'bg-cyan-50' },
  'Gas': { icon: Flame, color: 'text-red-500', bg: 'bg-red-50' },
  'DTH': { icon: Tv, color: 'text-rose-500', bg: 'bg-rose-50' },
  'Insurance': { icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  'Education': { icon: Cpu, color: 'text-indigo-600', bg: 'bg-indigo-50' },
};

export default function AutopayManager() {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [autopays, setAutopays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.uid) return;

    const q = query(
      collection(db, 'autopayments'),
      where('userId', '==', profile.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAutopays(data);
      setLoading(false);
    }, (error) => {
      console.error("Autopay fetch error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [profile]);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteDoc(doc(db, 'autopayments', id));
      showToast(`Autopay for ${name} cancelled`, 'success');
      setConfirmDeleteId(null);
    } catch (err) {
      showToast('Failed to cancel autopay', 'error');
    }
  };

  const toggleStatus = async (id: string, currentStatus: string, name: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'autopayments', id), { status: newStatus });
      showToast(`Autopay for ${name} ${newStatus}`, 'success');
    } catch (err) {
      showToast(`Failed to ${newStatus === 'active' ? 'resume' : 'pause'} autopay`, 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-4">
        <div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Synchronizing Autopay Manifest...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tighter italic uppercase">Autopay Terminal</h2>
          <p className="text-slate-500 font-medium">Manage your automated settlement protocols</p>
        </div>
        <div className="bg-white px-4 py-2 rounded-2xl border border-slate-100 shadow-sm flex items-center space-x-3">
          <div className="p-2 bg-brand/10 text-brand rounded-xl">
            <ShieldCheck size={18} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400">Total Active</p>
            <p className="text-sm font-black text-slate-900 leading-none">{autopays.filter(a => a.status === 'active').length} Nodes</p>
          </div>
        </div>
      </div>

      {autopays.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-[3rem] p-16 text-center space-y-6">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
            <Calendar size={40} />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-black text-slate-900 uppercase italic tracking-tighter">No Autopay Set</h3>
            <p className="text-slate-400 max-w-xs mx-auto">You haven't authorized any recurring settlement protocols yet.</p>
          </div>
          <p className="text-[10px] font-black uppercase tracking-widest text-brand">Enable Autopay during any bill payment to see it here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          <AnimatePresence>
            {autopays.map((autopay) => {
              const category = autopay.type === 'p2p' 
                ? { icon: User, color: 'text-brand', bg: 'bg-brand/5' }
                : (BILL_CATEGORIES[autopay.billerName] || { icon: Building, color: 'text-slate-600', bg: 'bg-slate-50' });
              
              const Icon = category.icon;

              return (
                <motion.div
                  key={autopay.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className={cn(
                    "relative group bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-soft hover:shadow-xl transition-all overflow-hidden",
                    autopay.status === 'paused' && "opacity-70 grayscale-[0.5]"
                  )}
                >
                  {/* Status Indicator */}
                  <div className="absolute top-6 right-8 flex items-center space-x-2">
                    <span className={cn(
                      "w-2 h-2 rounded-full",
                      autopay.status === 'active' ? "bg-green-500 animate-pulse" : "bg-amber-500"
                    )} />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      {autopay.status}
                    </span>
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center space-x-4">
                      <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner", category.bg, category.color)}>
                        <Icon size={28} />
                      </div>
                      <div>
                        <h4 className="text-xl font-black text-slate-900 tracking-tighter italic uppercase truncate max-w-[120px]">{autopay.billerName}</h4>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                          {autopay.type === 'p2p' ? `Acc: ${autopay.receiverAccount}` : `${autopay.frequency} Sync`}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-4 flex justify-between items-center border border-slate-100">
                      <div>
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Settlement Value</p>
                        <p className="text-lg font-black text-slate-900 italic tracking-tighter">{formatCurrency(autopay.amount)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Next Sweep</p>
                        <p className="text-xs font-bold text-slate-600">
                          {new Date(autopay.nextPaymentDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 pt-2">
                      <Button
                        variant="outline"
                        className={cn(
                          "flex-1 h-12 rounded-xl text-[10px] font-black uppercase tracking-widest",
                          autopay.status === 'active' ? "hover:bg-amber-50 hover:text-amber-600 hover:border-amber-200" : "hover:bg-green-50 hover:text-green-600 hover:border-green-200"
                        )}
                        onClick={() => toggleStatus(autopay.id, autopay.status, autopay.billerName)}
                      >
                        {autopay.status === 'active' ? (
                          <><Pause size={14} className="mr-2" /> Pause</>
                        ) : (
                          <><Play size={14} className="mr-2" /> Resume</>
                        )}
                      </Button>
                      {confirmDeleteId === autopay.id ? (
                        <div className="flex items-center space-x-2 animate-in fade-in slide-in-from-right-4">
                          <Button
                            variant="outline"
                            className="h-12 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            className="h-12 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-200"
                            onClick={() => handleDelete(autopay.id, autopay.billerName)}
                          >
                            Confirm Delete
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="outline"
                          className="h-12 w-12 p-0 rounded-xl text-red-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 border-slate-100 shrink-0"
                          onClick={() => setConfirmDeleteId(autopay.id)}
                        >
                          <Trash2 size={18} />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Decorative element */}
                  <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-slate-50/50 rounded-full group-hover:scale-110 transition-transform duration-500" />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {autopays.length > 0 && (
        <div className="bg-slate-900 rounded-[3rem] p-10 text-white relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8 text-center md:text-left">
            <div className="space-y-4">
              <div className="flex items-center justify-center md:justify-start space-x-3 opacity-60">
                <AlertCircle size={16} />
                <span className="text-[10px] font-black uppercase tracking-[0.3em]">Protocol Warning</span>
              </div>
              <h3 className="text-3xl font-black tracking-tighter italic uppercase leading-none">Automated Liquidity Sweeps</h3>
              <p className="text-slate-400 text-sm max-w-lg font-medium leading-relaxed">
                Autopay sweeps are executed at 00:00 UTC on the scheduled date. Ensure your primary account magnitude or selected credit node has sufficient headspace to prevent protocol rejection.
              </p>
            </div>
            <div className="bg-white/10 p-6 rounded-[2rem] border border-white/10 backdrop-blur-md">
              <p className="text-[10px] font-black uppercase tracking-widest text-brand mb-2">Current System Time</p>
              <p className="text-2xl font-mono font-bold tracking-widest">{new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })} UTC</p>
            </div>
          </div>
          
          {/* Background pattern */}
          <div className="absolute top-0 right-0 w-full h-full opacity-5 pointer-events-none">
            <div className="absolute top-4 right-4"><Cpu size={120} /></div>
          </div>
        </div>
      )}
    </div>
  );
}
