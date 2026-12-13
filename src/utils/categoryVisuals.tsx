import {
  Utensils,
  Car,
  Zap,
  Briefcase,
  Film,
  ShoppingBag,
  Home,
  Heart,
  GraduationCap,
  TrendingUp,
  Gift,
  ArrowLeftRight,
  CircleDot,
  Landmark,
  Banknote,
  CreditCard,
  Wallet
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AccountType, TransactionType } from '../types/finance.ts';

export interface CategoryVisual {
  Icon: LucideIcon;
  color: string;
  bg: string;
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  Food: { Icon: Utensils, color: '#d97706', bg: 'rgba(217, 119, 6, 0.12)' },
  Transport: { Icon: Car, color: '#0284c7', bg: 'rgba(2, 132, 199, 0.12)' },
  Utilities: { Icon: Zap, color: '#ca8a04', bg: 'rgba(202, 138, 4, 0.12)' },
  Salary: { Icon: Briefcase, color: '#15803d', bg: 'rgba(21, 128, 61, 0.12)' },
  Entertainment: { Icon: Film, color: '#9333ea', bg: 'rgba(147, 51, 234, 0.12)' },
  Shopping: { Icon: ShoppingBag, color: '#e11d48', bg: 'rgba(225, 29, 72, 0.12)' },
  Rent: { Icon: Home, color: '#475569', bg: 'rgba(71, 85, 105, 0.13)' },
  Health: { Icon: Heart, color: '#0f766e', bg: 'rgba(15, 118, 110, 0.12)' },
  Education: { Icon: GraduationCap, color: '#2563eb', bg: 'rgba(37, 99, 235, 0.12)' },
  Investments: { Icon: TrendingUp, color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
  Gifts: { Icon: Gift, color: '#db2777', bg: 'rgba(219, 39, 119, 0.12)' },
  Transfer: { Icon: ArrowLeftRight, color: '#0369a1', bg: 'rgba(3, 105, 161, 0.12)' },
  Other: { Icon: CircleDot, color: '#64748b', bg: 'rgba(100, 116, 139, 0.12)' }
};

export function getCategoryVisual(category: string, type: TransactionType = 'expense'): CategoryVisual {
  if (type === 'transfer') return CATEGORY_VISUALS.Transfer;
  if (CATEGORY_VISUALS[category]) return CATEGORY_VISUALS[category];
  if (type === 'income') return CATEGORY_VISUALS.Salary;
  return CATEGORY_VISUALS.Other;
}

export function getAccountIcon(accountType: AccountType | string): LucideIcon {
  if (accountType === 'cash') return Banknote;
  if (accountType === 'card') return CreditCard;
  if (accountType === 'wallet') return Wallet;
  return Landmark;
}
