import React, { useEffect, useState, useMemo } from 'react';
import { collection, onSnapshot, doc, updateDoc, runTransaction, query, where, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import { UserProfile, TransactionRecord, Card, RequestStatus } from '../../types';
import { formatCurrency } from '../../lib/utils';
import { 
  Users, 
  ArrowLeft,
  Search,
  Database,
  ArrowRightLeft,
  CreditCard,
  Check,
  X,
  Activity,
  BarChart3,
  ExternalLink,
  Wallet,
  PlusCircle,
  MoreVertical,
  Calendar,
  Filter,
  Shield,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  LayoutGrid,
  List
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Link } from 'react-router-dom';
import { updateCardRequestStatus } from '../../lib/cards';
import { motion, AnimatePresence } from 'motion/react';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { cn } from '../../lib/utils';

type AdminTab = 'analytics' | 'entities' | 'ledger' | 'governance';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntity, setSelectedEntity] = useState<UserProfile | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const u = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setUsers(u);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    const qTx = query(collection(db, 'transactions'), orderBy('timestamp', 'desc'));
    const unsubTx = onSnapshot(qTx, (snapshot) => {
      const t = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TransactionRecord));
      setTransactions(t);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'transactions');
    });

    const unsubCards = onSnapshot(collection(db, 'cards'), (snapshot) => {
      const c = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Card));
      setAllCards(c);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'cards');
    });

    return () => {
      unsubUsers();
      unsubTx();
      unsubCards();
    };
  }, []);

  const stats = useMemo(() => {
    const totalBalance = users.reduce((sum, user) => sum + (user.balance || 0), 0);
    const totalTransactions = transactions.length;
    const pendingCards = allCards.filter(c => c.requestStatus === 'pending').length;
    
    // Sort transactions for charts
    const sortedTxs = [...transactions].sort((a,b) => a.timestamp.localeCompare(b.timestamp));

    // Chart data processing
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return date.toISOString().split('T')[0];
    }).reverse();

    const chartData = last7Days.map(date => {
      const dayTxs = sortedTxs.filter(tx => tx.timestamp.startsWith(date));
      return {
        date: date.slice(5),
        volume: dayTxs.reduce((sum, tx) => sum + tx.amount, 0),
        count: dayTxs.length
      };
    });

    const typeDistribution = [
      { name: 'Transfer', value: transactions.filter(t => t.type === 'transfer').length, color: '#4ADE80' },
      { name: 'Bill Pay', value: transactions.filter(t => t.type === 'bill_payment').length, color: '#60A5FA' },
      { name: 'Deposit', value: transactions.filter(t => t.type === 'deposit').length, color: '#FCD34D' },
      { name: 'Withdraw', value: transactions.filter(t => t.type === 'withdrawal').length, color: '#F87171' },
    ].filter(d => d.value > 0);

    return { totalBalance, totalUsers: users.length, totalTransactions, pendingCards, chartData, typeDistribution };
  }, [users, transactions, allCards]);

  const filteredUsers = users.filter(u => 
    u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.accountNumber.includes(searchQuery)
  );

  const [sortConfig, setSortConfig] = useState<{ key: keyof TransactionRecord | 'timestamp'; direction: 'asc' | 'desc' }>({ key: 'timestamp', direction: 'desc' });
  const [showManifestModal, setShowManifestModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  useEffect(() => {
    const qAudit = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'));
    const unsubAudit = onSnapshot(qAudit, (snapshot) => {
      const logs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAuditLogs(logs);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'audit_logs');
    });
    return () => unsubAudit();
  }, []);

  const logAudit = async (action: string, target: string, details: string) => {
    try {
      await runTransaction(db, async (transaction) => {
        const auditRef = doc(collection(db, 'audit_logs'));
        transaction.set(auditRef, {
          action,
          target,
          details,
          timestamp: new Date().toISOString()
        });
      });
    } catch (e) {
      console.error("Audit log failed", e);
    }
  };

  const filteredLedger = useMemo(() => {
    let result = transactions.filter(t => {
      const matchesSearch = searchQuery === '' || 
        t.senderName?.toLowerCase().includes(searchQuery.toLowerCase()) || 
        t.receiverName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.id.includes(searchQuery);
      const matchesType = filterType === 'all' || t.type === filterType;
      return matchesSearch && matchesType;
    });

    result.sort((a, b) => {
      if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
      if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [transactions, searchQuery, filterType, sortConfig]);

  const requestSort = (key: keyof TransactionRecord | 'timestamp') => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleCardRequest = async (cardId: string, status: RequestStatus) => {
    try {
      await updateCardRequestStatus(cardId, status);
      await logAudit('CARD_AUTHORIZATION', cardId, `Request status modulated to ${status}.`);
    } catch (err: any) {
      alert("Terminal Error: Card Request Modulation Failed.\n" + err.message);
    }
  };

  const handleDeposit = async (userId: string, currentBalance: number, userName: string, accountNumber: string) => {
    const amountStr = prompt(`[TERMINAL] Input magnitude for asset injection [${userName}]:`);
    if (!amountStr || isNaN(parseFloat(amountStr))) return;
    const amount = parseFloat(amountStr);
    
    try {
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', userId);
        const transRef = doc(collection(db, 'transactions'));
        
        transaction.update(userRef, {
          balance: currentBalance + amount
        });

        transaction.set(transRef, {
          senderId: 'NEXUS_SYSTEM',
          senderAccount: 'SYSTEM_RESERVE',
          senderName: 'Nexus System Reserve',
          receiverId: userId,
          receiverAccount: accountNumber,
          receiverName: userName,
          amount,
          description: 'Autonomous Asset Relocation',
          type: 'deposit',
          status: 'success',
          timestamp: new Date().toISOString()
        });
      });
      await logAudit('SYNC_GRANT', userName, `Injected ${formatCurrency(amount)} magnitude.`);
    } catch (err: any) {
      alert("Terminal Error: Transaction Sync Failure.\n" + err.message);
    }
  };

  const handleBlockUser = async (userId: string, currentRole: string) => {
    const action = currentRole === 'blocked' ? 'RE-SYNC' : 'ISOLATE';
    if (!confirm(`[PROTOCOL] Confirm entity ${action} [UID: ${userId.slice(0,8)}]?`)) return;
    try {
      const userRef = doc(db, 'users', userId);
      const newRole = currentRole === 'blocked' ? 'user' : 'blocked';
      await updateDoc(userRef, {
        role: newRole
      });
      await logAudit(action, userId, `Role modulated from ${currentRole} to ${newRole}`);
    } catch (err: any) {
      alert("Terminal Error: Role Modulation Failed.\n" + err.message);
    }
  };

  const [broadcastMessage, setBroadcastMessage] = useState('');
  const handleBroadcast = async () => {
    if (!broadcastMessage.trim()) return;
    try {
      await runTransaction(db, async (transaction) => {
        const broadcastRef = doc(collection(db, 'broadcasts'));
        transaction.set(broadcastRef, {
          message: broadcastMessage,
          timestamp: new Date().toISOString(),
          type: 'system_alert',
          priority: 'high'
        });
      });
      setBroadcastMessage('');
      alert("[PROTOCOL] Transmission Successful. Broadcast is now propagating through Nexus nodes.");
    } catch (err: any) {
      alert("Terminal Error: Transmission Failed.\n" + err.message);
    }
  };

  const menuItems = [
    { id: 'analytics', label: 'Monitor', icon: BarChart3, desc: 'Global performance' },
    { id: 'entities', label: 'Entities', icon: Users, desc: 'Nexus citizen registry' },
    { id: 'ledger', label: 'Ledger', icon: ArrowRightLeft, desc: 'All synchronized events' },
    { id: 'governance', label: 'Governance', icon: Shield, desc: 'Access Control & Cards' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center font-mono">
        <div className="space-y-6 text-center">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="w-12 h-12 border-2 border-brand border-t-transparent rounded-full mx-auto"
          />
          <div className="space-y-1">
            <p className="text-brand text-xs uppercase tracking-[0.4em] font-black">Decrypting Terminal</p>
            <p className="text-white/20 text-[10px] animate-pulse">Establishing secure link...</p>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmitManifest = async (data: any) => {
    try {
      await runTransaction(db, async (transaction) => {
        const transRef = doc(collection(db, 'transactions'));
        const senderRef = data.senderId !== 'NEXUS_SYSTEM' ? doc(db, 'users', data.senderId) : null;
        const receiverRef = doc(db, 'users', data.receiverId);

        if (senderRef) {
          const senderDoc = await transaction.get(senderRef);
          if (senderDoc.exists()) {
            transaction.update(senderRef, { balance: senderDoc.data().balance - data.amount });
          }
        }

        const receiverDoc = await transaction.get(receiverRef);
        if (receiverDoc.exists()) {
          transaction.update(receiverRef, { balance: receiverDoc.data().balance + data.amount });
        }

        transaction.set(transRef, {
          ...data,
          status: 'success',
          timestamp: new Date().toISOString()
        });
      });
      await logAudit('MANIFEST_ENTRY', data.receiverName, `Direct entry of ${formatCurrency(data.amount)} from ${data.senderName}`);
      setShowManifestModal(false);
      alert("[PROTOCOL] Manifest Synchronized.");
    } catch (err: any) {
      alert("Manifest Error: Failed to sync entry.\n" + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans flex selection:bg-brand selection:text-black">
      {/* Sidebar */}
      <aside className="w-80 border-r border-white/5 bg-[#050505] flex flex-col hidden lg:flex sticky top-0 h-screen">
        <div className="p-10 space-y-12">
          <div className="space-y-1 group">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-8 bg-brand rounded-full group-hover:h-10 transition-all" />
              <h1 className="text-3xl font-black italic tracking-tighter uppercase leading-none">Nexus<br/>Admin</h1>
            </div>
            <p className="text-[10px] text-white/30 font-bold uppercase tracking-[0.4em] pl-4">Terminal L3 Access</p>
          </div>

          <nav className="space-y-4">
            {menuItems.map(item => (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id as AdminTab); setSearchQuery(''); }}
                className={cn(
                  "w-full group flex items-start space-x-4 px-6 py-5 rounded-[2rem] transition-all text-left",
                  activeTab === item.id 
                    ? "bg-brand text-black shadow-2xl shadow-brand/20 scale-105" 
                    : "text-white/40 hover:text-white hover:bg-white/5"
                )}
              >
                <div className={cn(
                   "p-2 rounded-xl",
                   activeTab === item.id ? "bg-black/10" : "bg-white/5 group-hover:bg-white/10"
                )}>
                  <item.icon size={20} />
                </div>
                <div className="space-y-0.5">
                  <span className="font-black uppercase text-xs tracking-wider block">{item.label}</span>
                  <span className={cn(
                    "text-[9px] font-medium block opacity-60",
                    activeTab === item.id ? "text-black" : "text-white/40"
                  )}>{item.desc}</span>
                </div>
                {item.id === 'governance' && stats.pendingCards > 0 && (
                  <span className="ml-auto bg-amber-400 text-black px-2 py-0.5 rounded-full text-[9px] font-black animate-bounce">
                    {stats.pendingCards}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-8 space-y-6">
          <div className="bg-white/5 p-5 rounded-3xl border border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_10px_#22c55e]" />
                <p className="text-[10px] font-black text-white/50 uppercase tracking-tighter">System Core</p>
              </div>
              <span className="text-[8px] font-mono text-white/20">v2.4.9</span>
            </div>
            <div className="space-y-1">
              <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: '88%' }}
                  className="h-full bg-brand"
                />
              </div>
              <p className="text-[8px] text-white/20 font-mono text-right">CPU LOAD: 12%</p>
            </div>
          </div>
          <Link to="/" className="w-full flex items-center justify-center space-x-3 px-6 py-4 rounded-2xl bg-white/5 text-white/40 hover:text-white hover:bg-red-500/10 hover:text-red-500 transition-all text-xs font-black uppercase tracking-widest border border-white/5">
            <ArrowLeft size={16} />
            <span>Abort Session</span>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-x-hidden p-8 lg:p-12 space-y-12 pb-32 lg:pb-12">
        {/* Mobile Nav Trigger (Simple Tab Switcher for mobile) */}
        <div className="lg:hidden flex overflow-x-auto pb-4 gap-2 scrollbar-none">
          {menuItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as AdminTab)}
              className={cn(
                "flex-none px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all",
                activeTab === item.id 
                  ? "bg-brand text-black shadow-lg shadow-brand/20" 
                  : "bg-white/5 text-white/40 border border-white/5"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Top Header & Search */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1">
            <h2 className="text-5xl font-black italic tracking-tighter uppercase">{activeTab}</h2>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 py-1 px-3 bg-brand/10 border border-brand/20 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-brand animate-ping" />
                <span className="text-[9px] font-black text-brand uppercase tracking-widest">Master Node Link Established</span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
            {activeTab !== 'analytics' && (
              <div className="relative group flex-1 md:flex-none md:w-80">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-brand transition-colors" size={18} />
                <input 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeTab}...`} 
                  className="w-full bg-white/5 border border-white/5 rounded-2xl pl-12 pr-6 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:bg-white/10 transition-all font-medium"
                />
              </div>
            )}
            <div className="flex items-center space-x-4">
              <div className="hidden sm:flex items-center space-x-3 text-white/20">
                <Clock size={16} />
                <span className="text-[10px] font-mono font-bold uppercase">{new Date().toLocaleTimeString()}</span>
              </div>
              <Link 
                to="/" 
                className="flex items-center space-x-2 px-6 py-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-full transition-all text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-500/10"
              >
                <X size={14} />
                <span>Exit Terminal</span>
              </Link>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="space-y-12"
          >
            {activeTab === 'analytics' && (
              <div className="space-y-12">
                {/* Stats Dashboard */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-8">
                  {[
                    { label: 'Asset Reserve', value: formatCurrency(stats.totalBalance), sub: 'Total Nexus Liquidity', icon: Wallet, color: 'text-brand', bg: 'bg-brand/10' },
                    { label: 'Validated Entities', value: stats.totalUsers, sub: 'Active Citizen Core', icon: Users, color: 'text-white', bg: 'bg-white/5' },
                    { label: 'Synchronizations', value: stats.totalTransactions, sub: 'Global Event History', icon: ArrowRightLeft, color: 'text-accent', bg: 'bg-accent/10' },
                    { label: 'Pending Authority', value: stats.pendingCards, sub: 'Awaiting Card Issuance', icon: CreditCard, color: 'text-amber-400', bg: 'bg-amber-400/10' },
                  ].map(stat => (
                    <div key={stat.label} className="group bg-white/5 border border-white/5 p-8 rounded-[2.5rem] space-y-6 hover:bg-white/[0.07] transition-all hover:-translate-y-1">
                      <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center", stat.bg)}>
                        <stat.icon className={stat.color} size={28} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-white/20 text-[10px] font-black uppercase tracking-[0.2em]">{stat.label}</p>
                        <h4 className="text-3xl font-black italic tracking-tight">{stat.value}</h4>
                        <p className="text-white/10 text-[9px] font-bold uppercase tracking-widest">{stat.sub}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Performance Grids */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                  {/* Volume Chart */}
                  <div className="xl:col-span-2 bg-[#050505] border border-white/5 p-10 rounded-[3rem] space-y-8 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:scale-110 transition-transform">
                      <BarChart3 size={200} />
                    </div>
                    <div className="flex items-center justify-between relative z-10">
                      <div>
                        <h4 className="font-black italic uppercase text-2xl tracking-tighter">Event Magnitude</h4>
                        <p className="text-white/30 text-xs uppercase font-bold tracking-widest">Financial synchronization volume (INR)</p>
                      </div>
                    </div>
                    <div className="h-[350px] w-full relative z-10">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={stats.chartData}>
                          <defs>
                            <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#4ADE80" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="#4ADE80" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                          <XAxis dataKey="date" stroke="#ffffff20" fontSize={10} tickLine={false} axisLine={false} />
                          <YAxis stroke="#ffffff20" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v/1000}k`} />
                          <Tooltip 
                            cursor={{ stroke: '#4ADE8020', strokeWidth: 2 }}
                            contentStyle={{ backgroundColor: '#000', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', padding: '16px' }}
                            itemStyle={{ color: '#4ADE80', fontWeight: 'bold' }}
                          />
                          <Area type="monotone" dataKey="volume" stroke="#4ADE80" fillOpacity={1} fill="url(#colorVolume)" strokeWidth={4} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Distribution */}
                  <div className="bg-[#050505] border border-white/5 p-10 rounded-[3rem] space-y-8 flex flex-col items-center justify-center">
                    <div className="text-center">
                      <h4 className="font-black italic uppercase text-2xl tracking-tighter">Event Class</h4>
                      <p className="text-white/30 text-xs uppercase font-bold tracking-widest">Type-based distribution</p>
                    </div>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={stats.typeDistribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={70}
                            outerRadius={100}
                            paddingAngle={10}
                            dataKey="value"
                            stroke="none"
                          >
                            {stats.typeDistribution.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#000', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-4 w-full">
                      {stats.typeDistribution.map((t) => (
                        <div key={t.name} className="flex items-center space-x-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: t.color }} />
                          <span className="text-[10px] font-bold text-white/50 uppercase">{t.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* System Controls */}
                <div className="bg-white/5 border border-white/10 rounded-[3rem] p-10 flex flex-col md:flex-row items-center justify-between gap-10 relative overflow-hidden">
                   <div className="absolute top-0 left-0 w-full h-full bg-brand/5 pointer-events-none opacity-50 border-t border-brand/20" />
                   <div className="space-y-4 relative z-10 w-full">
                     <div className="flex items-center space-x-3">
                       <ShieldAlert className="text-amber-400" />
                       <h4 className="text-2xl font-black italic uppercase tracking-tighter">Protocol Broadcast</h4>
                     </div>
                     <p className="text-white/40 text-sm max-w-xl">Transmit high-priority administrative alerts to all synchronized entity terminals within the Nexus network.</p>
                     <div className="flex space-x-4">
                       <input 
                         value={broadcastMessage}
                         onChange={(e) => setBroadcastMessage(e.target.value)}
                         placeholder="System message content..."
                         className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand"
                       />
                       <Button 
                         onClick={handleBroadcast}
                         className="bg-brand text-black font-black uppercase text-xs px-8"
                       >
                         Transmit
                       </Button>
                     </div>
                   </div>
                </div>
              </div>
            )}

            {activeTab === 'entities' && (
              <div className="space-y-8">
                <div className="flex items-center justify-between">
                  <div className="flex bg-white/5 p-1.5 rounded-2xl border border-white/5">
                    <button 
                      onClick={() => setViewMode('grid')}
                      className={cn("p-3 rounded-xl transition-all", viewMode === 'grid' ? "bg-white/10 text-white shadow-xl" : "text-white/20 hover:text-white/40")}
                    >
                      <LayoutGrid size={20} />
                    </button>
                    <button 
                      onClick={() => setViewMode('list')}
                      className={cn("p-3 rounded-xl transition-all", viewMode === 'list' ? "bg-white/10 text-white shadow-xl" : "text-white/20 hover:text-white/40")}
                    >
                      <List size={20} />
                    </button>
                  </div>
                  <Button 
                    onClick={() => setShowManifestModal(true)}
                    className="bg-white text-black font-black uppercase text-xs tracking-widest rounded-2xl px-8 hover:bg-brand transition-all"
                  >
                    <PlusCircle className="mr-2" size={18} /> Direct Manifest Entry
                  </Button>
                </div>

                <div className={cn(
                  "grid gap-8",
                  viewMode === 'grid' ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1"
                )}>
                  {filteredUsers.map(user => (
                    <motion.div 
                      layout
                      key={user.uid}
                      onClick={() => setSelectedEntity(user)}
                      className={cn(
                        "bg-white/5 border border-white/5 p-8 space-y-8 hover:bg-white/[0.07] transition-all group cursor-pointer",
                        viewMode === 'grid' ? "rounded-[3rem]" : "rounded-3xl flex items-center justify-between space-y-0"
                      )}
                    >
                      <div className="flex items-center space-x-6">
                        <div className="w-16 h-16 bg-white/10 rounded-[2rem] flex items-center justify-center group-hover:scale-110 transition-transform relative">
                          <span className="text-2xl font-black">{user.displayName[0]}</span>
                          {user.role === 'admin' && (
                            <div className="absolute -top-1 -right-1 bg-brand p-1 rounded-full text-black shadow-lg">
                              <Check size={10} strokeWidth={4} />
                            </div>
                          )}
                          {user.role === 'blocked' && (
                            <div className="absolute -top-1 -right-1 bg-red-500 p-1 rounded-full text-white shadow-lg">
                              <X size={10} strokeWidth={4} />
                            </div>
                          )}
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-xl font-bold tracking-tight">{user.displayName}</h4>
                          <div className="flex items-center space-x-3 text-[10px] text-white/30 font-mono font-bold uppercase tracking-tighter">
                            <span>CID: {user.accountNumber}</span>
                            <span className="w-1 h-1 rounded-full bg-white/20" />
                            <span>{user.email}</span>
                          </div>
                        </div>
                      </div>

                      <div className={cn(
                        "flex flex-col gap-1",
                        viewMode === 'grid' ? "" : "text-right"
                      )}>
                        <p className="text-[9px] text-white/20 font-black uppercase tracking-[0.2em]">Validated Balance</p>
                        <h5 className="text-2xl font-black italic tracking-tighter text-accent">{formatCurrency(user.balance || 0)}</h5>
                      </div>

                      {viewMode === 'grid' && (
                        <div className="flex space-x-4 pt-4">
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleDeposit(user.uid, user.balance || 0, user.displayName, user.accountNumber); }}
                            className="flex-1 bg-white hover:bg-brand hover:text-black py-4 rounded-3xl text-[10px] font-black uppercase tracking-widest transition-all"
                          >
                            Sync Grant
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleBlockUser(user.uid, user.role); }}
                            className={cn(
                              "flex-1 py-4 rounded-3xl text-[10px] font-black uppercase tracking-widest transition-all",
                              user.role === 'blocked' ? "bg-red-500 text-white" : "bg-white/10 text-white/40 hover:bg-white/20 hover:text-white"
                            )}
                          >
                            {user.role === 'blocked' ? 'Liberate' : 'Isolate'}
                          </button>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'ledger' && (
              <div className="space-y-8">
                <div className="flex items-center justify-between bg-white/5 border border-white/5 p-6 rounded-[2.5rem]">
                  <div className="flex items-center space-x-8">
                    <div className="flex items-center space-x-3 px-6 py-3 bg-black/40 rounded-2xl border border-white/5">
                      <Filter size={14} className="text-white/20" />
                      <select 
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="bg-transparent text-xs font-black uppercase tracking-wider text-white/60 focus:outline-none focus:text-white cursor-pointer"
                      >
                        <option value="all">ALL CLASSES</option>
                        <option value="transfer">TRANSFERS</option>
                        <option value="deposit">DEPOSITS</option>
                        <option value="withdrawal">WITHDRAWALS</option>
                        <option value="bill_payment">PAYMENTS</option>
                      </select>
                    </div>
                    <div className="text-white/20 text-[10px] font-bold uppercase tracking-widest">
                      Displaying {filteredLedger.length} events
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <Button 
                      onClick={() => setShowAuditModal(true)}
                      className="bg-white/5 hover:bg-white/10 text-white/60 border border-white/5 rounded-2xl text-[10px] font-black uppercase"
                    >
                      <Database className="mr-2" size={14} /> Audit Trail
                    </Button>
                  </div>
                </div>

                <div className="bg-[#050505] border border-white/10 rounded-[3rem] overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-[#0a0a0a] text-white/30 text-[10px] font-black uppercase tracking-[0.25em]">
                      <tr>
                        <th className="px-10 py-8 cursor-pointer hover:text-brand transition-colors" onClick={() => requestSort('id')}>
                          Event Signature {sortConfig.key === 'id' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th className="px-10 py-8 cursor-pointer hover:text-brand transition-colors" onClick={() => requestSort('type')}>
                          Class {sortConfig.key === 'type' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th className="px-10 py-8 cursor-pointer hover:text-brand transition-colors" onClick={() => requestSort('senderName')}>
                          Interaction Vectors {sortConfig.key === 'senderName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th className="px-10 py-8 cursor-pointer hover:text-brand transition-colors" onClick={() => requestSort('amount')}>
                          Magnitude {sortConfig.key === 'amount' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th className="px-10 py-8 cursor-pointer hover:text-brand transition-colors" onClick={() => requestSort('timestamp')}>
                          Timestamp {sortConfig.key === 'timestamp' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th className="px-10 py-8 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                      {filteredLedger.map(tx => (
                        <tr 
                          key={tx.id} 
                          className="hover:bg-brand/5 transition-all group cursor-pointer" 
                          onClick={() => alert(`[METADATA] HASH: ${tx.id}\nSOURCE: ${tx.senderName}\nTARGET: ${tx.receiverName}\nAMOUNT: ${formatCurrency(tx.amount)}\nDESCRIPTOR: ${tx.description}`)}
                        >
                          <td className="px-10 py-6 text-white/20 group-hover:text-brand transition-colors">
                            {tx.id.slice(0, 16)}...
                          </td>
                          <td className="px-10 py-6">
                            <span className={cn(
                              "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                              tx.type === 'deposit' ? "bg-green-500/10 text-green-400" : 
                              tx.type === 'withdrawal' ? "bg-red-500/10 text-red-500" :
                              "bg-white/10 text-white/60"
                            )}>
                              {tx.type}
                            </span>
                          </td>
                          <td className="px-10 py-6">
                            <div className="flex items-center space-x-4">
                              <div className="text-white font-bold group-hover:translate-x-1 transition-transform">{tx.senderName || 'RESERVE'}</div>
                              <ArrowRightLeft size={12} className="text-white/10" />
                              <div className="text-white/40">{tx.receiverName}</div>
                            </div>
                          </td>
                          <td className="px-10 py-6 font-black text-white group-hover:scale-110 transition-transform origin-left">
                             {tx.amount > 10000 && <ShieldAlert size={12} className="inline mr-2 text-amber-500 mb-0.5" />}
                             {formatCurrency(tx.amount)}
                          </td>
                          <td className="px-10 py-6 text-white/20 uppercase tracking-tighter">
                            {new Date(tx.timestamp).toLocaleString()}
                          </td>
                          <td className="px-10 py-6 text-right">
                            <span className="text-green-500 font-bold group-hover:animate-pulse">STABLE_ACK</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'governance' && (
              <div className="space-y-12">
                {/* Authority Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="bg-white/5 border border-white/5 p-8 rounded-[2.5rem] space-y-4">
                    <p className="text-white/20 text-xs font-black uppercase tracking-widest">Total Active Nodes</p>
                    <h4 className="text-4xl font-black italic tracking-tighter">{allCards.filter(c => c.status === 'active').length}</h4>
                  </div>
                  <div className="bg-white/5 border border-white/5 p-8 rounded-[2.5rem] space-y-4">
                    <p className="text-white/20 text-xs font-black uppercase tracking-widest">Awaiting Validation</p>
                    <h4 className="text-4xl font-black italic tracking-tighter text-amber-500">{stats.pendingCards}</h4>
                  </div>
                  <div className="bg-white/5 border border-white/5 p-8 rounded-[2.5rem] space-y-4 text-brand">
                    <p className="text-white/30 text-xs font-black uppercase tracking-widest">Governance Level</p>
                    <h4 className="text-4xl font-black italic tracking-tighter">ULTRA_L4</h4>
                  </div>
                </div>

                <div className="space-y-8">
                  <h3 className="text-2xl font-black italic uppercase tracking-tighter flex items-center space-x-3">
                    <ShieldAlert className="text-amber-400" />
                    <span>Protocol Authorization Queue</span>
                  </h3>
                  
                  {stats.pendingCards === 0 ? (
                    <div className="bg-white/5 border-2 border-dashed border-white/10 rounded-[4rem] p-24 text-center space-y-10 group hover:border-brand/20 transition-all">
                      <div className="w-32 h-32 bg-white/5 rounded-full flex items-center justify-center mx-auto text-white/20 group-hover:scale-110 transition-all duration-700">
                        <Shield className="w-16 h-16 group-hover:text-brand transition-colors" />
                      </div>
                      <div className="space-y-4">
                        <h4 className="text-3xl font-black italic uppercase tracking-tight">Queue Synchronized</h4>
                        <p className="text-white/40 text-sm max-w-sm mx-auto font-medium">All administrative authority requests have been fulfilled. The Governance Layer is in a state of rest.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                      {allCards.filter(c => c.requestStatus === 'pending').map(card => (
                        <motion.div 
                          layout
                          key={card.id}
                          className="bg-[#050505] border border-white/10 rounded-[3rem] p-10 space-y-10 hover:border-brand transition-all shadow-2xl relative overflow-hidden group"
                        >
                          <div className="absolute -top-10 -right-10 opacity-5 -rotate-12 group-hover:rotate-0 transition-all duration-700">
                            <CreditCard size={200} />
                          </div>
                          <div className="flex justify-between items-start relative z-10">
                            <div className="space-y-3">
                              <h4 className="text-2xl font-black uppercase italic tracking-tight">{card.cardHolder}</h4>
                              <div className="flex gap-2">
                                <span className="bg-brand text-black px-3 py-1 rounded-full text-[9px] font-black italic tracking-widest uppercase shadow-lg shadow-brand/20">
                                  {card.cardClass}
                                </span>
                                <span className={cn(
                                  "px-3 py-1 rounded-full text-[9px] font-black italic tracking-widest uppercase border",
                                  card.type === 'VISA' ? "bg-blue-500/10 border-blue-500/20 text-blue-400" : "bg-red-500/10 border-red-500/20 text-red-500"
                                )}>
                                  {card.type}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-6 relative z-10">
                            <div className="flex justify-between items-end">
                              <div className="space-y-1">
                                <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">Authority ID</p>
                                <p className="font-mono text-lg tracking-widest text-white/60">•••• •••• •••• {card.cardNumber.slice(-4)}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">Tier Limit</p>
                                <p className="text-xl font-black italic text-brand">{formatCurrency(card.limit)}</p>
                              </div>
                            </div>
                          </div>

                          <div className="flex space-x-4 pt-4 relative z-10 w-full">
                            <button 
                              onClick={() => handleCardRequest(card.id, 'approved')}
                              className="flex-[2] bg-brand hover:bg-[#a6ff6a] text-black py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest flex items-center justify-center space-x-3 transition-all shadow-2xl shadow-brand/40 scale-100 active:scale-95"
                            >
                              <Check size={20} strokeWidth={4} /> <span>Approve</span>
                            </button>
                            <button 
                              onClick={() => handleCardRequest(card.id, 'declined')}
                              className="flex-1 bg-white/5 hover:bg-red-500/20 text-white/20 hover:text-red-500 py-5 rounded-[2rem] transition-all flex items-center justify-center border border-white/5 font-black uppercase text-[10px] tracking-widest"
                            >
                              <X size={16} className="mr-2" strokeWidth={3} /> <span>Reject</span>
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Revocation List */}
                <div className="space-y-8">
                  <h3 className="text-2xl font-black italic uppercase tracking-tighter flex items-center space-x-3">
                    <Database size={24} className="text-white/20" />
                    <span>Active Authority Nodes</span>
                  </h3>
                  <div className="bg-[#050505] border border-white/5 rounded-[3rem] overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-white/5 text-white/20 text-[10px] font-black uppercase tracking-widest">
                        <tr>
                          <th className="px-10 py-8">Holder</th>
                          <th className="px-10 py-8">Class & Provider</th>
                          <th className="px-10 py-8">Magnitude Limit</th>
                          <th className="px-10 py-8">System Status</th>
                          <th className="px-10 py-8 text-right">Emergency Control</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                        {allCards.filter(c => c.requestStatus === 'approved').map(card => (
                          <tr key={card.id} className="hover:bg-white/5 transition-colors group">
                            <td className="px-10 py-6">
                              <div className="font-black italic uppercase tracking-tight text-white/80 group-hover:text-white transition-colors">{card.cardHolder}</div>
                            </td>
                            <td className="px-10 py-6">
                               <span className="text-white/40 uppercase font-bold">{card.cardClass} // {card.type}</span>
                            </td>
                            <td className="px-10 py-6 font-black text-brand">
                              {formatCurrency(card.limit)}
                            </td>
                            <td className="px-10 py-6">
                               <div className="flex items-center space-x-2">
                                 <div className={cn("w-2 h-2 rounded-full animate-pulse", card.status === 'active' ? "bg-green-500 shadow-[0_0_10px_#22c55e]" : "bg-red-500 shadow-[0_0_10px_#ef4444]")} />
                                 <span className={cn("font-black uppercase tracking-tighter", card.status === 'active' ? "text-green-500" : "text-red-500")}>{card.status === 'active' ? 'NODE_ACTIVE' : 'ACCESS_REVOKED'}</span>
                               </div>
                            </td>
                            <td className="px-10 py-6 text-right">
                               <button 
                                 onClick={() => {
                                   if(confirm(`[EMERGENCY] Confirm node isolation for ${card.cardHolder}?`)) {
                                     updateDoc(doc(db, 'cards', card.id), { status: card.status === 'active' ? 'blocked' : 'active' });
                                   }
                                 }}
                                 className={cn(
                                   "py-2 px-6 rounded-full text-[9px] font-black uppercase tracking-widest transition-all",
                                   card.status === 'active' ? "bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white" : "bg-green-500/10 text-green-500 hover:bg-green-500 hover:text-black"
                                 )}
                               >
                                 {card.status === 'active' ? 'Revoke Access' : 'Restore Link'}
                               </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Entity Inspect Overlay */}
      <AnimatePresence>
        {selectedEntity && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedEntity(null)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-40"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 h-screen w-full max-w-2xl bg-[#080808] border-l border-white/10 z-50 overflow-y-auto p-12 shadow-[-20px_0_100px_rgba(0,0,0,0.5)]"
            >
              <div className="space-y-12 pb-20">
                <header className="flex justify-between items-start">
                  <div className="flex items-center space-x-6">
                    <div className="w-20 h-20 bg-brand text-black rounded-[2.5rem] flex items-center justify-center text-4xl font-black italic">
                      {selectedEntity.displayName[0]}
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-4xl font-black italic tracking-tighter uppercase">{selectedEntity.displayName}</h3>
                      <p className="font-mono text-sm text-brand">{selectedEntity.accountNumber}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedEntity(null)}
                    className="p-4 bg-white/5 hover:bg-white/10 rounded-full transition-all text-white/40 hover:text-white"
                  >
                    <X size={24} />
                  </button>
                </header>

                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-white/5 p-8 rounded-[2rem] space-y-2 border border-white/5">
                    <p className="text-[10px] text-white/20 font-black uppercase tracking-[0.2em]">Authorized Assets</p>
                    <p className="text-3xl font-black italic text-accent tabular-nums">{formatCurrency(selectedEntity.balance || 0)}</p>
                  </div>
                  <div className="bg-white/5 p-8 rounded-[2rem] space-y-2 border border-white/5">
                    <p className="text-[10px] text-white/20 font-black uppercase tracking-[0.2em]">Network Status</p>
                    <div className="flex items-center space-x-3">
                       <div className={cn("w-3 h-3 rounded-full shadow-[0_0_10px]", selectedEntity.role === 'blocked' ? "bg-red-500 shadow-red-500" : "bg-green-500 shadow-green-500")} />
                       <p className={cn("text-2xl font-black uppercase italic tracking-tighter", selectedEntity.role === 'blocked' ? "text-red-500" : "text-green-500")}>
                         {selectedEntity.role === 'blocked' ? 'Isolated' : 'Stable'}
                       </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className={cn(
                    "p-8 rounded-[2rem] space-y-4 border flex items-center justify-between",
                    selectedEntity.pinLocked ? "bg-red-500/10 border-red-500/20" : "bg-white/5 border-white/5"
                  )}>
                    <div className="space-y-1">
                      <p className="text-[10px] text-white/20 font-black uppercase tracking-[0.2em]">PIN Security State</p>
                      <div className="flex items-center space-x-2">
                        <ShieldAlert className={selectedEntity.pinLocked ? "text-red-500" : "text-slate-400"} size={18} />
                        <p className={cn("text-xl font-black uppercase italic tracking-tighter", selectedEntity.pinLocked ? "text-red-500" : "text-white")}>
                          {selectedEntity.pinLocked ? 'PIN_LOCKED' : 'PIN_ACTIVE'}
                        </p>
                      </div>
                      <p className="text-[9px] text-white/30 font-mono">Failed Attempts: {selectedEntity.pinAttempts || 0} / 3</p>
                    </div>
                    {selectedEntity.pinLocked && (
                      <Button 
                        onClick={async () => {
                          if (confirm(`[GOVERNANCE] Authorize PIN restoration for ${selectedEntity.displayName}?`)) {
                            await updateDoc(doc(db, 'users', selectedEntity.uid), {
                              pinLocked: false,
                              pinAttempts: 0
                            });
                            alert("[PROTOCOL] PIN Services Restored.");
                          }
                        }}
                        className="bg-white text-black font-black uppercase text-[10px] px-6 py-3 rounded-xl hover:bg-brand"
                      >
                        Restore Control
                      </Button>
                    )}
                  </div>
                </div>

                <div className="space-y-6">
                   <h4 className="font-black italic uppercase tracking-tighter text-xl flex items-center space-x-3">
                     <ArrowRightLeft className="text-white/20" />
                     <span>Interaction Context</span>
                   </h4>
                   <div className="space-y-4">
                     {transactions.filter(t => t.senderId === selectedEntity.uid || t.receiverId === selectedEntity.uid).slice(0, 8).map(tx => (
                        <div key={tx.id} className="bg-white/5 border border-white/5 p-6 rounded-[2rem] flex items-center justify-between hover:bg-white/[0.07] transition-all">
                           <div className="flex items-center space-x-4">
                             <div className={cn(
                               "w-10 h-10 rounded-xl flex items-center justify-center",
                               tx.senderId === selectedEntity.uid ? "bg-red-500/10 text-red-400" : "bg-green-500/10 text-green-400"
                             )}>
                               {tx.senderId === selectedEntity.uid ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
                             </div>
                             <div>
                               <p className="text-sm font-bold uppercase italic tracking-tight">{tx.senderId === selectedEntity.uid ? `➜ ${tx.receiverName}` : `← ${tx.senderName}`}</p>
                               <p className="text-[10px] text-white/20 font-mono tracking-widest uppercase">{tx.type} // {tx.id.slice(0, 12)}</p>
                             </div>
                           </div>
                           <div className="text-right">
                             <p className={cn("font-black italic text-lg", tx.senderId === selectedEntity.uid ? "text-red-500" : "text-green-500")}>
                               {tx.senderId === selectedEntity.uid ? '-' : '+'}{formatCurrency(tx.amount)}
                             </p>
                             <p className="text-[9px] text-white/20 uppercase font-mono">{new Date(tx.timestamp).toLocaleDateString()}</p>
                           </div>
                        </div>
                     ))}
                   </div>
                </div>

                <div className="flex space-x-6 pt-10 sticky bottom-0 bg-gradient-to-t from-[#080808] via-[#080808] to-transparent pb-10">
                   <button 
                     onClick={() => handleDeposit(selectedEntity.uid, selectedEntity.balance || 0, selectedEntity.displayName, selectedEntity.accountNumber)}
                     className="flex-1 bg-brand text-black py-6 rounded-[2.5rem] font-black uppercase text-xs tracking-[0.2em] shadow-2xl shadow-brand/20 transition-all hover:scale-105"
                   >
                     Inject Asset Manifest
                   </button>
                   <button 
                     onClick={() => handleBlockUser(selectedEntity.uid, selectedEntity.role)}
                     className={cn(
                       "flex-1 py-6 rounded-[2.5rem] font-black uppercase text-xs tracking-[0.2em] transition-all border",
                       selectedEntity.role === 'blocked' ? "bg-green-500/10 border-green-500/20 text-green-500 hover:bg-green-500 hover:text-black" : "bg-red-500/10 border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white"
                     )}
                   >
                     {selectedEntity.role === 'blocked' ? 'RE-SYNC NETWORK' : 'TERMINAL ISOLATION'}
                   </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {/* Manifest Entry Modal */}
      <AnimatePresence>
        {showManifestModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowManifestModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-[#0a0a0a] rounded-[3rem] p-10 shadow-huge border border-white/10 overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-brand" />
              
              <div className="flex justify-between items-start mb-8">
                <div className="space-y-1">
                  <h3 className="text-3xl font-black uppercase italic tracking-tighter text-white leading-none">Manifest Entry</h3>
                  <p className="text-[10px] text-white/30 font-black uppercase tracking-[0.25em]">Direct Ledger Synchronization</p>
                </div>
                <button onClick={() => setShowManifestModal(false)} className="p-2 bg-white/5 rounded-2xl text-white/40 hover:text-white transition-colors">
                  <X size={24} />
                </button>
              </div>

              <ManifestForm 
                users={users} 
                onSubmit={handleSubmitManifest} 
                onCancel={() => setShowManifestModal(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Audit Trail Modal */}
      <AnimatePresence>
        {showAuditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAuditModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed right-0 top-0 h-screen w-full max-w-xl bg-[#080808] border-l border-white/10 p-12 shadow-huge overflow-y-auto"
            >
               <div className="flex justify-between items-start mb-12">
                <div className="space-y-1">
                  <h3 className="text-4xl font-black uppercase italic tracking-tighter text-white leading-none">Audit Trail</h3>
                  <p className="text-[10px] text-white/30 font-black uppercase tracking-[0.25em]">Administrative Event History</p>
                </div>
                <button onClick={() => setShowAuditModal(false)} className="p-4 bg-white/5 rounded-full text-white/40 hover:text-white transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-6">
                {auditLogs.length === 0 ? (
                  <div className="py-20 text-center opacity-20 space-y-4">
                    <Database size={48} className="mx-auto" />
                    <p className="text-sm font-black uppercase tracking-widest">No Protocol Events Logged</p>
                  </div>
                ) : (
                  auditLogs.map(log => (
                    <div key={log.id} className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-3 hover:bg-white/[0.07] transition-all">
                      <div className="flex justify-between items-center">
                        <span className="px-3 py-1 bg-brand/10 text-brand text-[9px] font-black uppercase tracking-widest rounded-full border border-brand/20">
                          {log.action}
                        </span>
                        <span className="text-[9px] font-mono text-white/20">{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-white uppercase italic tracking-tight">{log.target}</p>
                        <p className="text-xs text-white/40 leading-relaxed">{log.details}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ManifestForm({ users, onSubmit, onCancel }: { users: UserProfile[], onSubmit: (data: any) => void, onCancel: () => void }) {
  const [senderId, setSenderId] = useState('NEXUS_SYSTEM');
  const [receiverId, setReceiverId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('transfer');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiverId || !amount) return;

    const sender = senderId === 'NEXUS_SYSTEM' ? { displayName: 'Nexus System Reserve', accountNumber: 'SYSTEM_RESERVE' } : users.find(u => u.uid === senderId);
    const receiver = users.find(u => u.uid === receiverId);

    onSubmit({
      senderId,
      senderName: sender?.displayName,
      senderAccount: sender?.accountNumber,
      receiverId,
      receiverName: receiver?.displayName,
      receiverAccount: receiver?.accountNumber,
      amount: parseFloat(amount),
      description,
      type
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div>
          <label className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-2 block">Source Node</label>
          <select 
            value={senderId}
            onChange={(e) => setSenderId(e.target.value)}
            className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand"
          >
            <option value="NEXUS_SYSTEM" className="bg-[#0a0a0a]">SYSTEM_RESERVE</option>
            {users.map(u => (
              <option key={u.uid} value={u.uid} className="bg-[#0a0a0a]">{u.displayName} ({u.accountNumber})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-2 block">Target Node</label>
          <select 
            value={receiverId}
            onChange={(e) => setReceiverId(e.target.value)}
            className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand"
            required
          >
            <option value="" className="bg-[#0a0a0a]">SELECT TARGET...</option>
            {users.map(u => (
              <option key={u.uid} value={u.uid} className="bg-[#0a0a0a]">{u.displayName} ({u.accountNumber})</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-2 block">Magnitude</label>
            <input 
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand"
              required
            />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-2 block">Event Class</label>
            <select 
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand"
            >
              <option value="transfer" className="bg-[#0a0a0a]">TRANSFER</option>
              <option value="deposit" className="bg-[#0a0a0a]">DEPOSIT</option>
              <option value="withdrawal" className="bg-[#0a0a0a]">WITHDRAWAL</option>
              <option value="bill_payment" className="bg-[#0a0a0a]">BILL_PAY</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-2 block">Event Descriptor</label>
          <input 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Reason for synchronization..."
            className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>
      </div>

      <div className="flex space-x-4 pt-4">
        <button 
          type="button"
          onClick={onCancel}
          className="flex-1 bg-white/5 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-white/5 hover:bg-white/10 transition-all text-white/40"
        >
          Cancel
        </button>
        <button 
          type="submit"
          className="flex-[2] bg-brand text-black py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-brand/20 hover:scale-105 transition-all"
        >
          Synchronize
        </button>
      </div>
    </form>
  );
}
