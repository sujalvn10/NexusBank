import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  doc, 
  updateDoc, 
  serverTimestamp,
  orderBy,
  getDoc
} from 'firebase/firestore';
import { db } from './firebase';
import { Card, CardType, CardClass, RequestStatus } from '../types';

export async function getUserCards(userId: string): Promise<Card[]> {
  const cardsRef = collection(db, 'cards');
  const q = query(
    cardsRef, 
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  } as Card));
}

export async function getPendingCardRequests(): Promise<Card[]> {
  const cardsRef = collection(db, 'cards');
  const q = query(
    cardsRef, 
    where('requestStatus', '==', 'pending'),
    orderBy('createdAt', 'desc')
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  } as Card));
}

export async function requestNewCard(userId: string, userName: string, type: CardType, cardClass: CardClass): Promise<string> {
  const cardNumber = generateCardNumber();
  const expiry = generateExpiry();
  const cvv = Math.floor(100 + Math.random() * 900).toString();
  
  const cardData = {
    userId,
    cardNumber,
    cardHolder: (userName || 'NEXUS USER').toUpperCase(),
    expiry,
    cvv,
    type,
    cardClass,
    status: 'active',
    requestStatus: 'pending',
    limit: cardClass === 'credit' ? 5000000 : 100000,
    balance: 0,
    createdAt: new Date().toISOString()
  };
  
  const docRef = await addDoc(collection(db, 'cards'), cardData);
  return docRef.id;
}

export async function updateCardRequestStatus(cardId: string, status: RequestStatus) {
  const cardRef = doc(db, 'cards', cardId);
  await updateDoc(cardRef, {
    requestStatus: status
  });
}

export async function toggleCardStatus(cardId: string, currentStatus: string) {
  const cardRef = doc(db, 'cards', cardId);
  await updateDoc(cardRef, {
    status: currentStatus === 'active' ? 'blocked' : 'active'
  });
}

function generateCardNumber() {
  let num = '4'; // VISA start
  for (let i = 0; i < 15; i++) {
    num += Math.floor(Math.random() * 10).toString();
  }
  // Format with spaces
  return num.match(/.{1,4}/g)?.join(' ') || num;
}

function generateExpiry() {
  const now = new Date();
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const year = (now.getFullYear() + 5).toString().slice(-2);
  return `${month}/${year}`;
}
