import React, { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import { useAuth } from '../AuthContext';
import { TransactionRecord } from '../../types';
import { formatCurrency, cn } from '../../lib/utils';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  Search,
  Filter,
  Download,
  Clock,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../ui/Button';

export default function TransactionHistory() {
  const { profile } = useAuth();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'transfer' | 'bill_payment' | 'deposit' | 'withdrawal'>('all');

  useEffect(() => {
    if (!profile) return;

    // Listen for transactions where user is either sender or receiver
    const q1 = query(
      collection(db, 'transactions'),
      where('senderId', '==', profile.uid),
      orderBy('timestamp', 'desc'),
      limit(100)
    );

    const q2 = query(
      collection(db, 'transactions'),
      where('receiverId', '==', profile.uid),
      orderBy('timestamp', 'desc'),
      limit(100)
    );

    const unsub1 = onSnapshot(q1, (snapshot) => {
      const ts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TransactionRecord));
      setTransactions(prev => {
        const others = prev.filter(p => !ts.some(t => t.id === p.id) && p.receiverId === profile.uid);
        const combined = [...ts, ...others].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        return combined;
      });
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'transactions');
    });

    const unsub2 = onSnapshot(q2, (snapshot) => {
      const ts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TransactionRecord));
      setTransactions(prev => {
        const others = prev.filter(p => !ts.some(t => t.id === p.id) && p.senderId === profile.uid);
        const combined = [...ts, ...others].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        return combined;
      });
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'transactions');
    });

    return () => {
      unsub1();
      unsub2();
    };
  }, [profile]);

  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    let result = transactions;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(tx => 
        tx.senderName.toLowerCase().includes(term) || 
        tx.receiverName.toLowerCase().includes(term) ||
        tx.senderAccount.toLowerCase().includes(term) ||
        tx.receiverAccount.toLowerCase().includes(term) ||
        tx.id.toLowerCase().includes(term) ||
        tx.amount.toString().includes(term)
      );
    }

    if (filterType !== 'all') {
      result = result.filter(tx => tx.type === filterType);
    }

    setFilteredTransactions(result);
  }, [transactions, searchTerm, filterType]);

  const downloadCSV = () => {
    if (filteredTransactions.length === 0) return;

    const headers = ['ID', 'Type', 'Sender', 'Sender Account', 'Receiver', 'Receiver Account', 'Amount', 'Description', 'Status', 'Timestamp'];
    const rows = filteredTransactions.map(tx => [
      tx.id,
      tx.type,
      tx.senderName,
      tx.senderAccount,
      tx.receiverName,
      tx.receiverAccount,
      tx.amount,
      tx.description,
      tx.status,
      tx.timestamp
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nexus_ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <Clock size={40} className="text-slate-200 animate-spin" />
        <p className="text-slate-400 font-black uppercase tracking-widest italic animate-pulse">Syncing Chain State...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-2 no-print">
        <div className="space-y-1">
          <h2 className="text-2xl font-black italic text-slate-900 tracking-tighter flex items-center">
            <Clock className="mr-3 text-brand" size={28} /> TRANSACTION LEDGER
          </h2>
          <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Nexus Verification Protocol active</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72 group">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors" />
            <input 
              placeholder="Search by name, account, or ref..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2.5 border-2 border-slate-100 rounded-2xl bg-white text-sm focus:outline-none focus:border-brand/30 w-full font-bold transition-all"
            />
          </div>
          <select 
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-4 py-2.5 border-2 border-slate-100 rounded-2xl bg-white text-xs font-black uppercase tracking-widest focus:outline-none focus:border-brand/30 cursor-pointer"
          >
            <option value="all">Every Movement</option>
            <option value="transfer">Transfers</option>
            <option value="deposit">Deposits</option>
            <option value="withdrawal">Withdrawals</option>
            <option value="bill_payment">Utility Payments</option>
          </select>
          <button 
            onClick={downloadCSV}
            className="px-4 py-2.5 bg-slate-900 text-white rounded-2xl flex items-center hover:bg-slate-800 transition-all font-black uppercase tracking-widest text-[10px] group shadow-lg shadow-slate-900/10 active:scale-95"
          >
            <Download size={16} className="mr-2 group-hover:-translate-y-0.5 transition-transform" /> Export
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-soft overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] italic">Identity / Protocol</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] italic">Relational Endpoint</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] italic">Temporal Data</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] italic text-right">Liquidity Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-10 py-32 text-center">
                    <div className="space-y-4 max-w-xs mx-auto">
                      <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                        <Clock size={40} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-400 font-black uppercase tracking-widest italic text-sm">No Signal Detected</p>
                        <p className="text-xs text-slate-300 font-medium leading-relaxed">No matching transactions exist within the specified filter parameters.</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const isExpense = tx.senderId === profile?.uid;
                  return (
                    <motion.tr 
                      key={tx.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-slate-50 transition-all group cursor-pointer"
                    >
                      <td className="px-10 py-6">
                        <div className="flex items-center space-x-5">
                          <div className={cn(
                            "w-14 h-14 rounded-[1.25rem] flex items-center justify-center transition-all group-hover:scale-105 group-hover:rotate-6 shadow-sm",
                            isExpense ? "bg-red-50 text-red-500" : "bg-green-50 text-green-600"
                          )}>
                            {isExpense ? <ArrowUpRight size={24} /> : <ArrowDownLeft size={24} />}
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900 tracking-tighter truncate max-w-[150px] uppercase italic">{tx.type.replace('_', ' ')}</p>
                            <p className="text-[10px] font-mono font-black text-slate-300 uppercase tracking-widest">SID: {tx.id.slice(0, 8)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-10 py-6">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-slate-300">
                             <User className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-800 tracking-tighter italic">
                              {isExpense ? tx.receiverName : tx.senderName}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono tracking-tighter uppercase">
                              CID: {isExpense ? tx.receiverAccount : tx.senderAccount}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-10 py-6">
                        <p className="text-xs font-black text-slate-600 uppercase italic tracking-tighter">{new Date(tx.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{new Date(tx.timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</p>
                      </td>
                      <td className="px-10 py-6 text-right">
                        <span className={cn(
                          "text-2xl font-black tracking-tighter italic",
                          isExpense ? "text-slate-900" : "text-green-600"
                        )}>
                          {isExpense ? '-' : '+'}{formatCurrency(tx.amount)}
                        </span>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedTx && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedTx(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md no-print"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[3rem] p-10 shadow-huge border border-slate-100 overflow-hidden print:shadow-none print:border-none print:w-full print:max-w-none print:p-0 print-container"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-brand no-print" />
              
              {/* Certified Stamp for Print */}
              <div className="hidden print:block absolute top-10 right-10 border-4 border-green-500/30 text-green-500/30 font-black italic px-4 py-2 rounded-xl text-3xl rotate-12 pointer-events-none uppercase tracking-tighter">
                Certified
              </div>

              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <div className={cn(
                    "w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto text-white shadow-xl italic font-black text-3xl",
                    selectedTx.senderId === profile?.uid ? "bg-slate-900" : "bg-green-500"
                  )}>
                    {selectedTx.senderId === profile?.uid ? <ArrowUpRight size={32} /> : <ArrowDownLeft size={32} />}
                  </div>
                  <h3 className="text-2xl font-black uppercase italic tracking-tighter">{selectedTx.type.replace('_', ' ')}</h3>
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.25em]">Nexus Certification Protocol</p>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-center bg-slate-50 p-6 rounded-[2rem] border border-slate-100 print:bg-white print:border-slate-200">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Liquid Value</span>
                    <span className="text-3xl font-black italic tracking-tighter text-slate-900">{formatCurrency(selectedTx.amount)}</span>
                  </div>

                  <div className="space-y-4 px-2">
                    <div className="flex justify-between items-start">
                      <div className="space-y-0.5">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Origin Node</p>
                        <p className="text-xs font-black italic uppercase">{selectedTx.senderName}</p>
                        <p className="text-[10px] font-mono text-slate-400">#{selectedTx.senderAccount}</p>
                      </div>
                      <div className="text-right space-y-0.5">
                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Endpoint Node</p>
                        <p className="text-xs font-black italic uppercase">{selectedTx.receiverName}</p>
                        <p className="text-[10px] font-mono text-slate-400">#{selectedTx.receiverAccount}</p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-50 space-y-2 print:border-slate-200">
                       <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Protocol Details</p>
                       <p className="text-xs font-medium text-slate-600 leading-relaxed italic">"{selectedTx.description}"</p>
                    </div>

                    <div className="pt-4 border-t border-slate-50 flex justify-between gap-4 print:border-slate-200">
                       <div>
                         <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Auth Signature</p>
                         <p className="text-[9px] font-mono text-slate-500 uppercase">{selectedTx.id}</p>
                       </div>
                       <div className="text-right">
                         <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">Validation Time</p>
                         <p className="text-[9px] font-mono text-slate-500 uppercase">{new Date(selectedTx.timestamp).toLocaleString()}</p>
                       </div>
                    </div>
                  </div>
                </div>

                <div className="flex space-x-3 pt-4 no-print">
                   <Button 
                    className="flex-1 py-4 uppercase font-black tracking-widest text-[10px] rounded-2xl shadow-lg shadow-brand/20"
                    onClick={() => {
                        window.print();
                    }}
                  >
                    Print Voucher
                   </Button>
                   <Button 
                    variant="outline"
                    className="flex-1 py-4 uppercase font-black tracking-widest text-[10px] rounded-2xl"
                    onClick={() => setSelectedTx(null)}
                   >
                     Close Ledger
                   </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
