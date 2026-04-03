import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, doc, runTransaction, getDocs, query, where, updateDoc, orderBy, limit, getDoc } from "firebase/firestore";
import { initializeAuth, getReactNativePersistence, getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(ReactNativeAsyncStorage)
  });
} catch (e) {
  auth = getAuth(app);
}
export { auth };

export const registerUser = async (email, password) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    return { success: true, user: userCredential.user };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const loginUser = async (email, password) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return { success: true, user: userCredential.user };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const logoutUser = async () => {
  try {
    await signOut(auth);
    return true;
  } catch (e) {
    return false;
  }
};

export const onAuthChange = (callback) => onAuthStateChanged(auth, callback);

export const signInWithGoogle = async (idToken) => {
  try {
    console.log('🔐 Firebase signInWithGoogle - Creating credential from idToken');
    
    // GoogleSignin returns idToken (JWT), not accessToken
    const credential = GoogleAuthProvider.credential(idToken);
    
    console.log('🔐 Signing in with Firebase credential...');
    const userCredential = await signInWithCredential(auth, credential);
    console.log('✅ Firebase authentication successful, user:', userCredential.user.email);
    return { success: true, user: userCredential.user };
  } catch (e) {
    console.error('🔴 signInWithGoogle error:', e.message);
    return { success: false, error: e.message };
  }
};

// Collection References
const accountsRef = collection(db, "accounts");
const ccTxnRef = collection(db, "cc_transactions");
const bankLedgerRef = collection(db, "bank_ledger");
const partiesRef = collection(db, "parties");

export const initDB = () => {
  console.log("Firebase DB Connected with New Schema");
};

// 1. Account / Credit Card Add Karne Ke Liye
export const addAccount = async (name, type, last4Digits, initialBalance) => {
  try {
    const docRef = await addDoc(accountsRef, {
      name: name,
      type: type,
      last4Digits: last4Digits,
      current_balance: initialBalance,
      created_at: new Date().toISOString()
    });
    return docRef.id;
  } catch (e) {
    console.error("Account Add Error: ", e);
    return null;
  }
};

// 2. Naya Credit Card Transaction Log Karne Ke Liye
export const logCCTransaction = async (txnData) => {
  try {
    const docRef = await addDoc(ccTxnRef, {
      date: txnData.date || new Date().toISOString(),
      account_id: txnData.accountId,
      amount_deducted: txnData.amountDeducted,
      type: txnData.type,
      party_id: txnData.partyId || "",
      party_name: txnData.partyName || "",
      party_paid_status: txnData.partyPaidStatus !== undefined ? txnData.partyPaidStatus : (txnData.type === "PERSONAL"),
      actual_amount_received: txnData.actualAmountReceived || 0,
      receiving_bank_id: txnData.receivingBankId || "",
      paid_back_to_cc_status: txnData.paidBackToCCStatus || false,
      total_benefit_on_card: txnData.totalBenefitOnCard || 0,
      my_benefit: txnData.myBenefit || 0,
      party_benefit: txnData.partyBenefit || 0,
    });
    return true;
  } catch (e) {
    console.error("CC Txn Log Error: ", e);
    return false;
  }
};

// 3. Normal Bank Ledger Entry (Bina CC Link ke)
export const logBankTransaction = async (accountId, type, amount, description) => {
  try {
    await addDoc(bankLedgerRef, {
      date: new Date().toISOString(),
      account_id: accountId,
      type: type, // "CREDIT" | "DEBIT"
      amount: amount,
      description: description,
      linked_cc_id: null // Independent transaction
    });
    return true;
  } catch (e) {
    console.error("Bank Log Error: ", e);
    return false;
  }
};

// 4. CC Repayment ko Bank aur CC Table se Link karna (Atomic Transaction)
export const linkRepaymentToCC = async (bankAccountId, amount, ccTransactionId) => {
  try {
    await runTransaction(db, async (transaction) => {
      // CC Transaction Document ka Reference
      const ccDocRef = doc(db, "cc_transactions", ccTransactionId);
      
      // Bank Ledger me entry daalna
      const newLedgerDocRef = doc(collection(db, "bank_ledger"));
      transaction.set(newLedgerDocRef, {
        date: new Date().toISOString(),
        account_id: bankAccountId,
        type: "CREDIT",
        category: "CC_REPAYMENT",
        amount: amount,
        linked_cc_id: ccTransactionId
      });
      
      // CC Transaction ka status update karna
      transaction.update(ccDocRef, { 
        party_paid_status: true,
        actual_amount_received: amount,
        receiving_bank_id: bankAccountId
      });
    });
    return true;
  } catch (e) {
    console.error("Linking failed: ", e);
    return false;
  }
};

