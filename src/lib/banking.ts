import { 
  collection, 
  doc, 
  getDoc, 
  setDoc, 
  runTransaction, 
  serverTimestamp,
  query,
  where,
  getDocs,
  limit,
  Timestamp,
  and
} from 'firebase/firestore';
import { createNotification } from './notifications';
import { db } from './firebase';
import { TransactionRecord, TransactionType } from '../types';

export const NEXUS_LIMITS = {
  VERIFIED: {
    DEPOSIT: 100000,
    PAYMENT: 500000,
    CREDIT_CARD_LIMIT: 5000000 // 50 Lakh for Verified Credit Card users
  },
  UNVERIFIED: {
    DEPOSIT: 10000,
    PAYMENT: 50000
  }
};

async function getDailyTotal(userId: string, type: 'deposit' | 'payment', isSender: boolean = true) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString();

  const q = query(
    collection(db, 'transactions'),
    where(isSender ? 'senderId' : 'receiverId', '==', userId),
    where('type', 'in', type === 'payment' ? ['transfer', 'bill_payment'] : ['deposit']),
    where('timestamp', '>=', todayStr)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.reduce((sum, doc) => sum + (doc.data().amount || 0), 0);
}

export async function getUserByAccountNumber(accountNumber: string) {
  // First attempt: Fast lookup via accounts mapping
  const accountRef = doc(db, 'accounts', accountNumber);
  const accountSnap = await getDoc(accountRef);
  
  if (accountSnap.exists()) {
    const uid = accountSnap.data().uid;
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) return { uid, ...userSnap.data() };
  }
  
  // Second attempt: Direct query on users collection (fallback for missing mapping)
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('accountNumber', '==', accountNumber), limit(1));
  const querySnap = await getDocs(q);
  
  if (!querySnap.empty) {
    const userDoc = querySnap.docs[0];
    return { uid: userDoc.id, ...userDoc.data() };
  }
  
  return null;
}

export async function selfDeposit(userId: string, amount: number, cardId?: string) {
    const dailyTotal = await getDailyTotal(userId, 'deposit', false);
    
    const res = await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', userId);
      const userDoc = await transaction.get(userRef);
      
      if (!userDoc.exists()) throw new Error('User not found');
      const userData = userDoc.data();
      
      // Limit Validation
      let limit = userData.emailVerified ? NEXUS_LIMITS.VERIFIED.DEPOSIT : NEXUS_LIMITS.UNVERIFIED.DEPOSIT;
      
      if (cardId && userData.emailVerified) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (cardSnap.exists() && cardSnap.data().cardClass === 'credit') {
          limit = NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT;
        }
      }

      if (dailyTotal + amount > limit) {
        throw new Error(`LIMIT_EXCEEDED: Your daily deposit limit is ${limit}. Current usage: ${dailyTotal}.`);
      }

      if (cardId) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (!cardSnap.exists() || cardSnap.data().userId !== userId) throw new Error('Invalid card selection');
        if (cardSnap.data().status !== 'active') throw new Error('Card is blocked');
        
        const cardData = cardSnap.data();
        if (cardData.cardClass === 'credit') {
          const effectiveLimit = Math.max(cardData.limit || 0, userData.emailVerified ? NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT : 0);
          if (Number(cardData.balance || 0) + amount > effectiveLimit) {
            throw new Error('Credit limit exceeded');
          }
          transaction.update(cardRef, { balance: Number(cardData.balance || 0) + amount });
        }
        // Note: If debit, we assume it's linked to the same balance, so no card balance update needed
      }

      const currentDepositAmount = Number(amount);
      const currentBalance = Number(userDoc.data().balance || 0);
      transaction.update(userRef, { balance: currentBalance + currentDepositAmount });
      
      const transId = doc(collection(db, 'transactions')).id;
      const transRef = doc(db, 'transactions', transId);
      
      transaction.set(transRef, {
        senderId: cardId ? userId : 'NEXUS_SYSTEM',
        senderAccount: cardId ? 'CARD_LOAD' : 'SYSTEM_DEPOSIT',
        senderName: cardId ? 'Nexus Card Load' : 'Nexus System Deposit',
        receiverId: userId,
        receiverAccount: userDoc.data().accountNumber,
        receiverName: userDoc.data().displayName,
        amount,
        description: 'Account Re-fill / Deposit',
        type: 'deposit',
        status: 'success',
        cardId: cardId || null,
        timestamp: new Date().toISOString()
      });
      
      return transId;
    });

    await createNotification(userId, 'Liquid Deposit', `Successfully added ₹${amount} to your main account.`, 'success');
    return res;
}

