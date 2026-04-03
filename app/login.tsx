import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { registerUser, loginUser, signInWithGoogle } from '../database';

// Try to import native Google Sign-In
let GoogleSignin: any = null;
try {
  GoogleSignin = require('@react-native-google-signin/google-signin').GoogleSignin;
} catch (e) {
  console.warn('⚠️ Native Google Sign-In not available:', e);
}

// Use WEB client ID (not Android) for GoogleSignin token generation
const WEB_CLIENT_ID = '894587111798-pvt78n81b4r7a1bl0qtta745chl52o5a.apps.googleusercontent.com';

// Initialize Google Sign-In if available
if (GoogleSignin) {
  try {
    GoogleSignin.configure({
      webClientId: WEB_CLIENT_ID,
      offlineAccess: false,
    });
    console.log('✅ GoogleSignin configured with WEB_CLIENT_ID');
  } catch (e) {
    console.error('❌ GoogleSignin configuration error:', e);
  }
}

export default function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(false);

  useEffect(() => {
    checkGoogleSignInAvailability();
  }, []);

  const checkGoogleSignInAvailability = async () => {
    try {
      if (GoogleSignin && typeof GoogleSignin.hasPlayServices === 'function') {
        const available = await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: false });
        console.log('✅ Google Play Services available:', available);
        setGoogleAvailable(true);
      } else {
        console.warn('⚠️ GoogleSignin module not properly initialized');
        setGoogleAvailable(false);
      }
    } catch (error) {
      console.error('❌ Error checking Google Play Services:', error);
      setGoogleAvailable(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      if (!GoogleSignin || !googleAvailable) {
        Alert.alert('Not Available', 'Google Sign-In is not available on this device');
        return;
      }

      setGoogleLoading(true);
      console.log('🔐 Starting native Google Sign-In...');
      
      // Try to get the currently signed-in user first
      try {
        const currentUser = await GoogleSignin.getCurrentUser();
        if (currentUser) {
          console.log('ℹ️ User already signed in:', currentUser.user.email);
        }
      } catch (e) {
        console.log('ℹ️ No current user');
      }

      // Trigger native Google Sign-In dialog
      console.log('🔐 Requesting Google authentication...');
      const userInfo = await GoogleSignin.signIn();
      
      // Handle both v6 (userInfo.user) and v7+ (userInfo directly) response shapes
      const user = userInfo.user ?? userInfo;
      const idToken = userInfo.idToken ?? userInfo.data?.idToken;

      console.log('✅ Google Sign-In Success, user:', user.email);
      console.log('🔐 ID Token available:', !!idToken);
      
      if (!idToken) {
        Alert.alert('Error', 'No ID token received from Google');
        setGoogleLoading(false);
        return;
      }
      
      // Sign in with Firebase
      console.log('🔐 Authenticating with Firebase...');
      const result = await signInWithGoogle(idToken);
      setGoogleLoading(false);
      
      if (!result.success) {
        console.error('🔴 Firebase auth failed:', result.error);
        Alert.alert('Sign-In Error', result.error);
      } else {
        console.log('✅ Firebase auth successful, user:', result.user?.email);
        // Navigation happens automatically via auth listener in _layout.tsx
      }
    } catch (error: any) {
      setGoogleLoading(false);
      console.error('🔴 Google Sign-In error:', error);
      
      // Provide helpful error messages
      let errorMessage = error.message || 'Please try again';
      if (error.code === 'PLAY_SERVICES_NOT_AVAILABLE') {
        errorMessage = 'Google Play Services is not installed or outdated';
      } else if (error.code === 'SIGN_IN_CANCELLED') {
        errorMessage = 'Sign-In was cancelled';
      }
      
      Alert.alert('Google Sign-In Failed', errorMessage);
    }
  };

  const handleSubmit = async () => {
    if (!email || !password) return Alert.alert('Error', 'Email and password are required');
    if (password.length < 6) return Alert.alert('Error', 'Password must be at least 6 characters');
    setLoading(true);
    const result = mode === 'login'
      ? await loginUser(email, password)
      : await registerUser(email, password);
    setLoading(false);
    if (!result.success) Alert.alert('Error', result.error);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.logo}>💳</Text>
            <Text style={styles.appName}>KharchaWasooli</Text>
            <Text style={styles.tagline}>Your personal finance tracker</Text>
          </View>

          <View style={styles.form}>
            {/* Google Button */}
            {googleAvailable && (
              <TouchableOpacity
                style={styles.googleBtn}
                onPress={handleGoogleSignIn}
                disabled={googleLoading}
              >
                {googleLoading
                  ? <ActivityIndicator color="#fff" />
                  : <>
                      <Text style={styles.googleIcon}>G</Text>
                      <Text style={styles.googleBtnText}>Continue with Google</Text>
                    </>
                }
              </TouchableOpacity>
            )}

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Email/Password Toggle */}
            <View style={styles.toggle}>
              <TouchableOpacity
                style={[styles.toggleOpt, mode === 'login' && styles.toggleOptActive]}
                onPress={() => setMode('login')}
              >
                <Text style={[styles.toggleOptText, mode === 'login' && styles.toggleOptTextActive]}>Login</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleOpt, mode === 'signup' && styles.toggleOptActive]}
                onPress={() => setMode('signup')}
              >
                <Text style={[styles.toggleOptText, mode === 'signup' && styles.toggleOptTextActive]}>Sign Up</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor="#555"
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="next"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.fieldLabel}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Min. 6 characters"
              placeholderTextColor="#555"
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.submitBtnText}>{mode === 'login' ? 'Login' : 'Create Account'}</Text>
              }
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d0d' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 40 },
  logo: { fontSize: 56, marginBottom: 12 },
  appName: { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  tagline: { color: '#555', fontSize: 14, marginTop: 6 },
  form: { backgroundColor: '#111', borderRadius: 16, padding: 20 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#2a2a2a', borderRadius: 12, padding: 14, marginBottom: 20 },
  googleIcon: { color: '#fff', fontSize: 16, fontWeight: 'bold', backgroundColor: '#4285F4', width: 24, height: 24, borderRadius: 12, textAlign: 'center', lineHeight: 24 },
  googleBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#2a2a2a' },
  dividerText: { color: '#555', fontSize: 13 },
  toggle: { flexDirection: 'row', backgroundColor: '#1a1a1a', borderRadius: 10, padding: 4, marginBottom: 20 },
  toggleOpt: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  toggleOptActive: { backgroundColor: '#7C4DFF' },
  toggleOptText: { color: '#555', fontWeight: '600', fontSize: 14 },
  toggleOptTextActive: { color: '#fff' },
  fieldLabel: { color: '#888', fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
  input: { backgroundColor: '#1a1a1a', borderWidth: 1, borderColor: '#2a2a2a', borderRadius: 10, padding: 14, marginBottom: 18, fontSize: 15, color: '#fff' },
  submitBtn: { backgroundColor: '#7C4DFF', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
