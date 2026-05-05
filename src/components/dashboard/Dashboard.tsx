import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { Link } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Send, 
  History as HistoryIcon, 
  Settings, 
  LogOut, 
  CreditCard,
  Plus,
  ShieldCheck,
  User,
  Bell,
  Menu,
  X,
  Calendar
} from 'lucide-react';
import { auth, db } from '../../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { cn } from '../../lib/utils';
import Overview from './Overview';
import TransactionHistory from './TransactionHistory';
import Cards from './Cards';
import TransferForm from '../banking/TransferForm';
import DepositForm from '../banking/DepositForm';
import BillForm from '../banking/BillForm';
import WithdrawForm from '../banking/WithdrawForm';
import NotificationCenter from './NotificationCenter';
import SettingsComponent from './Settings';
import AutopayManager from '../banking/AutopayManager';
import { executeAutopayments } from '../../lib/autopayProcessor';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../ui/Button';

type Tab = 'overview' | 'transfer' | 'history' | 'cards' | 'settings' | 'deposit' | 'bill_pay' | 'withdraw' | 'autopay';

export default function Dashboard() {
  const { profile, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState('Electricity');

  useEffect(() => {
    if (profile?.uid) {
      executeAutopayments(profile.uid).then(count => {
        if (count > 0) {
          console.log(`[AUTOPAY] Successfully executed ${count} pending transactions.`);
        }
      });
    }
  }, [profile?.uid]);

  // Sync account mapping for legacy users
  useEffect(() => {
    if (!profile?.accountNumber || !profile?.uid) return;

    const syncAccount = async () => {
      const accountRef = doc(db, 'accounts', profile.accountNumber);
      const snap = await getDoc(accountRef);
      if (!snap.exists()) {
        try {
          await setDoc(accountRef, { uid: profile.uid });
          console.log('[PROTOCOL] Account mapping synchronized.');
        } catch (err) {
          console.error('[PROTOCOL] Sync Fail:', err);
        }
      }
    };

    syncAccount();
  }, [profile]);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'transfer', label: 'Transfer', icon: Send },
    { id: 'history', label: 'Transactions', icon: HistoryIcon },
    { id: 'autopay', label: 'Autopay', icon: Calendar },
    { id: 'cards', label: 'My Cards', icon: CreditCard },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleAction = (type: any, data?: any) => {
    if (type === 'bill_pay' && data) {
      setSelectedBill(data);
    }
    setActiveTab(type);
  }

  const handleLogout = () => signOut(auth);

  const renderContent = () => {
    switch (activeTab) {
      case 'overview': return <Overview onAction={(tab, data) => handleAction(tab, data)} />;
      case 'transfer': return <TransferForm onSuccess={() => setActiveTab('history')} />;
      case 'deposit': return <DepositForm onSuccess={() => setActiveTab('history')} />;
      case 'withdraw': return <WithdrawForm onSuccess={() => setActiveTab('history')} />;
      case 'bill_pay': return <BillForm billerType={selectedBill} onSuccess={() => setActiveTab('history')} />;
      case 'cards': return <Cards />;
      case 'autopay': return <AutopayManager />;
      case 'history': return <TransactionHistory />;
      case 'settings': return <SettingsComponent />;
      default: return (
        <div className="flex flex-col items-center justify-center p-12 text-slate-400 bg-white rounded-3xl border-2 border-dashed border-slate-100 h-[400px]">
          <Settings size={64} className="mb-4 opacity-10" />
          <p className="text-xl font-medium">Coming Soon</p>
          <p className="text-sm">This feature is part of our upcoming Nexus Q3 update.</p>
        </div>
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-72 bg-brand text-white transition-transform duration-300 transform lg:relative lg:translate-x-0 no-print",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-8 h-full flex flex-col justify-between">
          <div className="space-y-10">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-brand font-black text-xl">B</div>
              <h1 className="text-xl font-bold tracking-tight uppercase">Global Banking</h1>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id as Tab);
                    setIsSidebarOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center space-x-4 px-4 py-3 rounded-lg transition-all duration-200 group text-sm font-medium",
                    activeTab === item.id 
                      ? "bg-white/10 text-white border-r-4 border-white" 
                      : "text-white/60 hover:text-white hover:bg-white/5"
                  )}
                >
                  <item.icon size={20} className={cn(activeTab === item.id ? "text-white" : "opacity-60")} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-4">
            {isAdmin && (
              <Link 
                to="/admin" 
                className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-accent text-brand font-bold text-sm hover:brightness-110 transition-all shadow-lg shadow-black/20"
              >
                <ShieldCheck size={20} />
                <span>Admin Terminal</span>
              </Link>
            )}
            
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-4 px-4 py-3 text-white/60 hover:text-white hover:bg-white/5 rounded-xl transition-all text-sm font-medium"
            >
              <LogOut size={20} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-x-hidden">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-100 px-6 lg:px-10 py-4 flex items-center justify-between no-print">
          <div className="flex items-center space-x-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-500 hover:bg-slate-50 rounded-lg"
            >
              <Menu size={24} />
            </button>
            <div>
              <h2 className="text-lg font-bold text-slate-900 capitalize">{activeTab}</h2>
              <p className="text-xs text-slate-400 font-medium tracking-wide uppercase">Nexus Digital Portal</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {isAdmin && <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Admin Mode</span>}
            <NotificationCenter />
            <div className="flex items-center space-x-3 pl-4 border-l border-slate-100">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-slate-900">{profile?.displayName}</p>
                <p className="text-xs text-slate-400">{profile?.role}</p>
              </div>
              <div className="w-10 h-10 bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center text-slate-500 border border-slate-100 shadow-sm">
                {profile?.photoURL ? (
                  <img src={profile.photoURL} alt="Nexus Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User size={20} />
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="p-6 lg:p-10 max-w-7xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