function checkPinSecurity(userDoc: any, pin: string, transaction: any, userRef: any) {
  const userData = userDoc.data();
  
  if (userData.pinLocked) {
    throw new Error('SECURITY_ALERT: E-PIN services are cryptographically isolated. Node re-activation requires Admin authorization.');
  }
  
  if (userData.pinHash !== pin) {
    const attempts = (userData.pinAttempts || 0) + 1;
    const isLocked = attempts >= 3;
    const updateData: any = { 
      pinAttempts: attempts,
      lastPinFailureAt: new Date().toISOString()
    };
    
    if (isLocked) {
      updateData.pinLocked = true;
    }
    
    transaction.update(userRef, updateData);
    
    if (isLocked) {
      throw new Error('CRITICAL_FAILURE: Excessive failed authentication cycles. Node isolation protocol engaged. Contact Nexus Administration.');
    }
    throw new Error(`AUTHENTICATION_MISMATCH: Invalid E-PIN magnitude. Sequence ${attempts} of 3 before node isolation.`);
  }

  // Reset attempts on success if they were > 0
  if (userData.pinAttempts > 0) {
    transaction.update(userRef, { pinAttempts: 0 });
  }
}

export async function processTransfer(
  senderId: string,
  receiverId: string,
  amount: number,
  description: string,
  pin: string,
  cardId?: string,
  isAutopay: boolean = false
) {
    const dailyTotal = await getDailyTotal(senderId, 'payment', true);

    const res = await runTransaction(db, async (transaction) => {
      const senderRef = doc(db, 'users', senderId);
      const receiverRef = doc(db, 'users', receiverId);
      
      const senderDoc = await transaction.get(senderRef);
      const receiverDoc = await transaction.get(receiverRef);
      
      if (!senderDoc.exists() || !receiverDoc.exists()) {
        throw new Error('User records missing');
      }

      const senderData = senderDoc.data();
      const receiverData = receiverDoc.data();
      
      // Limit Validation
      let limit = senderData.emailVerified ? NEXUS_LIMITS.VERIFIED.PAYMENT : NEXUS_LIMITS.UNVERIFIED.PAYMENT;
      
      if (cardId && senderData.emailVerified) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (cardSnap.exists() && cardSnap.data().cardClass === 'credit') {
          limit = NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT;
        }
      }

      if (dailyTotal + amount > limit) {
        throw new Error(`LIMIT_EXCEEDED: Daily payment limit is ${limit}. Current usage: ${dailyTotal}.`);
      }
      
      checkPinSecurity(senderDoc, pin, transaction, senderRef);
      
      const currentAmount = Number(amount);
      if (isNaN(currentAmount) || currentAmount <= 0) throw new Error('Invalid transaction magnitude');

      const senderBalance = Number(senderDoc.data().balance || 0);
      
      // Handle card selection
      if (cardId) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (!cardSnap.exists() || cardSnap.data().userId !== senderId) {
          throw new Error('Invalid payment source selection');
        }
        if (cardSnap.data().status !== 'active') {
          throw new Error('Selected card is blocked or inactive');
        }

        const cardData = cardSnap.data();
        if (cardData.cardClass === 'credit') {
          const effectiveLimit = Math.max(cardData.limit || 0, senderData.emailVerified ? NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT : 0);
          if (Number(cardData.balance || 0) + currentAmount > effectiveLimit) {
            throw new Error('Credit limit exceeded for this card');
          }
          transaction.update(cardRef, { balance: Number(cardData.balance || 0) + currentAmount });
        } else {
          if (senderBalance < currentAmount) throw new Error('Insufficient account balance');
          transaction.update(senderRef, { balance: senderBalance - currentAmount });
        }
      } else {
        if (senderBalance < currentAmount) throw new Error('Insufficient account balance');
        transaction.update(senderRef, { balance: senderBalance - currentAmount });
      }
      
      const receiverBalance = Number(receiverDoc.data().balance || 0);
      transaction.update(receiverRef, { balance: receiverBalance + currentAmount });
      
      const transId = doc(collection(db, 'transactions')).id;
      const transRef = doc(db, 'transactions', transId);
      
      transaction.set(transRef, {
        senderId,
        senderAccount: senderDoc.data().accountNumber,
        senderName: senderDoc.data().displayName,
        receiverId,
        receiverAccount: receiverDoc.data().accountNumber,
        receiverName: receiverDoc.data().displayName,
        amount,
        description,
        type: 'transfer',
        status: 'success',
        cardId: cardId || null,
        timestamp: new Date().toISOString()
      });

      if (isAutopay) {
        const autopayRef = doc(collection(db, 'autopayments'));
        transaction.set(autopayRef, {
          userId: senderId,
          receiverId: receiverId,
          billerName: receiverData.displayName,
          receiverAccount: receiverData.accountNumber,
          amount,
          cardId: cardId || null,
          frequency: 'monthly',
          status: 'active',
          type: 'p2p',
          nextPaymentDate: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString(),
          createdAt: new Date().toISOString()
        });
      }
      
      return transId;
    });

    const receiverSnap = await getDoc(doc(db, 'users', receiverId));
    const receiverName = receiverSnap.exists() ? receiverSnap.data().displayName : 'Another user';

    await createNotification(senderId, 'Transfer Sent', `You sent ₹${amount} to ${receiverName}.`, 'success');
    await createNotification(receiverId, 'Funds Received', `You received ₹${amount} from another Nexus user.`, 'success');
    return res;
}

