import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { 
  Notification, 
  subscribeToNotifications, 
  markAsRead, 
  markAllAsRead 
} from '../../lib/notifications';
import { 
  Bell, 
  X, 
  Info, 
  CheckCircle2, 
  AlertTriangle, 
  AlertOctagon,
  Trash2,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';

export default function NotificationCenter() {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!profile?.uid) return;
    return subscribeToNotifications(profile.uid, (notifs) => {
      setNotifications(notifs);
    });
  }, [profile?.uid]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const getTypeStyles = (type: Notification['type']) => {
    switch (type) {
      case 'success': return { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50' };
      case 'warning': return { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50' };
      case 'error': return { icon: AlertOctagon, color: 'text-red-500', bg: 'bg-red-50' };
      default: return { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50' };
    }
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 text-slate-400 hover:text-brand transition-colors relative group"
      >
        <Bell size={20} className="group-hover:scale-110 transition-transform" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-danger text-white text-[8px] font-black rounded-full border-2 border-white flex items-center justify-center animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-40 bg-slate-900/10 backdrop-blur-[2px]"
            />
            <motion.div 
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-4 w-96 bg-white rounded-[2rem] shadow-2xl border border-slate-100 z-50 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-white sticky top-0 z-10">
                <div>
                  <h3 className="text-lg font-black italic uppercase tracking-tighter text-slate-900">Alert Center</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none">Security & Protocols</p>
                </div>
                <div className="flex items-center space-x-2">
                  {unreadCount > 0 && (
                    <button 
                      onClick={() => profile && markAllAsRead(profile.uid)}
                      className="text-[10px] font-black uppercase text-brand hover:underline px-2 py-1"
                    >
                      Clear All
                    </button>
                  )}
                  <button onClick={() => setIsOpen(false)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="max-h-[70vh] overflow-y-auto p-2 space-y-1">
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 px-6 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                      <Bell size={32} />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-400 uppercase tracking-tight">System Silence</p>
                      <p className="text-xs text-slate-300">No active alerts or notifications at this time.</p>
                    </div>
                  </div>
                ) : (
                  notifications.map((notif) => {
                    const { icon: Icon, color, bg } = getTypeStyles(notif.type);
                    return (
                      <motion.div 
                        layout
                        key={notif.id}
                        className={cn(
                          "relative p-4 rounded-2xl transition-all border border-transparent group",
                          notif.read ? "bg-white opacity-60" : "bg-slate-50 border-slate-100 shadow-sm"
                        )}
                      >
                        <div className="flex space-x-4">
                          <div className={cn("p-2 rounded-xl shrink-0 h-10 w-10 flex items-center justify-center", bg, color)}>
                            <Icon size={20} />
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex justify-between items-start">
                              <h4 className="text-sm font-black tracking-tight text-slate-900">{notif.title}</h4>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">
                                {formatDistanceToNow(new Date(notif.timestamp))} ago
                              </p>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed font-medium">
                              {notif.message}
                            </p>
                            {!notif.read && (
                              <button 
                                onClick={() => notif.id && markAsRead(notif.id)}
                                className="mt-2 text-[10px] font-black uppercase text-brand flex items-center space-x-1 hover:underline"
                              >
                                <Check size={12} />
                                <span>Acknowledge</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>

              {notifications.length > 0 && (
                <div className="p-4 bg-slate-50/50 border-t border-slate-50">
                  <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    END OF CRYPTONE PROTOCOL
                  </p>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
