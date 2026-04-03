import { useEffect, useState, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { auth, logoutUser, getAccounts } from '../../database';

export default function AccountScreen() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const user = auth.currentUser;

  const load = async () => {
    setLoading(true);
    const accs = await getAccounts();
    setAccounts(accs);
    setLoading(false);
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logoutUser },
    ]);
  };

  const creditCards = accounts.filter(a => a.type === 'CREDIT_CARD');
  const bankAccounts = accounts.filter(a => a.type === 'BANK');

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>👤 Account</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user?.email?.charAt(0).toUpperCase() ?? '?'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.emailText}>{user?.email}</Text>
            <Text style={styles.uidText}>UID: {user?.uid?.slice(0, 12)}...</Text>
          </View>
        </View>

        {loading
          ? <ActivityIndicator size="large" color="#7C4DFF" style={{ marginTop: 20 }} />
          : <>
              {/* Credit Cards */}
              <Text style={styles.sectionLabel}>CREDIT CARDS</Text>
              {creditCards.length === 0
                ? <Text style={styles.emptyNote}>No credit cards linked.</Text>
                : creditCards.map(cc => (
                    <View key={cc.id} style={styles.accountCard}>
                      <Text style={styles.accountIcon}>💳</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.accountName}>{cc.name}</Text>
                        <Text style={styles.accountDigits}>•••• {cc.last4Digits}</Text>
                      </View>
                    </View>
                  ))
              }

              {/* Bank Accounts */}
              <Text style={[styles.sectionLabel, { marginTop: 20 }]}>BANK ACCOUNTS</Text>
              {bankAccounts.length === 0
                ? <Text style={styles.emptyNote}>No bank accounts linked.</Text>
                : bankAccounts.map(bank => (
                    <View key={bank.id} style={styles.accountCard}>
                      <Text style={styles.accountIcon}>🏦</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.accountName}>{bank.name}</Text>
                        <Text style={styles.accountDigits}>•••• {bank.last4Digits}</Text>
                      </View>
                    </View>
                  ))
              }
            </>
        }

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutBtnText}>Logout</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d0d' },
  header: { paddingTop: 50, paddingBottom: 16, paddingHorizontal: 20, backgroundColor: '#111', borderBottomWidth: 1, borderBottomColor: '#222' },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  scroll: { padding: 20, paddingBottom: 40 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#111', borderRadius: 16, padding: 20, marginBottom: 28, borderWidth: 1, borderColor: '#222' },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#7C4DFF', justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  emailText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  uidText: { color: '#555', fontSize: 12, marginTop: 3 },
  sectionLabel: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 12 },
  emptyNote: { color: '#555', fontSize: 13, marginBottom: 12 },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#111', borderRadius: 12, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: '#222' },
  accountIcon: { fontSize: 24 },
  accountName: { color: '#fff', fontSize: 15, fontWeight: '600' },
  accountDigits: { color: '#555', fontSize: 12, marginTop: 3 },
  logoutBtn: { marginTop: 32, backgroundColor: '#FF6B6B22', borderWidth: 1, borderColor: '#FF6B6B44', padding: 16, borderRadius: 12, alignItems: 'center' },
  logoutBtnText: { color: '#FF6B6B', fontSize: 16, fontWeight: 'bold' },
});
