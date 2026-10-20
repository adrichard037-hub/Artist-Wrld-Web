import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from '@/lib/secure-storage';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://10.194.137.177:4000';

const ENROLLMENT_TOKEN_KEY = 'artist_wrld_enrollment_token';

type SetupResponse = {
  message?: string;
  qrCodeDataUrl?: string;
  manualEntryKey?: string;
};

export default function TwoFactorSetupScreen() {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [manualEntryKey, setManualEntryKey] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const loadSetup = useCallback(async () => {
    try {
      const enrollmentToken =
        await SecureStore.getItemAsync(ENROLLMENT_TOKEN_KEY);

      if (!enrollmentToken) {
        throw new Error(
          'Your registration session was not found. Please register again or contact support if your account was already created.',
        );
      }

      const response = await fetch(
        `${API_BASE_URL}/api/auth/registration-2fa/setup`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enrollmentToken }),
        },
      );

      const data = (await response.json().catch(() => ({}))) as SetupResponse;

      if (!response.ok) {
        throw new Error(data.message || 'Unable to set up your authenticator.');
      }

      if (!data.qrCodeDataUrl || !data.manualEntryKey) {
        throw new Error('The server did not return the complete authenticator setup.');
      }

      setQrCodeDataUrl(data.qrCodeDataUrl);
      setManualEntryKey(data.manualEntryKey);
      setMessage(data.message || 'Scan the QR code with your authenticator app.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the server. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSetup();
  }, [loadSetup]);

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
            <Text style={styles.eyebrow}>ACCOUNT SECURITY · STEP 2</Text>
            <Text style={styles.title}>Set up your authenticator</Text>
            <Text style={styles.subtitle}>
              Use an authenticator app, such as Google Authenticator or
              Microsoft Authenticator, to scan this QR code. You will verify
              a code on the next screen to complete setup.
            </Text>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#292821" />
                <Text style={styles.helperText}>Preparing your secure setup…</Text>
              </View>
            ) : (
              <>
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
                      Keep this key private. Anyone who obtains it may be able
                      to generate your verification codes.
                    </Text>
                  </View>
                )}
              </>
            )}

            {!!message && !error && (
              <Text style={styles.successText}>{message}</Text>
            )}

            {!!error && <Text style={styles.errorText}>{error}</Text>}

            {error ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void loadSetup()}
                disabled={loading}
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Try again</Text>
                )}
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/2fa-verify')}
                disabled={loading || !qrCodeDataUrl || !manualEntryKey}
                style={[
                  styles.primaryButton,
                  (loading || !qrCodeDataUrl || !manualEntryKey) &&
                    styles.buttonDisabled,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  Continue to verification
                </Text>
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/login')}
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
    marginBottom: 18,
  },
  loadingContainer: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  qrContainer: {
    alignSelf: 'center',
    width: 220,
    height: 220,
    borderWidth: 1,
    borderColor: '#E5E8DF',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 10,
    marginVertical: 12,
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
  label: {
    color: '#292821',
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    marginBottom: 8,
  },
  manualKey: {
    color: '#292821',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    letterSpacing: 1,
    lineHeight: 22,
  },
  helperText: {
    color: '#6E766F',
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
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
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  secondaryButton: {
    minHeight: 44,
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
