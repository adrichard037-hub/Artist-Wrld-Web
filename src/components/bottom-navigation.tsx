import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ProfileIsland from '@/components/profile-island';

type NavSection = 'home' | 'about' | 'gallery' | 'artists' | 'profile';

const navigationItems = [
  { key: 'home', label: 'Home', icon: 'home-outline', route: '/home' },
  {
    key: 'about',
    label: 'About',
    icon: 'information-circle-outline',
    route: '/about',
  },
  {
    key: 'gallery',
    label: 'Gallery',
    icon: 'images-outline',
    route: '/artworks',
  },
  {
    key: 'artists',
    label: 'Artists',
    icon: 'people-outline',
    route: '/artists',
  },
] as const;

function getActiveSection(pathname: string): NavSection | null {
  if (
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
    pathname.startsWith('/delivery/')
  ) {
    return 'profile';
  }

  if (pathname === '/about') return 'about';

  if (pathname === '/artworks' || pathname.startsWith('/artworks/')) {
    return 'gallery';
  }

  if (pathname === '/artists' || pathname.startsWith('/artists/')) {
    return 'artists';
  }

  return 'home';
}

export default function BottomNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const activeSection = getActiveSection(pathname);

  return (
    <View style={styles.bottomNavDock}>
      <View style={styles.bottomNavRow}>
        <View style={styles.bottomNavIsland}>
          {navigationItems.map((item) => {
            const isActive = activeSection === item.key;

            return (
              <Pressable
                key={item.key}
                style={[
                  styles.bottomNavItem,
                  isActive && styles.bottomNavItemActive,
                ]}
                onPress={() => {
                  if (!isActive) {
                    router.navigate(item.route as never);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isActive }}
              >
                <Ionicons
                  name={item.icon}
                  size={19}
                  color={isActive ? '#BD6D4E' : '#858176'}
                />
                <Text
                  style={[
                    styles.bottomNavLabel,
                    isActive && styles.bottomNavLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <ProfileIsland />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNavDock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingTop: 5,
    paddingBottom: 6,
  },
  bottomNavRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bottomNavIsland: {
    flex: 1,
    minWidth: 0,
    maxWidth: 340,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 5,
    paddingVertical: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E9E6DE',
    shadowColor: '#292821',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  bottomNavItem: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 20,
    paddingVertical: 3,
  },
  bottomNavItemActive: {
    backgroundColor: '#F8EDE7',
  },
  bottomNavLabel: {
    color: '#858176',
    fontSize: 9,
    fontWeight: '500',
  },
  bottomNavLabelActive: {
    color: '#BD6D4E',
    fontWeight: '700',
  },
});

