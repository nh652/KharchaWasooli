import { useState, useCallback } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, ScrollView, TextInput, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { getAllParties, addParty, getPartyProfile } from '../../database';

export default function PartiesScreen() {
  const [activeView, setActiveView] = useState<'LIST' | 'ADD' | 'PROFILE'>('LIST');
  const [loading, setLoading] = useState(true);
  const [parties, setParties] = useState<any[]>([]);

  // Add form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  // Profile
  const [profile, setProfile] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadParties = async () => {
    setLoading(true);
    const list = await getAllParties();
    setParties(list);
    setLoading(false);
  };

  useFocusEffect(useCallback(() => { loadParties(); }, []));

  const handleAdd = async () => {
    if (!name) return Alert.alert('Error', 'Party name is required');
    const id = await addParty(name, phone);
    if (id) {
      Alert.alert('Success', 'Party added successfully');
      setName(''); setPhone('');
      loadParties();
      setActiveView('LIST');
    }
  };

  const openProfile = async (partyId: string) => {
    setProfileLoading(true);
    setActiveView('PROFILE');
    const data = await getPartyProfile(partyId);
    setProfile(data);
    setProfileLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {activeView !== 'LIST' && (
            <TouchableOpacity onPress={() => setActiveView('LIST')} style={styles.backBtn}>
              <Text style={styles.backBtnText}>←</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.headerTitle}>
            {activeView === 'LIST' ? '👥 Parties' : activeView === 'ADD' ? 'Add Party' : profile?.name ?? 'Profile'}
          </Text>
        </View>
        {activeView === 'LIST' && (
          <TouchableOpacity style={styles.addBtn} onPress={() => setActiveView('ADD')}>
            <Text style={styles.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* LIST */}
        {activeView === 'LIST' && (
          loading
            ? <ActivityIndicator size="large" color="#7C4DFF" style={{ marginTop: 40 }} />
            : parties.length === 0
              ? <Text style={styles.emptyNote}>No parties added yet. Tap "+ Add" to create one.</Text>
              : parties.map(p => (
                  <TouchableOpacity key={p.id} style={styles.partyCard} onPress={() => openProfile(p.id)}>
                    <View style={styles.partyAvatar}>
                      <Text style={styles.partyAvatarText}>{p.name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.partyName}>{p.name}</Text>
                      {p.phone ? <Text style={styles.partyPhone}>{p.phone}</Text> : null}
                    </View>
                    <Text style={{ color: '#7C4DFF', fontSize: 20 }}>›</Text>
                  </TouchableOpacity>
                ))
        )}

        {/* ADD FORM */}
        {activeView === 'ADD' && (
          <View style={styles.form}>
            <Text style={styles.fieldLabel}>Full Name</Text>
            <TextInput style={styles.input} placeholder="e.g. Rahul Sharma" placeholderTextColor="#555" value={name} onChangeText={setName} />

            <Text style={styles.fieldLabel}>Phone (optional)</Text>
            <TextInput style={styles.input} placeholder="e.g. 9876543210" placeholderTextColor="#555" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />

            <TouchableOpacity style={styles.submitBtn} onPress={handleAdd}>
              <Text style={styles.submitBtnText}>Save Party</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* PROFILE */}
        {activeView === 'PROFILE' && (
          profileLoading || !profile
            ? <ActivityIndicator size="large" color="#7C4DFF" style={{ marginTop: 40 }} />
            : <>
                <View style={[styles.outstandingCard]}>
                  <Text style={styles.outstandingLabel}>Total Outstanding</Text>
                  <Text style={styles.outstandingAmount}>₹{profile.totalOutstanding}</Text>
                </View>

                <Text style={styles.sectionLabel}>LAST 5 TRANSACTIONS</Text>
                {profile.transactions.length === 0
                  ? <Text style={styles.emptyNote}>No transactions found.</Text>
                  : profile.transactions.map((txn: any) => (
                      <View key={txn.id} style={styles.txnCard}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.txnAmount}>₹{txn.amount_deducted}</Text>
                          <Text style={styles.txnDate}>{txn.date?.slice(0, 10)}</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <View style={[styles.badge, { backgroundColor: txn.party_paid_status ? '#1DB95422' : '#FF6B6B22' }]}>
                            <Text style={[styles.badgeText, { color: txn.party_paid_status ? '#1DB954' : '#FF6B6B' }]}>
                              {txn.party_paid_status ? 'Paid' : 'Pending'}
                            </Text>
                          </View>
                          <Text style={styles.ccStatus}>
                            {txn.paid_back_to_cc_status ? '✓ CC Settled' : '⏳ CC Pending'}
                          </Text>
                        </View>
                      </View>
                    ))
                }
              </>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d0d' },
  header: { paddingTop: 50, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#111', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#222' },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  backBtn: { padding: 4 },
  backBtnText: { color: '#7C4DFF', fontSize: 22 },
  addBtn: { backgroundColor: '#7C4DFF', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  scroll: { padding: 20, paddingBottom: 40 },
  emptyNote: { color: '#555', fontSize: 14, marginTop: 20, textAlign: 'center' },
  partyCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#111', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  partyAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#7C4DFF33', justifyContent: 'center', alignItems: 'center' },
  partyAvatarText: { color: '#7C4DFF', fontSize: 18, fontWeight: 'bold' },
  partyName: { color: '#fff', fontSize: 15, fontWeight: '600' },
  partyPhone: { color: '#555', fontSize: 12, marginTop: 2 },
  form: { backgroundColor: '#111', borderRadius: 16, padding: 20 },
  fieldLabel: { color: '#888', fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
  input: { backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#2a2a2a', borderRadius: 10, padding: 14, marginBottom: 18, fontSize: 15, color: '#fff' },
  submitBtn: { backgroundColor: '#7C4DFF', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  outstandingCard: { backgroundColor: '#FF6B6B', borderRadius: 12, padding: 20, marginBottom: 24 },
  outstandingLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  outstandingAmount: { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  sectionLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 12 },
  txnCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  txnAmount: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  txnDate: { color: '#555', fontSize: 12, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  ccStatus: { color: '#555', fontSize: 11 },
});
