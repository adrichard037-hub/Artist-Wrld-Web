import { useEffect, useState } from 'react';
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
import { useAuth } from '@/lib/AuthContext';
import { API_BASE_URL, SESSION_TOKEN_KEY } from '@/lib/auth';

const CHALLENGE_TOKEN_KEY = 'artist_wrld_login_challenge_token';

type VerifyLoginResponse = {
  message?: string;
  sessionToken?: string;
  user?: {
    id: string;
    fullName: string;
    username: string;
    email: string;
    role: 'ADMIN' | 'ARTIST' | 'BUYER' | 'DELIVERY_MAN';
  };
};

export default function LoginVerifyScreen() {
  const { refreshUser } = useAuth();

  const [code, setCode] = useState('');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    SecureStore.getItemAsync(CHALLENGE_TOKEN_KEY)
      .then((token) => {
        if (!active) return;

        if (!token) {
          router.replace('/login');
          return;
        }

        setReady(true);
      })
      .catch(() => {
        if (active) {
          setError('Unable to recover your sign-in challenge. Please sign in again.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function verifyCode() {
    Keyboard.dismiss();
    setError('');

    const normalizedCode = code.replace(/\D/g, '').slice(0, 6);

    if (!/^\d{6}$/.test(normalizedCode)) {
      setError('Enter the six-digit code from your authenticator app.');
      return;
    }

    setLoading(true);

    try {
      const challengeToken =
        await SecureStore.getItemAsync(CHALLENGE_TOKEN_KEY);

      if (!challengeToken) {
        await SecureStore.deleteItemAsync(CHALLENGE_TOKEN_KEY);
        router.replace('/login');
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/auth/2fa/verify-login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Platform': 'mobile',
          },
          body: JSON.stringify({
            challengeToken,
            code: normalizedCode,
          }),
        },
      );

      const data = (await response.json().catch(() => ({}))) as VerifyLoginResponse;

      if (!response.ok) {
        throw new Error(
          data.message || 'Verification failed. Check the code and try again.',
        );
      }

      if (!data.sessionToken || !data.user) {
        throw new Error(
          'The server did not return a verified session. Please try again.',
        );
      }

      await SecureStore.setItemAsync(SESSION_TOKEN_KEY, data.sessionToken);
      await SecureStore.deleteItemAsync(CHALLENGE_TOKEN_KEY);

      await refreshUser();

      router.replace('/home');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify your code. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function returnToLogin() {
    if (loading) return;

    await SecureStore.deleteItemAsync(CHALLENGE_TOKEN_KEY);
    router.replace('/login');
  }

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
            <Text style={styles.eyebrow}>SECURE SIGN IN · STEP 2</Text>

            <Text style={styles.title}>Verify it’s you.</Text>

            <Text style={styles.subtitle}>
              Open your authenticator app and enter the current six-digit
              verification code. Your account will be signed in only after
              the server verifies this code.
            </Text>

            <Text style={styles.label}>Authenticator code</Text>

            <TextInput
              value={code}
              onChangeText={(value) => {
                setCode(value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              placeholder="000000"
              placeholderTextColor="#918C81"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              maxLength={6}
              editable={ready && !loading}
              accessibilityLabel="Six-digit authenticator code"
              style={styles.codeInput}
              returnKeyType="done"
              onSubmitEditing={() => void verifyCode()}
            />

            {!!error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {error}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={!ready || loading}
              onPress={() => void verifyCode()}
              style={[
                styles.primaryButton,
                (!ready || loading) && styles.buttonDisabled,
              ]}
            >
              {loading || !ready ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Verify and sign in
                </Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => void returnToLogin()}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>
                Return to login
              </Text>
            </Pressable>
          </View>

          <Text style={styles.bottomNote}>
            ART, CULTURE & CONNECTION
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
    fontSize: 30,
    marginTop: 10,
  },
  subtitle: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 9,
    marginBottom: 20,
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
    borderColor: '#DDD8CE',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    color: '#292821',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 25,
    letterSpacing: 8,
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: '#292821',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 22,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
    textAlign: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  secondaryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  secondaryButtonText: {
    color: '#625E55',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
  },
  errorText: {
    color: '#A83228',
    backgroundColor: '#FFF0ED',
    borderRadius: 9,
    padding: 11,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    overflow: 'hidden',
  },
  bottomNote: {
    color: '#8B8376',
    fontFamily: 'DMSans_700Bold',
    fontSize: 10,
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: 24,
  },
});

