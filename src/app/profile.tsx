import { useEffect, useState } from 'react';
import { useRouter, Link } from 'expo-router';
import {
  Alert,
  Image,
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
import { authenticatedFetch } from '@/lib/auth';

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
  const [accountProfile, setAccountProfile] = useState<{
    userId: string;
    image: string | null;
  } | null>(null);

  useEffect(() => {
    if (user?.role !== 'ARTIST' && user?.role !== 'BUYER' && user?.role !== 'DELIVERY_MAN') return;

    const accountId = user.id;
    let active = true;

    async function loadAccountProfileImage() {
      try {
        const response = await authenticatedFetch('/api/dashboard/profile');
        const payload = await response.json() as {
          profile?: { profileImage?: string | null; avatar?: string | null };
          message?: string;
        };

        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load your profile image.');
        }

        if (active) {
          setAccountProfile({
            userId: accountId,
            image: payload.profile?.profileImage ?? payload.profile?.avatar ?? null,
          });
        }
      } catch (error) {
        if (active) {
          Alert.alert(
            'Profile image unavailable',
            error instanceof Error ? error.message : 'Unable to load your profile image.',
          );
        }
      }
    }

    void loadAccountProfileImage();

    return () => {
      active = false;
    };
  }, [user]);

  if (isCheckingSession) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <Text style={styles.mutedText}>Loading your profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user && isSigningOut) {
    return <SafeAreaView style={styles.safeArea} />;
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
            {(user.role === 'ARTIST' || user.role === 'BUYER' || user.role === 'DELIVERY_MAN') &&
            accountProfile?.userId === user.id &&
            accountProfile.image ? (
              <Image
                source={{ uri: accountProfile.image }}
                style={styles.avatarImage}
                accessibilityLabel={`${user.fullName}'s profile photo`}
              />
            ) : (
              <Text style={styles.avatarText}>
                {initials || user.username.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>


          <Text style={styles.fullName}>{user.fullName}</Text>
          <Text style={styles.roleBadge}>{roleLabels[user.role]}</Text>

          <View style={styles.divider} />

          


          
        </View>

        {user.role === 'ARTIST' && (
          <Link href="/artist-dashboard" asChild>
            <Pressable
              style={{
                backgroundColor: '#e96e3e',
                paddingVertical: 16,
                paddingHorizontal: 20,
                borderRadius: 50,
                alignItems: 'center',
                marginTop: 20,
                marginBottom: 20,
              }}
              accessibilityRole="button"
              accessibilityLabel="Open Artist Dashboard"
            >
              <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>
                Artist Dashboard
              </Text>
            </Pressable>
          </Link>
        )}

        {user.role === 'BUYER' && (
          <Link href="/buyer-dashboard" asChild>
            <Pressable
              style={{
                backgroundColor: '#e96e3e',
                paddingVertical: 16,
                paddingHorizontal: 20,
                borderRadius: 50,
                alignItems: 'center',
                marginTop: 20,
                marginBottom: 20,
              }}
              accessibilityRole="button"
              accessibilityLabel="Open Buyer Dashboard"
            >
              <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>
                Buyer Dashboard
              </Text>
            </Pressable>
          </Link>
        )}
        {user.role === 'DELIVERY_MAN' && (
          <Link href="/delivery-dashboard" asChild>
            <Pressable
              style={{
                backgroundColor: '#e96e3e',
                paddingVertical: 16,
                paddingHorizontal: 20,
                borderRadius: 50,
                alignItems: 'center',
                marginTop: 20,
                marginBottom: 20,
              }}
              accessibilityRole="button"
              accessibilityLabel="Open Delivery Dashboard"
            >
              <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>
                Delivery Dashboard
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
    fontFamily: 'PlayfairDisplay_500Medium',
    color: '#292821',
    fontSize: 29,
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
  },
  avatar: {
    width: 300,
    height: 300,
    borderRadius: 300,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8EDE7',
    borderColor: '#EAD5C9',
    borderWidth: 1,
    marginBottom: 14,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: '#d38364f8',
    fontSize: 24,
    fontWeight: '700',
  },
  photoActions: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  photoButton: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#BD6D4E',
    borderRadius: 50,
    paddingVertical: 12,
  },
  savePhotoButton: {
    backgroundColor: '#292821',
  },
  photoButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  photoHint: {
    color: '#858176',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  fullName: {
    fontFamily: 'PlayfairDisplay_500Medium',
    color: '#292821',
    fontSize: 21,
    textAlign: 'center',
  },
  roleBadge: {
    color: '#ee4907',
    backgroundColor: '#ebd4c9',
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
    borderRadius: 50,
    backgroundColor: '#be562d',
  },
  primaryButtonText: {
    color: '#fff8f8',
    fontWeight: '700',
  },
  signOutButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E9D5CC',
    borderWidth: 1,
    borderRadius: 50,
    paddingVertical: 14,
  
  },
  signOutText: {
    color: '#ce6d47',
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