export async function processBillPayment(
  userId: string,
  billerName: string,
  amount: number,
  pin: string,
  cardId?: string,
  isAutopay: boolean = false
) {
    const dailyTotal = await getDailyTotal(userId, 'payment', true);

    const res = await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', userId);
      const userDoc = await transaction.get(userRef);
      
      if (!userDoc.exists()) throw new Error('User not found');
      const userData = userDoc.data();

      // Limit Validation
      let limit = userData.emailVerified ? NEXUS_LIMITS.VERIFIED.PAYMENT : NEXUS_LIMITS.UNVERIFIED.PAYMENT;
      
      if (cardId && userData.emailVerified) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (cardSnap.exists() && cardSnap.data().cardClass === 'credit') {
          limit = NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT;
        }
      }

      if (dailyTotal + amount > limit) {
        throw new Error(`LIMIT_EXCEEDED: Daily payment limit is ${limit}. Current usage: ${dailyTotal}.`);
      }
      
      checkPinSecurity(userDoc, pin, transaction, userRef);
      
      const currentAmount = Number(amount);
      const currentBalance = Number(userDoc.data().balance || 0);

      if (cardId) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (!cardSnap.exists() || cardSnap.data().userId !== userId) {
          throw new Error('Invalid selection of payment card');
        }
        if (cardSnap.data().status !== 'active') {
          throw new Error('Selected card is blocked/inactive');
        }

        const cardData = cardSnap.data();
        if (cardData.cardClass === 'credit') {
          const effectiveLimit = Math.max(cardData.limit || 0, userData.emailVerified ? NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT : 0);
          if (Number(cardData.balance || 0) + currentAmount > effectiveLimit) {
            throw new Error('Credit limit exceeded');
          }
          transaction.update(cardRef, { balance: Number(cardData.balance || 0) + currentAmount });
        } else {
          if (currentBalance < currentAmount) throw new Error('Insufficient account balance');
          transaction.update(userRef, { balance: currentBalance - currentAmount });
        }
      } else {
        if (currentBalance < currentAmount) throw new Error('Insufficient account balance');
        transaction.update(userRef, { balance: currentBalance - currentAmount });
      }
      
      const transId = doc(collection(db, 'transactions')).id;
      const transRef = doc(db, 'transactions', transId);
      
      transaction.set(transRef, {
        senderId: userId,
        senderAccount: userDoc.data().accountNumber,
        senderName: userDoc.data().displayName,
        receiverId: 'NEXUS_BILLER',
        receiverAccount: (billerName || 'UTILITY').toUpperCase(),
        receiverName: billerName,
        amount,
        description: `Bill Payment to ${billerName}`,
        type: 'bill_payment',
        status: 'success',
        cardId: cardId || null,
        timestamp: new Date().toISOString()
      });

      if (isAutopay) {
        const autopayRef = doc(collection(db, 'autopayments'));
        transaction.set(autopayRef, {
          userId,
          billerName,
          amount,
          cardId: cardId || null,
          frequency: 'monthly',
          status: 'active',
          nextPaymentDate: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString(),
          createdAt: new Date().toISOString()
        });
      }
      
      return transId;
    });

    await createNotification(userId, 'Payment Success', `Your bill payment of ₹${amount} to ${billerName} was successful.`, 'success');
    return res;
}

