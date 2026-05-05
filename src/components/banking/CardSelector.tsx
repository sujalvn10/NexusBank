import React, { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import { getUserCards } from '../../lib/cards';
import { Card } from '../../types';
import { cn, formatCurrency } from '../../lib/utils';
import { CreditCard, Check } from 'lucide-react';
import { motion } from 'motion/react';

interface CardSelectorProps {
  selectedCardId: string | null;
  onSelect: (cardId: string) => void;
}

export default function CardSelector({ selectedCardId, onSelect }: CardSelectorProps) {
  const { profile } = useAuth();
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) {
      getUserCards(profile.uid).then(allCards => {
        setCards(allCards.filter(c => c.status === 'active' && c.requestStatus === 'approved'));
        setLoading(false);
      });
    }
  }, [profile]);

  if (loading) {
    return <div className="animate-pulse h-12 bg-slate-100 rounded-xl w-full" />;
  }

  if (cards.length === 0) {
    return (
      <div className="p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-center">
        <p className="text-xs text-slate-500 font-medium italic">No active virtual cards found. Using main account balance.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Select Payment Source</label>
      <div className="grid grid-cols-1 gap-2">
        {cards.map((card) => (
          <button
            key={card.id}
            onClick={() => onSelect(card.id)}
            className={cn(
              "flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left",
              selectedCardId === card.id 
                ? "border-brand bg-brand/5 shadow-md" 
                : "border-slate-100 hover:border-slate-200 bg-white"
            )}
          >
            <div className="flex items-center space-x-3">
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center",
                selectedCardId === card.id ? "bg-brand text-white" : "bg-slate-100 text-slate-400"
              )}>
                <CreditCard size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 uppercase tracking-tight">Nexus {card.cardClass} •••• {card.cardNumber.slice(-4)}</p>
                <p className="text-[10px] text-slate-400 font-mono">{card.type} • EXP {card.expiry}</p>
              </div>
            </div>
            {selectedCardId === card.id && (
              <div className="bg-brand text-white p-1 rounded-full">
                <Check size={12} strokeWidth={4} />
              </div>
            )}
          </button>
        ))}
        <button
          onClick={() => onSelect('')}
          className={cn(
            "flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left",
            selectedCardId === '' 
              ? "border-brand bg-brand/5 shadow-md" 
              : "border-slate-100 hover:border-slate-200 bg-white"
          )}
        >
          <div className="flex items-center space-x-3">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center font-black italic text-xs",
              selectedCardId === '' ? "bg-brand text-white" : "bg-slate-100 text-slate-400"
            )}>
              ₹
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 uppercase tracking-tight">Main Account Balance</p>
              <p className="text-[10px] text-slate-400 font-mono">Instant Settlement</p>
            </div>
          </div>
          {selectedCardId === '' && (
            <div className="bg-brand text-white p-1 rounded-full">
              <Check size={12} strokeWidth={4} />
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
