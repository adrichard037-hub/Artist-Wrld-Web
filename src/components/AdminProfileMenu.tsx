import { useState } from 'react';
import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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
import { useAuth } from '@/lib/AuthContext';

type IconName = ComponentProps<typeof Ionicons>['name'];

const adminItems: {
  label: string;
  icon: IconName;
}[] = [
  { label: 'My Profile', icon: 'person-circle-outline' },
  { label: 'User Management', icon: 'people-outline' },
  { label: 'Artwork Management', icon: 'images-outline' },
  { label: 'Orders & Sales', icon: 'receipt-outline' },
  { label: 'Artist Verification', icon: 'shield-checkmark-outline' },
  { label: 'Delivery Management', icon: 'car-outline' },
  { label: 'Report', icon: 'bar-chart-outline' },
  { label: 'User Activity', icon: 'time-outline' },
  { label: 'Deleted Users Audit Trail', icon: 'document-text-outline' },
  { label: 'Messages', icon: 'chatbubbles-outline' },
];

type AdminProfileMenuProps = {
  user: {
    fullName: string;
    username: string;
    email: string;
  };
  isSigningOut: boolean;
  onSignOut: () => Promise<void>;
};

export default function AdminProfileMenu({
  user,
  isSigningOut,
  onSignOut,
}: AdminProfileMenuProps) {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { signOut } = useAuth();
  const [settingsExpanded, setSettingsExpanded] = useState(false);

  const initials = user.fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  function showPendingSection(section: string) {
    Alert.alert(
      section,
      'This section has not been connected to its mobile screen yet.',
    );
  }

  async function handleMenuSignOut() {
    await onSignOut();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>ARTIST-WRLD / ADMINISTRATION</Text>
        <Text style={styles.heading}>Admin Dashboard</Text>
        <Text style={styles.subtitle}>
          Manage your platform and its community.
        </Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {initials || user.username.charAt(0).toUpperCase()}
            </Text>
          </View>

          <View style={styles.profileCopy}>
            <Text style={styles.fullName}>{user.fullName}</Text>
            <Text style={styles.username}>@{user.username}</Text>
            <Text style={styles.roleBadge}>Administrator</Text>
          </View>
        </View>

        <Text style={styles.sectionHeading}>ACCOUNT & MANAGEMENT</Text>

        <View style={styles.menuCard}>
          {adminItems.map((item, index) => (
            <View key={item.label}>
              {index > 0 && <View style={styles.rowDivider} />}
              <Pressable
                style={styles.menuRow}
                onPress={() => {
                  if (item.label === 'My Profile') {
                    Alert.alert(
                      'My Profile',
                      `${user.fullName}\n@${user.username}\n${user.email}`,
                    );
                    return;
                  }

                                    if (item.label === 'User Management') {
                    router.push('/admin/users' as never);
                    return;
                  }

                  const adminRoutes: Record<string, string> = {
                    'Artwork Management': '/admin/artwork-management',
                    'Orders & Sales': '/admin/orders-sales',
                    'Artist Verification': '/admin/artist-verification',
                    'Delivery Management': '/admin/delivery-management',
                    'Report': '/admin/report',
                    'User Activity': '/admin/user-activity',
                    'Deleted Users Audit Trail': '/admin/deleted-users',
                    'Messages': '/admin/messages',
                  };

                  const destination = adminRoutes[item.label];

                  if (destination) {
                    router.push(destination as never);
                    return;
                  }

                  showPendingSection(item.label);
                }}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <View style={styles.iconBox}>
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color="#BD6D4E"
                  />
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color="#A39B90"
                />
              </Pressable>
            </View>
          ))}

          <View style={styles.rowDivider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => setSettingsExpanded((expanded) => !expanded)}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            accessibilityState={{ expanded: settingsExpanded }}
          >
            <View style={styles.iconBox}>
              <Ionicons
                name="settings-outline"
                size={20}
                color="#BD6D4E"
              />
            </View>
            <Text style={styles.menuLabel}>Settings</Text>
            <Ionicons
              name={settingsExpanded ? 'chevron-down' : 'chevron-forward'}
              size={18}
              color="#A39B90"
            />
          </Pressable>

          {settingsExpanded && (
            <View style={styles.settingsGroup}>
              <Pressable
                style={styles.submenuRow}
                onPress={() => router.push('/admin/configuration-settings' as never)}
                accessibilityRole="button"
              >
                <Ionicons
                  name="options-outline"
                  size={18}
                  color="#BD6D4E"
                />
                <Text style={styles.submenuLabel}>
                  Configuration Settings
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color="#A39B90"
                />
              </Pressable>

              <View style={styles.rowDivider} />

              <Pressable
                style={styles.submenuRow}
                onPress={() => router.push('/admin/backup-restore' as never)}
                accessibilityRole="button"
              >
                <Ionicons
                  name="cloud-download-outline"
                  size={18}
                  color="#BD6D4E"
                />
                <Text style={styles.submenuLabel}>Backup & Restore</Text>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color="#A39B90"
                />
              </Pressable>
            </View>
          )}
        </View>

        <Pressable
          style={[
            styles.signOutButton,
            isSigningOut && styles.disabledButton,
          ]}
          onPress={handleMenuSignOut}
          disabled={isSigningOut}
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={19} color="#BD6D4E" />
          <Text style={styles.signOutText}>
            {isSigningOut ? 'Signing out...' : 'Log Out'}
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
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 18,
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.7,
    marginBottom: 9,
  },
  heading: {
    color: '#292821',
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: '#858176',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 7,
    marginBottom: 20,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E9E6DE',
    borderWidth: 1,
    borderRadius: 22,
    padding: 17,
    marginBottom: 25,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8EDE7',
    borderColor: '#EAD5C9',
    borderWidth: 1,
    marginRight: 14,
  },
  avatarText: {
    color: '#BD6D4E',
    fontSize: 21,
    fontWeight: '700',
  },
  profileCopy: {
    flex: 1,
    minWidth: 0,
  },
  fullName: {
    color: '#292821',
    fontSize: 17,
    fontWeight: '700',
  },
  username: {
    color: '#858176',
    fontSize: 13,
    marginTop: 4,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    color: '#BD6D4E',
    backgroundColor: '#F8EDE7',
    overflow: 'hidden',
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 8,
  },
  sectionHeading: {
    color: '#858176',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 10,
    marginLeft: 3,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E9E6DE',
    borderWidth: 1,
    borderRadius: 21,
    paddingHorizontal: 13,
    overflow: 'hidden',
  },
  menuRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8EDE7',
  },
  menuLabel: {
    flex: 1,
    color: '#39372F',
    fontSize: 13,
    fontWeight: '600',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F0EDE7',
    marginLeft: 48,
  },
  settingsGroup: {
    backgroundColor: '#FCFAF7',
    borderRadius: 13,
    paddingHorizontal: 9,
    marginBottom: 8,
  },
  submenuRow: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 7,
  },
  submenuLabel: {
    flex: 1,
    color: '#5C584F',
    fontSize: 12,
    fontWeight: '500',
  },
  signOutButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderColor: '#E9D5CC',
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    marginTop: 20,
    marginBottom: 8,
  },
  signOutText: {
    color: '#BD6D4E',
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
});


