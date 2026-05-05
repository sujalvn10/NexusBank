import { collection, query, where, getDocs, doc, runTransaction, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { createNotification } from './notifications';

export async function executeAutopayments(userId: string) {
  const now = new Date();
  const nowStr = now.toISOString();

  const q = query(
    collection(db, 'autopayments'),
    where('userId', '==', userId),
    where('status', '==', 'active'),
    where('nextPaymentDate', '<=', nowStr)
  );

  const snapshot = await getDocs(q);
  if (snapshot.empty) return 0;

  let executedCount = 0;

  for (const autopayDoc of snapshot.docs) {
    const autopay = autopayDoc.data();
    const autopayId = autopayDoc.id;

    try {
      await runTransaction(db, async (transaction) => {
        const userRef = doc(db, 'users', userId);
        const userSnap = await transaction.get(userRef);
        if (!userSnap.exists()) return;
        
        const userData = userSnap.data();
        const amount = autopay.amount;
        const currentBalance = userData.balance || 0;

        // Check if there's a card source or account balance
        if (autopay.cardId) {
          const cardRef = doc(db, 'cards', autopay.cardId);
          const cardSnap = await transaction.get(cardRef);
          
          if (cardSnap.exists() && cardSnap.data().status === 'active') {
             const cardData = cardSnap.data();
             if (cardData.cardClass === 'credit') {
               // Credit card limit check would go here, simplified for now
               transaction.update(cardRef, { balance: (cardData.balance || 0) + amount });
             } else {
               if (currentBalance < amount) throw new Error('Insufficient balance');
               transaction.update(userRef, { balance: currentBalance - amount });
             }
          } else {
            throw new Error('Card inactive or missing');
          }
        } else {
          if (currentBalance < amount) throw new Error('Insufficient balance');
          transaction.update(userRef, { balance: currentBalance - amount });
        }

        // If it's a P2P transfer
        if (autopay.type === 'p2p' && autopay.receiverId) {
          const receiverRef = doc(db, 'users', autopay.receiverId);
          const receiverSnap = await transaction.get(receiverRef);
          if (receiverSnap.exists()) {
            transaction.update(receiverRef, { balance: (receiverSnap.data().balance || 0) + amount });
          }
        }

        // Create Transaction Record
        const transId = doc(collection(db, 'transactions')).id;
        const transRef = doc(db, 'transactions', transId);
        transaction.set(transRef, {
          senderId: userId,
          senderAccount: userData.accountNumber,
          senderName: userData.displayName,
          receiverId: autopay.receiverId || 'NEXUS_BILLER',
          receiverAccount: autopay.receiverAccount || autopay.billerName,
          receiverName: autopay.billerName,
          amount,
          description: `Autopay: ${autopay.billerName}`,
          type: autopay.type === 'p2p' ? 'transfer' : 'bill_payment',
          status: 'success',
          cardId: autopay.cardId || null,
          timestamp: nowStr
        });

        // Update Next Payment Date (Monthly)
        const nextDate = new Date(now);
        nextDate.setMonth(nextDate.getMonth() + 1);
        transaction.update(autopayDoc.ref, {
          nextPaymentDate: nextDate.toISOString(),
          lastPaymentAt: nowStr
        });
      });

      await createNotification(userId, 'Autopay Executed', `Recurring payment of ₹${autopay.amount} to ${autopay.billerName} processed.`, 'success');
      executedCount++;
    } catch (err) {
      console.error(`Failed to execute autopay ${autopayId}:`, err);
      // Pause autopay on failure?
      await updateDoc(autopayDoc.ref, { status: 'paused' });
      await createNotification(userId, 'Autopay Failed', `Recurring payment to ${autopay.billerName} failed and has been paused.`, 'error');
    }
  }

  return executedCount;
}
