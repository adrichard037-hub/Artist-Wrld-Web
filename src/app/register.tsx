import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, router } from 'expo-router';
import { API_BASE_URL } from '@/lib/auth';
import * as SecureStore from '@/lib/secure-storage';

type PublicRole = 'buyer' | 'artist' | 'delivery';

type ApiResponse = {
  message?: string;
  enrollmentToken?: string;
  qrCodeDataUrl?: string;
  manualEntryKey?: string;
  expiresIn?: number;
  errors?: { field?: string; message?: string }[];
};

const roleOptions: { label: string; value: PublicRole; description: string }[] = [
  {
    label: 'Buyer',
    value: 'buyer',
    description: 'Discover and collect original artwork.',
  },
  {
    label: 'Artist',
    value: 'artist',
    description: 'Showcase and sell your artwork.',
  },
  {
    label: 'Delivery Man',
    value: 'delivery',
    description: 'Manage assigned artwork deliveries.',
  },
];

export default function RegisterScreen() {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<PublicRole>('buyer');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [step, setStep] = useState<'details' | 'authenticator' | 'verify'>(
    'details',
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [enrollmentToken, setEnrollmentToken] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [manualEntryKey, setManualEntryKey] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function readResponse(response: Response): Promise<ApiResponse> {
    return (await response.json().catch(() => ({}))) as ApiResponse;
  }

  async function startAuthenticatorSetup(token: string) {
    setError('');
    setMessage('');
    setIsLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/registration-2fa/setup`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enrollmentToken: token }),
        },
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || 'Unable to set up your authenticator.');
      }

      setQrCodeDataUrl(data.qrCodeDataUrl || '');
      setManualEntryKey(data.manualEntryKey || '');
      setMessage(data.message || 'Scan the QR code with your authenticator app.');
      setStep('authenticator');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the server. Please try again.',
      );
      setStep('authenticator');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRegister() {
    setError('');
    setMessage('');

    if (
      !fullName.trim() ||
      !username.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      setError('Complete all fields before continuing.');
      return;
    }

    if (fullName.trim().length < 2) {
      setError('Your full name must contain at least 2 characters.');
      return;
    }

    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username.trim())) {
      setError('Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError('Your password must contain between 8 and 128 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Your passwords do not match.');
      return;
    }

    if (!acceptedTerms) {
      setError('Please accept the terms and conditions to continue.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim().toLowerCase(),
          role,
          password,
          confirmPassword,
          acceptedTerms,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        const fieldErrors = data.errors
          ?.map((item) => item.message)
          .filter(Boolean);

        throw new Error(
          fieldErrors?.join('\n') ||
            data.message ||
            'Registration could not be completed.',
        );
      }

      if (!data.enrollmentToken) {
        throw new Error(
          'Your account was created, but the authenticator enrollment token was not returned. Contact support before registering again.',
        );
      }

      await SecureStore.setItemAsync(
        'artist_wrld_enrollment_token',
        data.enrollmentToken,
      );

      router.replace('/2fa-setup');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the server. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyAuthenticator() {
    setError('');
    setMessage('');

    if (!/^\d{6}$/.test(verificationCode)) {
      setError('Enter the six-digit code from your authenticator app.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/registration-2fa/enable`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enrollmentToken,
            code: verificationCode,
          }),
        },
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || 'Authenticator verification failed.');
      }

      setMessage(data.message || 'Registration is complete. You can now sign in.');
      setStep('verify');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify your code. Please try again.',
      );
    } finally {
      setIsLoading(false);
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
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/login')}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>‹  Sign in</Text>
          </Pressable>

          <Text style={styles.brand}>artist-wrld.</Text>
          <Text style={styles.tagline}>
            A home for original art and African creativity.
          </Text>
        </View>

        <View style={styles.card}>
          {step === 'details' && (
            <>
              <Text style={styles.eyebrow}>JOIN THE COMMUNITY</Text>
              <Text style={styles.title}>Create your account</Text>
              <Text style={styles.subtitle}>
                Your place to discover, create, and share original art.
              </Text>

              <Text style={styles.label}>Full name</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Enter your full name"
                placeholderTextColor="#8A928B"
                style={styles.input}
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={100}
                editable={!isLoading}
              />

              <Text style={styles.label}>Username</Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Choose a username"
                placeholderTextColor="#8A928B"
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={30}
                editable={!isLoading}
              />

              <Text style={styles.label}>Email address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#8A928B"
                style={styles.input}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                maxLength={254}
                editable={!isLoading}
              />

              <Text style={styles.label}>I want to join as a</Text>
              <View style={styles.roleList}>
                {roleOptions.map((option) => {
                  const selected = role === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setRole(option.value)}
                      style={[
                        styles.roleOption,
                        selected && styles.roleOptionSelected,
                      ]}
                      disabled={isLoading}
                    >
                      <View style={styles.roleText}>
                        <Text
                          style={[
                            styles.roleTitle,
                            selected && styles.roleTitleSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                        <Text style={styles.roleDescription}>
                          {option.description}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioOuter,
                          selected && styles.radioOuterSelected,
                        ]}
                      >
                        {selected && <View style={styles.radioInner} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 8 characters"
                  placeholderTextColor="#8A928B"
                  style={styles.passwordInput}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  maxLength={128}
                  editable={!isLoading}
                />
                <Pressable
                  onPress={() => setShowPassword((value) => !value)}
                  style={styles.eyeButton}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Text style={styles.eyeText}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.label}>Confirm password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Enter your password again"
                  placeholderTextColor="#8A928B"
                  style={styles.passwordInput}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  maxLength={128}
                  editable={!isLoading}
                />
                <Pressable
                  onPress={() => setShowConfirmPassword((value) => !value)}
                  style={styles.eyeButton}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                >
                  <Text style={styles.eyeText}>
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => setAcceptedTerms((value) => !value)}
                style={styles.termsRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptedTerms }}
                disabled={isLoading}
              >
                <View
                  style={[
                    styles.checkbox,
                    acceptedTerms && styles.checkboxChecked,
                  ]}
                >
                  {acceptedTerms && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.termsText}>
                  I accept the terms and conditions and privacy policy.
                </Text>
              </Pressable>

              {!!error && <Text style={styles.errorText}>{error}</Text>}

              <Pressable
                onPress={handleRegister}
                disabled={isLoading}
                style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Create account</Text>
                )}
              </Pressable>

              <Text style={styles.footerText}>
                Already have an account?{' '}
                <Link href="/login" style={styles.link}>
                  Sign in
                </Link>
              </Text>
            </>
          )}

          {step === 'authenticator' && (
            <>
              <Text style={styles.eyebrow}>ACCOUNT SECURITY</Text>
              <Text style={styles.title}>Set up your authenticator</Text>
              <Text style={styles.subtitle}>
                Scan this QR code with an authenticator app, such as Google
                Authenticator or Microsoft Authenticator. You must verify a code
                to finish creating your account.
              </Text>

              {!!qrCodeDataUrl && (
                <View style={styles.qrContainer}>
                  <Image
                    source={{ uri: qrCodeDataUrl }}
                    style={styles.qrImage}
                    resizeMode="contain"
                    accessibilityLabel="Authenticator setup QR code"
                  />
                </View>
              )}

              {!!manualEntryKey && (
                <View style={styles.keyContainer}>
                  <Text style={styles.label}>Manual setup key</Text>
                  <Text selectable style={styles.manualKey}>
                    {manualEntryKey}
                  </Text>
                  <Text style={styles.helperText}>
                    Keep this key private. Anyone who obtains it may be able to
                    generate your verification codes.
                  </Text>
                </View>
              )}

              {!!message && <Text style={styles.successText}>{message}</Text>}
              {!!error && <Text style={styles.errorText}>{error}</Text>}

              {!qrCodeDataUrl && (
                <Pressable
                  onPress={() => startAuthenticatorSetup(enrollmentToken)}
                  disabled={isLoading || !enrollmentToken}
                  style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Try setup again</Text>
                  )}
                </Pressable>
              )}

              {!!qrCodeDataUrl && (
                <>
                  <Text style={styles.label}>Six-digit verification code</Text>
                  <TextInput
                    value={verificationCode}
                    onChangeText={(value) =>
                      setVerificationCode(value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    placeholderTextColor="#8A928B"
                    style={styles.codeInput}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="one-time-code"
                    editable={!isLoading}
                  />

                  <Pressable
                    onPress={handleVerifyAuthenticator}
                    disabled={isLoading}
                    style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>
                        Verify and finish
                      </Text>
                    )}
                  </Pressable>
                </>
              )}
            </>
          )}

          {step === 'verify' && (
            <View style={styles.completeContainer}>
              <View style={styles.completeIcon}>
                <Text style={styles.completeCheck}>✓</Text>
              </View>
              <Text style={styles.title}>You&apos;re all set!</Text>
              <Text style={styles.subtitle}>
                Your account and authenticator have been verified. You can now
                sign in securely.
              </Text>
              {!!message && <Text style={styles.successText}>{message}</Text>}

              <Pressable
                onPress={() => router.replace('/login')}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>Continue to login</Text>
              </Pressable>
            </View>
          )}
        </View>

        <Text style={styles.bottomNote}>
          Original art. Independent voices. A connected community.
        </Text>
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
  },
  header: {
    width: '100%',
    maxWidth: 480,
    marginBottom: 24,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 2,
    marginBottom: 18,
  },
  backButtonText: {
    color: '#625E55',
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
  },
  brand: {
    color: '#292821',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1.4,
  },
  tagline: {
    marginTop: 7,
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  card: {
    width: '100%',
    maxWidth: 480,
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
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 10,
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
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 22,
  },
  label: {
    color: '#292821',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    fontFamily: 'DMSans_400Regular',
    minHeight: 49,
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 11,
    paddingHorizontal: 13,
    color: '#292821',
    fontSize: 14,
    backgroundColor: '#FFFFFF',
  },
  roleList: {
    gap: 9,
  },
  roleOption: {
    minHeight: 70,
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
  },
  roleOptionSelected: {
    borderColor: '#BD6D4E',
    backgroundColor: '#FBF1EC',
  },
  roleText: {
    flex: 1,
  },
  roleTitle: {
    color: '#292821',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    fontWeight: '700',
  },
  roleTitleSelected: {
    color: '#292821',
  },
  roleDescription: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#B8C2B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#BD6D4E',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#BD6D4E',
  },
  passwordRow: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  passwordInput: {
    fontFamily: 'DMSans_400Regular',
    flex: 1,
    minWidth: 0,
    minHeight: 47,
    paddingHorizontal: 13,
    color: '#292821',
    fontSize: 14,
  },
  eyeButton: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  eyeText: {
    color: '#BD6D4E',
    fontFamily: 'DMSans_700Bold',
    fontSize: 12,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    borderColor: '#AAB6AA',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#BD6D4E',
    borderColor: '#BD6D4E',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  termsText: {
    flex: 1,
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  primaryButton: {
    minHeight: 51,
    borderRadius: 999,
    backgroundColor: '#292821',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 20,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  footerText: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 20,
  },
  link: {
    color: '#c9592d',
    fontFamily: 'DMSans_700Bold',
    fontSize: 18,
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
  successText: {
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
  qrContainer: {
    alignSelf: 'center',
    width: 220,
    height: 220,
    borderWidth: 1,
    borderColor: '#E5E8DF',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginVertical: 8,
  },
  qrImage: {
    width: '100%',
    height: '100%',
  },
  keyContainer: {
    backgroundColor: '#F7F8F3',
    borderRadius: 11,
    padding: 12,
    marginTop: 12,
  },
  manualKey: {
    color: '#292821',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 3,
  },
  helperText: {
    color: '#625E55',
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  codeInput: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: '#DDD8CE',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    color: '#292821',
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: 8,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  completeContainer: {
    alignItems: 'stretch',
    paddingVertical: 12,
  },
  completeIcon: {
    alignSelf: 'center',
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#F6E7E0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  completeCheck: {
    color: '#BD6D4E',
    fontSize: 32,
    fontWeight: '700',
  },
  bottomNote: {
    maxWidth: 320,
    color: '#8B8376',
    fontFamily: 'DMSans_700Bold',
    fontSize: 10,
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: 22,
  },
});


