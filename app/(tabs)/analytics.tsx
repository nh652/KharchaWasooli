import { useEffect, useState, useCallback } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { getAnalyticsData, getDocs, getPendingCCTransactions } from '../../database';
import { collection } from 'firebase/firestore';
import { db } from '../../database';
import { getDocs as fsGetDocs, query, orderBy } from 'firebase/firestore';

export default function AnalyticsScreen() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState({ totalMyBenefit: 0, totalPendingReceivables: 0, totalCCDues: 0 });
  const [recentTxns, setRecentTxns] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAnalyticsData();
      setAnalytics(data);

      const q = query(collection(db, 'cc_transactions'), orderBy('date', 'desc'));
      const snap = await fsGetDocs(q);
      const txns: any[] = [];
      snap.forEach(d => txns.push({ id: d.id, ...d.data() }));
      setRecentTxns(txns.slice(0, 20));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  if (loading) return (
    <SafeAreaView style={styles.center}>
      <ActivityIndicator size="large" color="#7C4DFF" />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>📊 Analytics</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: '#1DB954' }]}>
            <Text style={styles.statLabel}>Total Profit</Text>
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
          <View style={[styles.statCard, { backgroundColor: '#7C4DFF' }]}>
            <Text style={styles.statLabel}>Net Position</Text>
            <Text style={styles.statAmount}>₹{analytics.totalMyBenefit - analytics.totalCCDues}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>RECENT TRANSACTIONS</Text>
        {recentTxns.length === 0
          ? <Text style={styles.emptyNote}>No transactions yet.</Text>
          : recentTxns.map(txn => (
              <View key={txn.id} style={styles.txnCard}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <View style={[styles.typeBadge, { backgroundColor: txn.type === 'PROXY' ? '#1a1a4a' : '#1a3a1a' }]}>
                      <Text style={[styles.typeBadgeText, { color: txn.type === 'PROXY' ? '#7C4DFF' : '#1DB954' }]}>{txn.type}</Text>
                    </View>
                    {txn.party_name ? <Text style={styles.partyName}>{txn.party_name}</Text> : null}
                  </View>
                  <Text style={styles.txnDate}>{txn.date?.slice(0, 10)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.txnAmount}>₹{txn.amount_deducted}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: txn.party_paid_status ? '#1DB95422' : '#FF6B6B22' }]}>
                    <Text style={[styles.statusText, { color: txn.party_paid_status ? '#1DB954' : '#FF6B6B' }]}>
                      {txn.party_paid_status ? 'Paid' : 'Pending'}
                    </Text>
                  </View>
                </View>
              </View>
            ))
        }
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0d0d0d' },
  container: { flex: 1, backgroundColor: '#0d0d0d' },
  header: { paddingTop: 50, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#111', borderBottomWidth: 1, borderBottomColor: '#222' },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  scroll: { padding: 20, paddingBottom: 40 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 28 },
  statCard: { borderRadius: 12, padding: 16, width: '47%' },
  statLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600', marginBottom: 6 },
  statAmount: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  sectionLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 12 },
  emptyNote: { color: '#555', fontSize: 14 },
  txnCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeBadgeText: { fontSize: 11, fontWeight: '700' },
  partyName: { color: '#ccc', fontSize: 13 },
  txnDate: { color: '#555', fontSize: 12, marginTop: 2 },
  txnAmount: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
});
