import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/lib/AuthContext';
import { authenticatedFetch } from '@/lib/auth';

export default function ProfileIsland() {
  const router = useRouter();
  const pathname = usePathname();
  const isActive =
    pathname === '/profile' ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/artist-dashboard' ||
    pathname.startsWith('/artist-dashboard/') ||
    pathname === '/buyer-dashboard' ||
    pathname.startsWith('/buyer-dashboard/') ||
    pathname === '/delivery-dashboard' ||
    pathname.startsWith('/delivery-dashboard/') ||
    pathname.startsWith('/artist/') ||
    pathname.startsWith('/buyer/') ||
    pathname.startsWith('/delivery/');
  const { user, isCheckingSession } = useAuth();

  const [profilePhoto, setProfilePhoto] = useState<{
    userId: string;
    image: string | null;
  } | null>(null);

  useEffect(() => {
    const currentUser = user;

    if (!currentUser) return;

    const accountId = currentUser.id;
    let active = true;

    async function loadProfilePhoto() {
      try {
        const response = await authenticatedFetch('/api/dashboard/profile');

        console.log('[ProfileIsland] Profile request status:', response.status);

        if (!response.ok) {
          console.warn('[ProfileIsland] Profile request failed.');
          return;
        }

        const payload = await response.json() as {
          user?: { id?: string; role?: string };
          profile?: {
            profileImage?: string | null;
            avatar?: string | null;
          } | null;
        };

        const image =
          payload.profile?.profileImage ??
          payload.profile?.avatar ??
          null;

        console.log('[ProfileIsland] Account role:', payload.user?.role ?? 'unknown');
        console.log('[ProfileIsland] Profile exists:', Boolean(payload.profile));
        console.log('[ProfileIsland] Photo exists:', Boolean(image));

        if (active) {
          setProfilePhoto({
            userId: accountId,
            image,
          });
        }
      } catch {
        // Keep the user's initials visible if the request fails.
      }
    }

    void loadProfilePhoto();

    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  if (isCheckingSession || !user) {
    return null;
  }

  const initials = user.fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <Pressable
      style={[styles.profileIsland, isActive && styles.profileIslandActive]}
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel={`Open profile for ${user.fullName}`}
    >
      <View style={styles.avatar}>
        {profilePhoto?.userId === user.id && profilePhoto.image ? (
          <Image
            source={{ uri: profilePhoto.image }}
            style={styles.avatarImage}
            resizeMode="cover"
            accessibilityLabel={`${user.fullName}'s profile photo`}
          />
        ) : (
          <Text style={styles.initials}>
            {initials || user.username.charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
      <View style={styles.statusDot} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileIsland: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E6DE',
    shadowColor: '#292821',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  profileIslandActive: {
    borderColor: '#BD6D4E',
    borderWidth: 2,
    backgroundColor: '#F8EDE7',
  },
  avatar: {
    width: 45,
    height: 45,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8EDE7',
    borderWidth: 1,
    borderColor: '#EAD5C9',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  initials: {
    color: '#BD6D4E',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statusDot: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#6D9B73',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});