export async function repayCardBill(
  userId: string,
  cardId: string,
  amount: number,
  pin: string
) {
    const res = await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', userId);
      const cardRef = doc(db, 'cards', cardId);
      
      const userDoc = await transaction.get(userRef);
      const cardDoc = await transaction.get(cardRef);
      
      if (!userDoc.exists() || !cardDoc.exists()) throw new Error('User or Card record missing');
      
      checkPinSecurity(userDoc, pin, transaction, userRef);
      
      const currentBalance = userDoc.data().balance || 0;
      if (currentBalance < amount) throw new Error('Insufficient liquidity for repayment');
      
      const utilBalance = cardDoc.data().balance || 0;
      transaction.update(cardRef, { balance: Math.max(0, utilBalance - amount) });
      transaction.update(userRef, { balance: currentBalance - amount });
      
      const transId = doc(collection(db, 'transactions')).id;
      const transRef = doc(db, 'transactions', transId);
      
      transaction.set(transRef, {
        senderId: userId,
        senderAccount: userDoc.data().accountNumber,
        senderName: userDoc.data().displayName,
        receiverId: 'SYSTEM_SYNC',
        receiverAccount: cardDoc.data().cardNumber,
        receiverName: `Nexus Card Settle (${cardDoc.data().cardNumber.slice(-4)})`,
        amount,
        description: `Debt settlement for Nexus ${cardDoc.data().cardClass} Card`,
        type: 'transfer',
        status: 'success',
        cardId,
        timestamp: new Date().toISOString()
      });
      
      return transId;
    });

    await createNotification(userId, 'Debt Settlement', `Card ending in ${cardId.slice(-4)} balance reduced by ₹${amount}.`, 'success');
    return res;
}

export async function processWithdrawal(
  userId: string,
  amount: number,
  pin: string,
  cardId?: string
) {
    const dailyTotal = await getDailyTotal(userId, 'payment', true);

    const res = await runTransaction(db, async (transaction) => {
      const userRef = doc(db, 'users', userId);
      const userDoc = await transaction.get(userRef);
      
      if (!userDoc.exists()) throw new Error('User record missing');
      const userData = userDoc.data();

      // Limit Validation
      const limit = userData.emailVerified ? NEXUS_LIMITS.VERIFIED.PAYMENT : NEXUS_LIMITS.UNVERIFIED.PAYMENT;
      if (dailyTotal + amount > limit) {
        throw new Error(`LIMIT_EXCEEDED: Daily cash-out limit is ${limit}. Current usage: ${dailyTotal}.`);
      }
      
      checkPinSecurity(userDoc, pin, transaction, userRef);
      
      const currentBalance = userDoc.data().balance || 0;

      if (cardId) {
        const cardRef = doc(db, 'cards', cardId);
        const cardSnap = await transaction.get(cardRef);
        if (!cardSnap.exists() || cardSnap.data().userId !== userId) throw new Error('Invalid card selection');
        if (cardSnap.data().status !== 'active') throw new Error('Card is blocked');
        
        const cardData = cardSnap.data();
        if (cardData.cardClass === 'credit') {
          const effectiveLimit = Math.max(cardData.limit || 0, userData.emailVerified ? NEXUS_LIMITS.VERIFIED.CREDIT_CARD_LIMIT : 0);
          if ((cardData.balance || 0) + amount > effectiveLimit) {
            throw new Error('Credit limit exceeded');
          }
          transaction.update(cardRef, { balance: (cardData.balance || 0) + amount });
        } else {
          if (currentBalance < amount) throw new Error('Insufficient balance for withdrawal');
          transaction.update(userRef, { balance: currentBalance - amount });
        }
      } else {
        if (currentBalance < amount) throw new Error('Insufficient balance for withdrawal');
        transaction.update(userRef, { balance: currentBalance - amount });
      }
      
      const transId = doc(collection(db, 'transactions')).id;
      const transRef = doc(db, 'transactions', transId);
      
      transaction.set(transRef, {
        senderId: userId,
        senderAccount: userDoc.data().accountNumber,
        senderName: userDoc.data().displayName,
        receiverId: 'CASH_EXIT',
        receiverAccount: 'ATM_WITHDRAWAL',
        receiverName: 'Nexus ATM Terminal',
        amount,
        description: 'Physical Liquidity Withdrawal',
        type: 'withdrawal',
        status: 'success',
        cardId: cardId || null,
        timestamp: new Date().toISOString()
      });
      
      return transId;
    });

    await createNotification(userId, 'Withdrawal Ready', `Funds disbursed for cash exit. Your balance is updated.`, 'info');
    return res;
}
