import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import * as SecureStore from '@/lib/secure-storage';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://10.194.137.177:4000';

type LoginResponse = {
  message?: string;
  sessionToken?: string;
  requiresTwoFactor?: boolean;
  requiresEnrollment?: boolean;
  challengeToken?: string;
  user?: {
    id: string;
    fullName: string;
    username: string;
    email: string;
    role: 'ADMIN' | 'ARTIST' | 'BUYER' | 'DELIVERY_MAN';
  };
};

export default function LoginScreen() {
  const router = useRouter();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);


  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submitCredentials() {
    if (!identifier.trim() || !password) {
      setError('Enter your username or email and password.');
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Platform': 'mobile',
        },
        credentials: 'include',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          rememberMe,
        }),
      });

      const data: LoginResponse = await response.json();

      if (!response.ok) {
        if (data.requiresEnrollment) {
          setError(
            data.message ||
              'Finish setting up your authenticator before signing in.',
          );
        } else {
          setError(data.message || 'Unable to sign in. Please try again.');
        }
        return;
      }

      if (data.requiresTwoFactor && data.challengeToken) {
        await SecureStore.setItemAsync(
          'artist_wrld_login_challenge_token',
          data.challengeToken,
        );

        router.replace('/login-verify');
        return;
      }

      setError(
        data.message ||
          'The server did not return a valid two-factor challenge. Sign-in was not completed.',
      );
    } catch {
      setError(
        'Could not connect to the server. Check that the backend is running and the API address is correct.',
      );
    } finally {
      setLoading(false);
    }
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
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/')}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>← Back to home</Text>
          </Pressable>

          <View style={styles.brandContainer}>
            <Text style={styles.brand}>artist-wrld.</Text>
            <Text style={styles.tagline}>
              Discover original art. Support independent African artists.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.eyebrow}>
              WELCOME BACK
            </Text>

            <Text style={styles.title}>
              Your art world awaits.
            </Text>

            <Text style={styles.subtitle}>
              Sign in to continue your journey through African art and creativity.
            </Text>

            <>
                <Text style={styles.label}>Username or email</Text>
                <TextInput
                  accessibilityLabel="Username or email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onChangeText={setIdentifier}
                  placeholder="Enter your username or email"
                  placeholderTextColor="#918C81"
                  returnKeyType="next"
                  style={styles.input}
                  value={identifier}
                />

                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    accessibilityLabel="Password"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={setPassword}
                    onSubmitEditing={submitCredentials}
                    placeholder="Enter your password"
                    placeholderTextColor="#918C81"
                    returnKeyType="go"
                    secureTextEntry={!showPassword}
                    style={styles.passwordInput}
                    value={password}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    onPress={() => setShowPassword((current) => !current)}
                    style={styles.passwordToggle}
                  >
                    <Text style={styles.passwordToggleText}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.rememberRow}>
                  <Text style={styles.rememberText}>Remember me</Text>
                  <Switch
                    accessibilityLabel="Remember me"
                    onValueChange={setRememberMe}
                    value={rememberMe}
                    trackColor={{ false: '#D8D4CA', true: '#BD6D4E' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={loading}
                  onPress={submitCredentials}
                  style={[
                    styles.primaryButton,
                    loading && styles.buttonDisabled,
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Sign in</Text>
                  )}
                </Pressable>
              </>

            {!!error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {error}
              </Text>
            )}

            {!!notice && !error && (
              <Text accessibilityRole="alert" style={styles.noticeText}>
                {notice}
              </Text>
            )}

            
              <Text style={styles.footerText}>
                New to Artist-Wrld?{' '}
                <Link href="/register" style={styles.link}>
                  Create an account
                </Link>
              </Text>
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
    justifyContent: 'center',
    paddingVertical: 28,
  },
  page: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    marginBottom: 20,
  },
  backButtonText: {
    color: '#625E55',
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
  },
  brandContainer: {
    marginBottom: 26,
  },
  brand: {
    color: '#292821',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 32,
    letterSpacing: -1.2,
  },
  tagline: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFDF9',
    borderRadius: 22,
    padding: 23,
    borderWidth: 1,
    borderColor: '#E7E2D8',
  },
  eyebrow: {
    color: '#BD6D4E',
    fontFamily: 'DMSans_700Bold',
    fontSize: 11,
    letterSpacing: 2,
    marginBottom: 11,
  },
  title: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 30,
    lineHeight: 38,
  },
  subtitle: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 9,
    marginBottom: 17,
  },
  label: {
    color: '#292821',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    marginTop: 15,
    marginBottom: 8,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 11,
    paddingHorizontal: 13,
    color: '#292821',
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    backgroundColor: '#FFFFFF',
  },
  passwordContainer: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 13,
    color: '#292821',
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
  },
  passwordToggle: {
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  passwordToggleText: {
    color: '#BD6D4E',
    fontFamily: 'DMSans_700Bold',
    fontSize: 12,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  rememberText: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: '#292821',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 22,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 5,
  },
  secondaryButtonText: {
    color: '#625E55',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
  },
  codeInput: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    color: '#292821',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 25,
    letterSpacing: 8,
    textAlign: 'center',
  },
  errorText: {
    color: '#A83228',
    backgroundColor: '#FFF0ED',
    borderRadius: 9,
    padding: 11,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
    overflow: 'hidden',
  },
  noticeText: {
    color: '#315A43',
    backgroundColor: '#EDF4E9',
    borderRadius: 9,
    padding: 11,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
    overflow: 'hidden',
  },
  footerText: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 23,
  },
  link: {
    color: '#BD6D4E',
    fontFamily: 'DMSans_700Bold',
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






