import { useState } from 'react';
import { useRouter, Link } from 'expo-router';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomNavigation from '@/components/bottom-navigation';
import AdminProfileMenu from '@/components/AdminProfileMenu';
import { useAuth } from '@/lib/AuthContext';

const roleLabels = {
  ADMIN: 'Administrator',
  ARTIST: 'Artist',
  BUYER: 'Buyer',
  DELIVERY_MAN: 'Delivery Man',
} as const;

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isCheckingSession, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (isCheckingSession) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <Text style={styles.mutedText}>Loading your profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <Text style={styles.heading}>Sign in to view your profile</Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.replace('/login')}
          >
            <Text style={styles.primaryButtonText}>Go to login</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const initials = user.fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  async function handleSignOut() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);

    try {
      await signOut();
      router.replace('/login');
    } catch {
      Alert.alert(
        'Sign out unsuccessful',
        'Your session could not be closed. Please try again.',
      );
    } finally {
      setIsSigningOut(false);
    }
  }

  if (user.role === 'ADMIN') {
    return (
      <AdminProfileMenu
        user={user}
        isSigningOut={isSigningOut}
        onSignOut={handleSignOut}
      />
    );
  }
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>ARTIST-WRLD / ACCOUNT</Text>
        <Text style={styles.heading}>Your profile</Text>
        <Text style={styles.subtitle}>
          Your account details and access level.
        </Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {initials || user.username.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text style={styles.fullName}>{user.fullName}</Text>
          <Text style={styles.roleBadge}>
            {roleLabels[user.role]}
          </Text>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Username</Text>
            <Text style={styles.detailValue}>{user.username}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detailValue}>{user.email}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Account role</Text>
            <Text style={styles.detailValue}>
              {roleLabels[user.role]}
            </Text>
          </View>
        </View>

        {user.role === 'ARTIST' && (
          <Link href="/artist-dashboard" asChild>
            <Pressable
              style={{
                backgroundColor: '#BD6D4E',
                paddingVertical: 16,
                paddingHorizontal: 20,
                borderRadius: 14,
                alignItems: 'center',
                marginBottom: 16,
              }}
              accessibilityRole="button"
              accessibilityLabel="Open Artist Dashboard"
            >
              <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>
                Artist Dashboard
              </Text>
            </Pressable>
          </Link>
        )}

        <Pressable
          style={[
            styles.signOutButton,
            isSigningOut && styles.disabledButton,
          ]}
          onPress={handleSignOut}
          disabled={isSigningOut}
          accessibilityRole="button"
        >
          <Text style={styles.signOutText}>
            {isSigningOut ? 'Signing out...' : 'Sign out'}
          </Text>
        </Pressable>
      </ScrollView>

      <BottomNavigation />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 24,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 12,
  },
  heading: {
    color: '#292821',
    fontSize: 29,
    fontWeight: '700',
  },
  subtitle: {
    color: '#858176',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 28,
  },
  profileCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E9E6DE',
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 26,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8EDE7',
    borderColor: '#EAD5C9',
    borderWidth: 1,
    marginBottom: 14,
  },
  avatarText: {
    color: '#BD6D4E',
    fontSize: 24,
    fontWeight: '700',
  },
  fullName: {
    color: '#292821',
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
  },
  roleBadge: {
    color: '#BD6D4E',
    backgroundColor: '#F8EDE7',
    overflow: 'hidden',
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  divider: {
    alignSelf: 'stretch',
    height: 1,
    backgroundColor: '#E9E6DE',
    marginVertical: 24,
  },
  detailRow: {
    alignSelf: 'stretch',
    paddingVertical: 12,
    gap: 5,
  },
  detailLabel: {
    color: '#858176',
    fontSize: 12,
  },
  detailValue: {
    color: '#292821',
    fontSize: 15,
    fontWeight: '600',
  },
  primaryButton: {
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 24,
    backgroundColor: '#BD6D4E',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  signOutButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E9D5CC',
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 16,
    marginTop: 20,
  },
  signOutText: {
    color: '#BD6D4E',
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  mutedText: {
    color: '#858176',
    fontSize: 14,
  },
});