// 5. Analytics: Dashboard Data Fetch Karne Ke Liye
export const getAnalyticsData = async () => {
  try {
    let totalMyBenefit = 0;
    let totalPendingReceivables = 0;
    let totalCCDues = 0;

    const ccSnapshot = await getDocs(ccTxnRef);
    
    ccSnapshot.forEach((doc) => {
      const data = doc.data();
      
      // Profit calculation
      totalMyBenefit += (data.my_benefit || 0);

      // Pending from market (party ne nahi diya)
      if (data.type === "PROXY" && data.party_paid_status === false) {
        // Assume pending is (amount deducted - party discount)
        totalPendingReceivables += (data.amount_deducted - (data.party_benefit || 0));
      }

      // Paisa jo bank me aa gaya par CC ko nahi chukaya
      if (data.party_paid_status === true && data.paid_back_to_cc_status === false) {
        totalCCDues += data.amount_deducted;
      }
    });

    return { totalMyBenefit, totalPendingReceivables, totalCCDues };
  } catch (error) {
    console.error("Analytics Fetch Error: ", error);
    return { totalMyBenefit: 0, totalPendingReceivables: 0, totalCCDues: 0 };
  }
};

// Pending Dues fetch karne ke liye (Dropdown/List ke liye)
export const getPendingCCTransactions = async () => {
  try {
    const q = query(ccTxnRef, where("type", "==", "PROXY"), where("party_paid_status", "==", false));
    const snapshot = await getDocs(q);
    let pendingList = [];
    snapshot.forEach((doc) => {
      pendingList.push({ id: doc.id, ...doc.data() });
    });
    return pendingList;
  } catch (error) {
    console.error("Error fetching pending txns:", error);
    return [];
  }
};

export const getAccounts = async () => {
  try {
    const snapshot = await getDocs(accountsRef);
    let accountsList = [];
    snapshot.forEach((doc) => {
      accountsList.push({ id: doc.id, ...doc.data() });
    });
    return accountsList;
  } catch (error) {
    console.error("Error fetching accounts:", error);
    return [];
  }
};

// Jab bank se CC me paisa wapas chala jaye
export const markCCBillPaid = async (ccTransactionId) => {
  try {
    const ccDocRef = doc(db, "cc_transactions", ccTransactionId);
    await updateDoc(ccDocRef, {
      paid_back_to_cc_status: true
    });
    return true;
  } catch (e) {
    console.error("Error updating CC bill status: ", e);
    return false;
  }
};

export const addParty = async (name, phone = "") => {
  try {
    const docRef = await addDoc(partiesRef, {
      name: name,
      phone: phone,
      created_at: new Date().toISOString()
    });
    return docRef.id;
  } catch (e) {
    console.error("Party Add Error: ", e);
    return null;
  }
};

export const getAllParties = async () => {
  try {
    const snapshot = await getDocs(partiesRef);
    let list = [];
    snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
    return list;
  } catch (e) {
    console.error("Error fetching parties: ", e);
    return [];
  }
};

export const getPartyProfile = async (partyId) => {
  try {
    const partySnap = await getDoc(doc(db, "parties", partyId));
    if (!partySnap.exists()) return null;
    const partyInfo = { id: partySnap.id, ...partySnap.data() };

    const txnQuery = query(
      ccTxnRef,
      where("party_id", "==", partyId),
      orderBy("date", "desc"),
      limit(5)
    );
    const txnSnap = await getDocs(txnQuery);
    let transactions = [];
    txnSnap.forEach((d) => transactions.push({ id: d.id, ...d.data() }));

    // Calculate total outstanding
    const allTxnQuery = query(ccTxnRef, where("party_id", "==", partyId), where("party_paid_status", "==", false));
    const pendingSnap = await getDocs(allTxnQuery);
    let totalOutstanding = 0;
    pendingSnap.forEach((d) => {
      const data = d.data();
      totalOutstanding += (data.amount_deducted - (data.party_benefit || 0));
    });

    return { ...partyInfo, transactions, totalOutstanding };
  } catch (e) {
    console.error("Error fetching party profile: ", e);
    return null;
  }
};