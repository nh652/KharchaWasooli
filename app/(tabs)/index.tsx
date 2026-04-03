import { useEffect, useState, useCallback } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TextInput, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { initDB, getAnalyticsData, logCCTransaction, logBankTransaction, getPendingCCTransactions, linkRepaymentToCC, addAccount, getAccounts, getAllParties } from '../../database';

export default function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('DASHBOARD');
  const [analytics, setAnalytics] = useState({ totalMyBenefit: 0, totalPendingReceivables: 0, totalCCDues: 0 });
  const [accounts, setAccounts] = useState<any[]>([]);
  const [parties, setParties] = useState<any[]>([]);

  // Account Form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('CREDIT_CARD');
  const [accLast4, setAccLast4] = useState('');

  // CC Form
  const [ccType, setCcType] = useState('PROXY');
  const [selectedCCId, setSelectedCCId] = useState<string | null>(null);
  const [ccDate, setCcDate] = useState('');
  const [amountDeducted, setAmountDeducted] = useState('');
  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(null);
  const [partySearchQuery, setPartySearchQuery] = useState('');
  const [showPartyDropdown, setShowPartyDropdown] = useState(false);
  const [partyBenefit, setPartyBenefit] = useState('');
  const [partyPaidStatus, setPartyPaidStatus] = useState(false);
  const [actualAmountReceived, setActualAmountReceived] = useState('');
  const [receivingBankId, setReceivingBankId] = useState<string | null>(null);
  const [totalBenefitOnCard, setTotalBenefitOnCard] = useState('');
  const [myBenefit, setMyBenefit] = useState('');
  const [paidBackToCCStatus, setPaidBackToCCStatus] = useState(false);

  // Bank Form
  const [bankType, setBankType] = useState('CREDIT');
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [bankAmount, setBankAmount] = useState('');
  const [bankDescription, setBankDescription] = useState('');
  const [pendingDues, setPendingDues] = useState<any[]>([]);
  const [selectedDueId, setSelectedDueId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [data, accs, pts] = await Promise.all([getAnalyticsData(), getAccounts(), getAllParties()]);
      setAnalytics(data);
      setAccounts(accs);
      setParties(pts);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadPendingDues = async () => {
    const dues = await getPendingCCTransactions();
    setPendingDues(dues);
  };

  useEffect(() => { initDB(); }, []);
  useFocusEffect(useCallback(() => { loadData(); setActiveView('DASHBOARD'); }, []));

  useEffect(() => {
    if (activeView === 'BANK_FORM' && bankType === 'CREDIT') loadPendingDues();
    else setSelectedDueId(null);
  }, [activeView, bankType]);

  const handleAccountSubmit = async () => {
    if (!accName || !accLast4) return Alert.alert('Error', 'Account name and last 4 digits are required');
    if (accLast4.length !== 4) return Alert.alert('Error', 'Please enter exactly 4 digits');
    const id = await addAccount(accName, accType, accLast4, 0);
    if (id) {
      Alert.alert('Success', 'Account saved successfully');
      setAccName(''); setAccLast4('');
      loadData(); setActiveView('DASHBOARD');
    }
  };

  const handleCCSubmit = async () => {
    if (!amountDeducted || !selectedCCId) return Alert.alert('Error', 'Please select a card and enter the amount');
    if (ccType === 'PROXY' && !selectedPartyId) return Alert.alert('Error', 'Please select a party');
    const selectedParty = parties.find(p => p.id === selectedPartyId);
    const success = await logCCTransaction({
      accountId: selectedCCId,
      amountDeducted: parseFloat(amountDeducted),
      type: ccType,
      date: ccDate || undefined,
      partyId: selectedPartyId || '',
      partyName: selectedParty?.name || '',
      partyBenefit: ccType === 'PROXY' ? parseFloat(partyBenefit || '0') : 0,
      partyPaidStatus: ccType === 'PROXY' ? partyPaidStatus : true,
      actualAmountReceived: ccType === 'PROXY' ? parseFloat(actualAmountReceived || '0') : 0,
      receivingBankId: ccType === 'PROXY' ? (receivingBankId || '') : '',
      paidBackToCCStatus,
      totalBenefitOnCard: parseFloat(totalBenefitOnCard || '0'),
      myBenefit: parseFloat(myBenefit || '0'),
    });
    if (success) {
      Alert.alert('Success', 'CC transaction saved successfully');
      setAmountDeducted(''); setPartyBenefit(''); setTotalBenefitOnCard('');
      setMyBenefit(''); setSelectedCCId(null); setCcDate(''); setActualAmountReceived('');
      setReceivingBankId(null); setPartyPaidStatus(false); setPaidBackToCCStatus(false);
      setSelectedPartyId(null); setPartySearchQuery('');
      loadData(); setActiveView('DASHBOARD');
    }
  };

  const handleBankSubmit = async () => {
    if (!bankAmount || !selectedBankId) return Alert.alert('Error', 'Please select a bank account and enter the amount');
    let success = false;
    if (bankType === 'CREDIT' && selectedDueId) {
      success = await linkRepaymentToCC(selectedBankId, parseFloat(bankAmount), selectedDueId);
    } else {
      if (!bankDescription) return Alert.alert('Error', 'Please enter a description');
      success = await logBankTransaction(selectedBankId, bankType, parseFloat(bankAmount), bankDescription);
    }
    if (success) {
      Alert.alert('Success', 'Bank entry saved successfully');
      setBankAmount(''); setBankDescription(''); setSelectedDueId(null); setSelectedBankId(null);
      loadData(); setActiveView('DASHBOARD');
    }
  };

  const creditCards = accounts.filter(a => a.type === 'CREDIT_CARD');
  const bankAccounts = accounts.filter(a => a.type === 'BANK');
  const filteredParties = parties.filter(p => p.name.toLowerCase().includes(partySearchQuery.toLowerCase()));

  if (loading) return (
    <SafeAreaView style={styles.center}>
      <ActivityIndicator size="large" color="#7C4DFF" />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>💳 Dashboard</Text>
        {activeView !== 'DASHBOARD' && (
          <TouchableOpacity onPress={() => setActiveView('DASHBOARD')} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── DASHBOARD ── */}
        {activeView === 'DASHBOARD' && (
          <View>
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: '#1DB954' }]}>
                <Text style={styles.statLabel}>My Profit</Text>
                <Text style={styles.statAmount}>₹{analytics.totalMyBenefit}</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: '#FF6B6B' }]}>
                <Text style={styles.statLabel}>To Collect</Text>
                <Text style={styles.statAmount}>₹{analytics.totalPendingReceivables}</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: '#FF9F43' }]}>
                <Text style={styles.statLabel}>CC Dues</Text>
                <Text style={styles.statAmount}>₹{analytics.totalCCDues}</Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>NEW ENTRY</Text>
            <TouchableOpacity style={styles.actionBtn} onPress={() => setActiveView('CC_FORM')}>
              <Text style={styles.actionIcon}>💳</Text>
              <View>
                <Text style={styles.actionTitle}>Credit Card Swipe</Text>
                <Text style={styles.actionSub}>Log a new CC transaction</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#1a2a3a' }]} onPress={() => setActiveView('BANK_FORM')}>
              <Text style={styles.actionIcon}>🏦</Text>
              <View>
                <Text style={styles.actionTitle}>Bank Entry</Text>
                <Text style={styles.actionSub}>Payment received or sent</Text>
              </View>
            </TouchableOpacity>

            <Text style={styles.sectionLabel}>SETTINGS</Text>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#1a1a2e' }]} onPress={() => setActiveView('ACCOUNT_FORM')}>
              <Text style={styles.actionIcon}>⚙️</Text>
              <View>
                <Text style={styles.actionTitle}>Add Account / Card</Text>
                <Text style={styles.actionSub}>Link bank or credit card</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* ── ADD ACCOUNT ── */}
        {activeView === 'ACCOUNT_FORM' && (
          <View style={styles.form}>
            <Text style={styles.formTitle}>Add Account / Card</Text>

            <Text style={styles.fieldLabel}>Type</Text>
            <View style={styles.toggle}>
              <TouchableOpacity style={[styles.toggleOpt, accType === 'CREDIT_CARD' && styles.toggleOptActive]} onPress={() => setAccType('CREDIT_CARD')}>
                <Text style={[styles.toggleOptText, accType === 'CREDIT_CARD' && styles.toggleOptTextActive]}>💳 Credit Card</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.toggleOpt, accType === 'BANK' && styles.toggleOptActive]} onPress={() => setAccType('BANK')}>
                <Text style={[styles.toggleOptText, accType === 'BANK' && styles.toggleOptTextActive]}>🏦 Bank Account</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput style={styles.input} placeholder="e.g. HDFC Millennia" placeholderTextColor="#555" value={accName} onChangeText={setAccName} />

            <Text style={styles.fieldLabel}>Last 4 Digits</Text>
            <TextInput style={styles.input} placeholder="e.g. 1234" placeholderTextColor="#555" keyboardType="numeric" maxLength={4} value={accLast4} onChangeText={setAccLast4} />

            <TouchableOpacity style={styles.submitBtn} onPress={handleAccountSubmit}>
              <Text style={styles.submitBtnText}>Save Account</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── CC FORM ── */}
        {activeView === 'CC_FORM' && (
          <View style={styles.form}>
            <Text style={styles.formTitle}>CC Transaction</Text>

            <Text style={styles.fieldLabel}>Select Card</Text>
            {creditCards.length === 0
              ? <Text style={styles.emptyNote}>No credit cards found. Please add one first.</Text>
              : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                  {creditCards.map(cc => (
                    <TouchableOpacity key={cc.id} style={[styles.chip, selectedCCId === cc.id && styles.chipActive]} onPress={() => setSelectedCCId(cc.id)}>
                      <Text style={[styles.chipText, selectedCCId === cc.id && styles.chipTextActive]}>💳 {cc.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
            }

            <Text style={styles.fieldLabel}>Transaction Type</Text>
            <View style={styles.toggle}>
              <TouchableOpacity style={[styles.toggleOpt, ccType === 'PROXY' && styles.toggleOptActive]} onPress={() => setCcType('PROXY')}>
                <Text style={[styles.toggleOptText, ccType === 'PROXY' && styles.toggleOptTextActive]}>👥 Proxy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.toggleOpt, ccType === 'PERSONAL' && styles.toggleOptActive]} onPress={() => setCcType('PERSONAL')}>
                <Text style={[styles.toggleOptText, ccType === 'PERSONAL' && styles.toggleOptTextActive]}>👤 Personal</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Amount Deducted</Text>
            <TextInput style={styles.input} placeholder="₹ 0" placeholderTextColor="#555" keyboardType="numeric" value={amountDeducted} onChangeText={setAmountDeducted} />

            <Text style={styles.fieldLabel}>Date (optional)</Text>
            <TextInput style={styles.input} placeholder="YYYY-MM-DD" placeholderTextColor="#555" value={ccDate} onChangeText={setCcDate} />

            {ccType === 'PROXY' && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>PARTY DETAILS</Text>

                <Text style={styles.fieldLabel}>Select Party</Text>
                <TouchableOpacity style={[styles.input, { justifyContent: 'center' }]} onPress={() => setShowPartyDropdown(!showPartyDropdown)}>
                  <Text style={{ color: selectedPartyId ? '#fff' : '#555', fontSize: 15 }}>
                    {selectedPartyId ? parties.find(p => p.id === selectedPartyId)?.name : 'Search or select a party...'}
                  </Text>
                </TouchableOpacity>

                {showPartyDropdown && (
                  <View style={styles.dropdown}>
                    <TextInput style={styles.dropdownSearch} placeholder="Type to search..." placeholderTextColor="#555" value={partySearchQuery} onChangeText={setPartySearchQuery} autoFocus />
                    {filteredParties.length === 0
                      ? <Text style={{ color: '#555', padding: 14 }}>No parties found. Add from the Parties tab.</Text>
                      : filteredParties.map(p => (
                          <TouchableOpacity key={p.id} style={styles.dropdownItem} onPress={() => { setSelectedPartyId(p.id); setPartySearchQuery(''); setShowPartyDropdown(false); }}>
                            <Text style={{ color: '#fff', fontSize: 15 }}>{p.name}</Text>
                            {p.phone ? <Text style={{ color: '#555', fontSize: 12 }}>{p.phone}</Text> : null}
                          </TouchableOpacity>
                        ))
                    }
                  </View>
                )}

                <Text style={styles.fieldLabel}>Discount Given to Party</Text>
                <TextInput style={styles.input} placeholder="₹ 0" placeholderTextColor="#555" keyboardType="numeric" value={partyBenefit} onChangeText={setPartyBenefit} />

                <Text style={styles.fieldLabel}>Party Payment Status</Text>
                <View style={styles.toggle}>
                  <TouchableOpacity style={[styles.toggleOpt, !partyPaidStatus && styles.toggleOptActive]} onPress={() => setPartyPaidStatus(false)}>
                    <Text style={[styles.toggleOptText, !partyPaidStatus && styles.toggleOptTextActive]}>⏳ Pending</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.toggleOpt, partyPaidStatus && styles.toggleOptActive]} onPress={() => setPartyPaidStatus(true)}>
                    <Text style={[styles.toggleOptText, partyPaidStatus && styles.toggleOptTextActive]}>✅ Received</Text>
                  </TouchableOpacity>
                </View>

                {partyPaidStatus && (
                  <>
                    <Text style={styles.fieldLabel}>Amount Received</Text>
                    <TextInput style={styles.input} placeholder="₹ 0" placeholderTextColor="#555" keyboardType="numeric" value={actualAmountReceived} onChangeText={setActualAmountReceived} />

                    <Text style={styles.fieldLabel}>Received in Bank</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                      {bankAccounts.map(bank => (
                        <TouchableOpacity key={bank.id} style={[styles.chip, receivingBankId === bank.id && styles.chipActive]} onPress={() => setReceivingBankId(bank.id)}>
                          <Text style={[styles.chipText, receivingBankId === bank.id && styles.chipTextActive]}>🏦 {bank.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </>
                )}
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>BENEFITS</Text>
              <Text style={styles.fieldLabel}>Cashback / Reward Value</Text>
              <TextInput style={styles.input} placeholder="₹ 0" placeholderTextColor="#555" keyboardType="numeric" value={totalBenefitOnCard} onChangeText={setTotalBenefitOnCard} />
              <Text style={styles.fieldLabel}>My Margin</Text>
              <TextInput style={styles.input} placeholder="₹ 0" placeholderTextColor="#555" keyboardType="numeric" value={myBenefit} onChangeText={setMyBenefit} />
            </View>

            <Text style={styles.fieldLabel}>CC Bill Status</Text>
            <View style={styles.toggle}>
              <TouchableOpacity style={[styles.toggleOpt, !paidBackToCCStatus && styles.toggleOptActive]} onPress={() => setPaidBackToCCStatus(false)}>
                <Text style={[styles.toggleOptText, !paidBackToCCStatus && styles.toggleOptTextActive]}>⏳ Bill Pending</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.toggleOpt, paidBackToCCStatus && styles.toggleOptActive]} onPress={() => setPaidBackToCCStatus(true)}>
                <Text style={[styles.toggleOptText, paidBackToCCStatus && styles.toggleOptTextActive]}>✅ Bill Paid</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleCCSubmit}>
              <Text style={styles.submitBtnText}>Save CC Entry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── BANK FORM ── */}
        {activeView === 'BANK_FORM' && (
          <View style={styles.form}>
            <Text style={styles.formTitle}>Bank Entry</Text>

            <Text style={styles.fieldLabel}>Select Bank</Text>
            {bankAccounts.length === 0
              ? <Text style={styles.emptyNote}>No bank accounts found. Please add one first.</Text>
              : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                  {bankAccounts.map(bank => (
                    <TouchableOpacity key={bank.id} style={[styles.chip, selectedBankId === bank.id && styles.chipActive]} onPress={() => setSelectedBankId(bank.id)}>
                      <Text style={[styles.chipText, selectedBankId === bank.id && styles.chipTextActive]}>🏦 {bank.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
            }

            <Text style={styles.fieldLabel}>Entry Type</Text>
            <View style={styles.toggle}>
              <TouchableOpacity style={[styles.toggleOpt, bankType === 'CREDIT' && styles.toggleOptActive]} onPress={() => setBankType('CREDIT')}>
                <Text style={[styles.toggleOptText, bankType === 'CREDIT' && styles.toggleOptTextActive]}>📥 Money In</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.toggleOpt, bankType === 'DEBIT' && styles.toggleOptActive]} onPress={() => setBankType('DEBIT')}>
                <Text style={[styles.toggleOptText, bankType === 'DEBIT' && styles.toggleOptTextActive]}>📤 Money Out</Text>
              </TouchableOpacity>
            </View>

            {bankType === 'CREDIT' && pendingDues.length > 0 && (
              <View style={{ marginBottom: 20 }}>
                <Text style={styles.fieldLabel}>Link to Pending Due (optional)</Text>
                {pendingDues.map(due => (
                  <TouchableOpacity key={due.id} style={[styles.dueCard, selectedDueId === due.id && styles.dueCardActive]} onPress={() => setSelectedDueId(selectedDueId === due.id ? null : due.id)}>
                    <Text style={styles.dueName}>{due.party_name}</Text>
                    <Text style={[styles.dueAmount, selectedDueId === due.id && { color: '#7C4DFF' }]}>₹{due.amount_deducted - due.party_benefit}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.fieldLabel}>Amount</Text>
            <TextInput style={styles.input} placeholder="₹ 0" placeholderTextColor="#555" keyboardType="numeric" value={bankAmount} onChangeText={setBankAmount} />

            {(!selectedDueId || bankType === 'DEBIT') && (
              <>
                <Text style={styles.fieldLabel}>Description</Text>
                <TextInput style={styles.input} placeholder="e.g. Salary, Rent..." placeholderTextColor="#555" value={bankDescription} onChangeText={setBankDescription} />
              </>
            )}

            <TouchableOpacity style={styles.submitBtn} onPress={handleBankSubmit}>
              <Text style={styles.submitBtnText}>Save Bank Entry</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0d0d0d' },
  container: { flex: 1, backgroundColor: '#0d0d0d' },
  header: { paddingTop: 50, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#111', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#222' },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  backBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#222', borderRadius: 8 },
  backBtnText: { color: '#aaa', fontSize: 14 },
  scroll: { padding: 20, paddingBottom: 40 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  statCard: { flex: 1, borderRadius: 12, padding: 14 },
  statLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600', marginBottom: 6 },
  statAmount: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  sectionLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 10, marginTop: 4 },
  actionBtn: { backgroundColor: '#161b2e', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  actionIcon: { fontSize: 28 },
  actionTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  actionSub: { color: '#666', fontSize: 12, marginTop: 2 },
  form: { backgroundColor: '#111', borderRadius: 16, padding: 20 },
  formTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 24 },
  section: { marginTop: 8, marginBottom: 4, borderTopWidth: 1, borderTopColor: '#222', paddingTop: 16 },
  fieldLabel: { color: '#888', fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
  emptyNote: { color: '#FF6B6B', fontSize: 13, marginBottom: 20 },
  input: { backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#2a2a2a', borderRadius: 10, padding: 14, marginBottom: 18, fontSize: 15, color: '#fff' },
  toggle: { flexDirection: 'row', backgroundColor: '#1a1a1a', borderRadius: 10, padding: 4, marginBottom: 18 },
  toggleOpt: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  toggleOptActive: { backgroundColor: '#7C4DFF' },
  toggleOptText: { color: '#666', fontWeight: '600', fontSize: 13 },
  toggleOptTextActive: { color: '#fff' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#1a1a1a', marginRight: 8, borderWidth: 1, borderColor: '#2a2a2a' },
  chipActive: { backgroundColor: '#7C4DFF', borderColor: '#7C4DFF' },
  chipText: { color: '#888', fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  dueCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: '#1a1a1a', borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: '#2a2a2a' },
  dueCardActive: { borderColor: '#7C4DFF', backgroundColor: '#1a1030' },
  dueName: { color: '#ccc', fontSize: 14 },
  dueAmount: { color: '#FF6B6B', fontWeight: 'bold', fontSize: 14 },
  submitBtn: { backgroundColor: '#7C4DFF', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  dropdown: { backgroundColor: '#1a1a1a', borderRadius: 10, borderWidth: 1, borderColor: '#2a2a2a', marginBottom: 18, overflow: 'hidden' },
  dropdownSearch: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#2a2a2a', color: '#fff', fontSize: 14 },
  dropdownItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#222' },
});
