import { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'admin' | 'blocked';

export interface UserPreferences {
  notifications: {
    creditSync: boolean;
    debitAuth: boolean;
    securityWarnings: boolean;
    promotions: boolean;
  };
  privacy: {
    dataShield: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
  };
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  accountNumber: string;
  balance: number;
  pinHash: string;
  pinAttempts: number;
  pinLocked: boolean;
  role: UserRole;
  photoURL?: string;
  preferences?: UserPreferences;
  viewedBroadcasts?: string[];
  createdAt: any;
}

export type TransactionType = 'transfer' | 'bill_payment' | 'deposit' | 'withdrawal';
export type TransactionStatus = 'success' | 'pending' | 'failed';

export interface TransactionRecord {
  id: string;
  senderId: string;
  senderAccount: string;
  senderName?: string;
  receiverId?: string;
  receiverAccount: string;
  receiverName?: string;
  amount: number;
  description: string;
  type: TransactionType;
  status: TransactionStatus;
  timestamp: any;
}

export interface Biller {
  id: string;
  name: string;
  category: string;
  icon: string;
}

export type CardType = 'VISA' | 'MASTERCARD';
export type CardClass = 'credit' | 'debit';
export type CardStatus = 'active' | 'blocked';
export type RequestStatus = 'pending' | 'approved' | 'declined';

export interface Card {
  id: string;
  userId: string;
  cardNumber: string;
  cardHolder: string;
  expiry: string;
  cvv: string;
  type: CardType;
  cardClass: CardClass;
  status: CardStatus;
  requestStatus: RequestStatus;
  limit: number;
  balance: number;
  createdAt: any;
}

export interface Autopayment {
  id: string;
  userId: string;
  billerName: string;
  amount: number;
  cardId: string | null;
  frequency: 'monthly' | 'weekly';
  status: 'active' | 'paused' | 'completed';
  nextPaymentDate: string;
  createdAt: string;
}
