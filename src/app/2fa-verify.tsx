import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from '@/lib/secure-storage';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://10.194.137.177:4000';

const ENROLLMENT_TOKEN_KEY = 'artist_wrld_enrollment_token';

type VerifyResponse = {
  message?: string;
};

export default function TwoFactorVerifyScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    Keyboard.dismiss();
    setError('');
    setMessage('');

    const normalizedCode = code.replace(/\s/g, '');

    if (!/^\d{6}$/.test(normalizedCode)) {
      setError('Enter the six-digit code shown in your authenticator app.');
      return;
    }

    setLoading(true);

    try {
      const enrollmentToken =
        await SecureStore.getItemAsync(ENROLLMENT_TOKEN_KEY);

      if (!enrollmentToken) {
        throw new Error(
          'Your registration session was not found. Please register again.',
        );
      }

      const response = await fetch(
        `${API_BASE_URL}/api/auth/registration-2fa/enable`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enrollmentToken,
            code: normalizedCode,
          }),
        },
      );

      const data = (await response.json().catch(() => ({}))) as VerifyResponse;

      if (!response.ok) {
        throw new Error(
          data.message || 'Verification failed. Check the code and try again.',
        );
      }

      await SecureStore.deleteItemAsync(ENROLLMENT_TOKEN_KEY);
      setMessage(data.message || 'Authenticator verified successfully.');

      router.replace('/login');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the server. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.page}>
          <Text style={styles.brand}>artist-wrld.</Text>

          <View style={styles.card}>
            <Text style={styles.eyebrow}>ACCOUNT SECURITY · STEP 3</Text>
            <Text style={styles.title}>Verify your authenticator</Text>
            <Text style={styles.subtitle}>
              Open your authenticator app and enter the current six-digit code
              for your Artist-Wrld account. You must complete verification
              before you can sign in.
            </Text>

            <Text style={styles.label}>Authenticator code</Text>
            <TextInput
              value={code}
              onChangeText={(value) => {
                setCode(value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              placeholder="000000"
              placeholderTextColor="#A29D92"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              maxLength={6}
              editable={!loading}
              accessibilityLabel="Six-digit authenticator code"
              style={styles.codeInput}
              returnKeyType="done"
              onSubmitEditing={() => void handleVerify()}
            />

            {!!message && <Text style={styles.successText}>{message}</Text>}
            {!!error && <Text style={styles.errorText}>{error}</Text>}

            <Pressable
              accessibilityRole="button"
              onPress={() => void handleVerify()}
              disabled={loading}
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Verify and complete registration
                </Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/2fa-setup')}
              disabled={loading}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>
                Back to authenticator setup
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/login')}
              disabled={loading}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Return to login</Text>
            </Pressable>
          </View>

          <Text style={styles.bottomNote}>
            Original art. Independent voices. A connected community.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F2EFE7',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  page: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  brand: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 25,
    marginBottom: 22,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: '#FEFEFC',
    borderWidth: 1,
    borderColor: '#E5E0D5',
    borderRadius: 20,
    padding: 22,
  },
  eyebrow: {
    color: '#6C725F',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    letterSpacing: 1.5,
  },
  title: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.7,
    marginTop: 10,
  },
  subtitle: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 22,
  },
  label: {
    color: '#292821',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    marginBottom: 9,
  },
  codeInput: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: '#DAD5C9',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    color: '#292821',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 24,
    letterSpacing: 9,
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 51,
    borderRadius: 999,
    backgroundColor: '#292821',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 20,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    textAlign: 'center',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  secondaryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  secondaryButtonText: {
    color: '#625E55',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
  },
  errorText: {
    color: '#B42318',
    backgroundColor: '#FFF1F0',
    borderRadius: 9,
    padding: 11,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  successText: {
    color: '#285B3B',
    backgroundColor: '#EFF7EF',
    borderRadius: 9,
    padding: 11,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  bottomNote: {
    color: '#777268',
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 22,
  },
});
