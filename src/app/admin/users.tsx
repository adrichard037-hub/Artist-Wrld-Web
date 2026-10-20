import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomNavigation from '@/components/bottom-navigation';
import { authenticatedFetch } from '@/lib/auth';

type AdminUser = {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'ARTIST' | 'BUYER' | 'DELIVERY_MAN';
  isActive: boolean;
  registrationComplete: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

function roleLabel(role: AdminUser['role']) {
  switch (role) {
    case 'ADMIN':
      return 'Administrator';
    case 'ARTIST':
      return 'Artist';
    case 'BUYER':
      return 'Buyer';
    case 'DELIVERY_MAN':
      return 'Delivery Man';
  }
}

function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export default function AdminUsersScreen() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminUser['role']>('BUYER');

  function openCreateForm() {
    setEditingUser(null);
    setFullName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setRole('BUYER');
    setFormVisible(true);
  }

  function openEditForm(user: AdminUser) {
    setEditingUser(user);
    setFullName(user.fullName);
    setUsername(user.username);
    setEmail(user.email);
    setPassword('');
    setRole(user.role);
    setFormVisible(true);
  }

  async function saveUser() {
    if (!fullName.trim() || !username.trim() || !email.trim()) {
      Alert.alert('Missing details', 'Enter the name, username, and email.');
      return;
    }

    if (!editingUser && password.length < 8) {
      Alert.alert('Password required', 'Use a password with at least 8 characters.');
      return;
    }

    setSaving(true);

    try {
      const isEditing = Boolean(editingUser);
      const endpoint = isEditing
        ? `/api/admin/users/${editingUser!.id}`
        : '/api/admin/users';

      const payload = {
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        role,
        ...(!isEditing ? { password } : {}),
      };

      const response = await authenticatedFetch(endpoint, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        message?: string;
        enrollmentToken?: string;
      };

      if (!response.ok) {
        throw new Error(data.message || 'The account could not be saved.');
      }

      setFormVisible(false);
      setPassword('');
      await loadUsers();

      if (!isEditing && data.enrollmentToken) {
        Alert.alert(
          'Account created',
          `The account was created, but security enrollment is still required. Provide this one-time enrollment token securely to the new user:\n\n${data.enrollmentToken}\n\nIt expires in 15 minutes. Do not share it publicly.`,
        );
      } else {
        Alert.alert(
          isEditing ? 'Account updated' : 'Account created',
          data.message || 'The operation completed successfully.',
        );
      }
    } catch (err) {
      Alert.alert(
        'Unable to save account',
        err instanceof Error ? err.message : 'An unexpected error occurred.',
      );
    } finally {
      setSaving(false);
    }
  }

  function toggleUserStatus(user: AdminUser) {
    const nextActive = !user.isActive;

    Alert.alert(
      nextActive ? 'Activate account?' : 'Deactivate account?',
      nextActive
        ? `Allow ${user.fullName} to access their account again?`
        : `Revoke account access for ${user.fullName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextActive ? 'Activate' : 'Deactivate',
          style: nextActive ? 'default' : 'destructive',
          onPress: () => {
            void (async () => {
              try {
                const response = await authenticatedFetch(
                  `/api/admin/users/${user.id}`,
                  {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isActive: nextActive }),
                  },
                );

                const data = (await response.json()) as { message?: string };

                if (!response.ok) {
                  throw new Error(
                    data.message || 'The account status could not be changed.',
                  );
                }

                await loadUsers();
                Alert.alert(
                  'Account updated',
                  data.message ||
                    `The account is now ${nextActive ? 'active' : 'inactive'}.`,
                );
              } catch (err) {
                Alert.alert(
                  'Unable to update account',
                  err instanceof Error
                    ? err.message
                    : 'An unexpected error occurred.',
                );
              }
            })();
          },
        },
      ],
    );
  }

  const loadUsers = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const response = await authenticatedFetch('/api/admin/users');
      const data = (await response.json()) as {
        message?: string;
        users?: AdminUser[];
      };

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to load user accounts.',
        );
      }

      if (!Array.isArray(data.users)) {
        throw new Error('The server returned an unexpected user list.');
      }

      setUsers(data.users);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while loading accounts.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const activeCount = users.filter((user) => user.isActive).length;
  const inactiveCount = users.length - activeCount;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadUsers(true)}
              tintColor="#BD6D4E"
              colors={['#BD6D4E']}
            />
          }
        >
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back to admin dashboard"
          >
            <Ionicons name="arrow-back" size={19} color="#292821" />
            <Text style={styles.backText}>Admin Dashboard</Text>
          </Pressable>

          <Text style={styles.eyebrow}>ARTIST-WRLD / ADMINISTRATION</Text>
          <Text style={styles.heading}>User Management</Text>
          <Text style={styles.subtitle}>
            View platform accounts, roles, and account status.
          </Text>

          <Pressable
            style={styles.createButton}
            onPress={openCreateForm}
            accessibilityRole="button"
          >
            <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
            <Text style={styles.createButtonText}>Create User</Text>
          </Pressable>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Total accounts</Text>
              <Text style={styles.summaryValue}>{users.length}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Active</Text>
              <Text style={styles.summaryValue}>{activeCount}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Inactive</Text>
              <Text style={styles.summaryValue}>{inactiveCount}</Text>
            </View>
          </View>

          <View style={styles.listHeadingRow}>
            <Text style={styles.sectionHeading}>PLATFORM ACCOUNTS</Text>
            <Pressable
              style={styles.refreshButton}
              onPress={() => void loadUsers(true)}
              disabled={loading || refreshing}
              accessibilityRole="button"
              accessibilityLabel="Refresh user accounts"
            >
              <Ionicons name="refresh-outline" size={17} color="#BD6D4E" />
              <Text style={styles.refreshText}>Refresh</Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#BD6D4E" />
              <Text style={styles.stateTitle}>Loading accounts</Text>
              <Text style={styles.stateText}>
                Retrieving user information securely.
              </Text>
            </View>
          ) : error ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="alert-circle-outline"
                size={32}
                color="#BD6D4E"
              />
              <Text style={styles.stateTitle}>Accounts could not be loaded</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable
                style={styles.primaryButton}
                onPress={() => void loadUsers()}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>Try again</Text>
              </Pressable>
            </View>
          ) : users.length === 0 ? (
            <View style={styles.stateCard}>
              <Ionicons
                name="people-outline"
                size={32}
                color="#BD6D4E"
              />
              <Text style={styles.stateTitle}>No accounts found</Text>
              <Text style={styles.stateText}>
                Accounts will appear here when they are available.
              </Text>
            </View>
          ) : (
            users.map((user) => (
              <View key={user.id} style={styles.userCard}>
                <View style={styles.userHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {initialsFor(user.fullName) ||
                        user.username.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.userIdentity}>
                    <Text style={styles.userName}>{user.fullName}</Text>
                    <Text style={styles.username}>@{user.username}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      user.isActive
                        ? styles.activeBadge
                        : styles.inactiveBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        user.isActive
                          ? styles.activeText
                          : styles.inactiveText,
                      ]}
                    >
                      {user.isActive ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardDivider} />

                <View style={styles.detailRow}>
                  <Ionicons
                    name="mail-outline"
                    size={17}
                    color="#858176"
                  />
                  <Text style={styles.detailText}>{user.email}</Text>
                </View>

                <View style={styles.detailRow}>
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color="#858176"
                  />
                  <Text style={styles.detailText}>{roleLabel(user.role)}</Text>
                </View>

                <View style={styles.detailRow}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={17}
                    color="#858176"
                  />
                  <Text style={styles.detailText}>
                    {user.twoFactorEnabled
                      ? 'Two-factor authentication enabled'
                      : 'Two-factor authentication not enabled'}
                  </Text>
                </View>

                {!user.registrationComplete && (
                  <View style={styles.enrollmentNotice}>
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color="#8A5A20"
                    />
                    <Text style={styles.enrollmentText}>
                      Registration or security enrollment is incomplete.
                    </Text>
                  </View>
                )}

                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.editButton}
                    onPress={() => openEditForm(user)}
                    accessibilityRole="button"
                  >
                    <Ionicons name="create-outline" size={16} color="#BD6D4E" />
                    <Text style={styles.editButtonText}>Edit</Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.statusActionButton,
                      user.isActive
                        ? styles.deactivateButton
                        : styles.activateButton,
                    ]}
                    onPress={() => toggleUserStatus(user)}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={user.isActive ? 'person-remove-outline' : 'person-add-outline'}
                      size={16}
                      color={user.isActive ? '#A34F3D' : '#287542'}
                    />
                    <Text
                      style={[
                        styles.statusActionText,
                        user.isActive
                          ? styles.deactivateText
                          : styles.activateText,
                      ]}
                    >
                      {user.isActive ? 'Deactivate' : 'Activate'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}

          <Text style={styles.footerNote}>
            Account security credentials are not displayed in this list.
          </Text>
        </ScrollView>

        <Modal
          visible={formVisible}
          animationType="slide"
          transparent
          onRequestClose={() => {
            if (!saving) setFormVisible(false);
          }}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleGroup}>
                  <Text style={styles.modalEyebrow}>ADMINISTRATION</Text>
                  <Text style={styles.modalTitle}>
                    {editingUser ? 'Edit User' : 'Create User'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    if (!saving) setFormVisible(false);
                  }}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel="Close account form"
                >
                  <Ionicons name="close-circle-outline" size={27} color="#858176" />
                </Pressable>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.inputLabel}>Full name</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter full name"
                  placeholderTextColor="#969084"
                  autoCapitalize="words"
                  editable={!saving}
                />

                <Text style={styles.inputLabel}>Username</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Enter username"
                  placeholderTextColor="#969084"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saving}
                />

                <Text style={styles.inputLabel}>Email address</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@example.com"
                  placeholderTextColor="#969084"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saving}
                />

                {!editingUser && (
                  <>
                    <Text style={styles.inputLabel}>Temporary password</Text>
                    <TextInput
                      style={styles.input}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="At least 8 characters"
                      placeholderTextColor="#969084"
                      secureTextEntry
                      autoCapitalize="none"
                      editable={!saving}
                    />
                    <Text style={styles.formHint}>
                      The new account must complete its security enrollment.
                    </Text>
                  </>
                )}

                <Text style={styles.inputLabel}>Account role</Text>
                <View style={styles.roleOptions}>
                  {([
                    ['ADMIN', 'Administrator'],
                    ['ARTIST', 'Artist'],
                    ['BUYER', 'Buyer'],
                    ['DELIVERY_MAN', 'Delivery Man'],
                  ] as const).map(([value, label]) => (
                    <Pressable
                      key={value}
                      style={[
                        styles.roleOption,
                        role === value && styles.roleOptionSelected,
                      ]}
                      onPress={() => setRole(value)}
                      disabled={saving}
                      accessibilityRole="button"
                      accessibilityState={{ selected: role === value }}
                    >
                      <Text
                        style={[
                          styles.roleOptionText,
                          role === value && styles.roleOptionTextSelected,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  style={[styles.saveButton, saving && styles.disabledButton]}
                  onPress={() => void saveUser()}
                  disabled={saving}
                  accessibilityRole="button"
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveButtonText}>
                      {editingUser ? 'Save Changes' : 'Create Account'}
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  style={styles.cancelButton}
                  onPress={() => setFormVisible(false)}
                  disabled={saving}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>

        <BottomNavigation />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  page: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingVertical: 8,
    marginBottom: 20,
  },
  backText: {
    color: '#292821',
    fontSize: 13,
    fontWeight: '600',
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginBottom: 8,
  },
  heading: {
    color: '#292821',
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    color: '#858176',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 25,
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 11,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E6DE',
    borderRadius: 15,
  },
  summaryLabel: {
    color: '#858176',
    fontSize: 10,
    fontWeight: '600',
  },
  summaryValue: {
    color: '#292821',
    fontSize: 23,
    fontWeight: '800',
    marginTop: 6,
  },
  listHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeading: {
    color: '#6F6A60',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 18,
    backgroundColor: '#F8EDE7',
  },
  refreshText: {
    color: '#BD6D4E',
    fontSize: 12,
    fontWeight: '700',
  },
  stateCard: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E6DE',
    borderRadius: 18,
  },
  stateTitle: {
    color: '#292821',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 12,
  },
  stateText: {
    color: '#858176',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 7,
  },
  primaryButton: {
    marginTop: 17,
    backgroundColor: '#BD6D4E',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E9E6DE',
    padding: 15,
    marginBottom: 12,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#F8EDE7',
  },
  avatarText: {
    color: '#BD6D4E',
    fontSize: 14,
    fontWeight: '800',
  },
  userIdentity: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    color: '#292821',
    fontSize: 14,
    fontWeight: '700',
  },
  username: {
    color: '#858176',
    fontSize: 12,
    marginTop: 3,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
  },
  activeBadge: {
    backgroundColor: '#E7F4E9',
  },
  inactiveBadge: {
    backgroundColor: '#F3E8E5',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  activeText: {
    color: '#287542',
  },
  inactiveText: {
    color: '#A34F3D',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F0EDE7',
    marginVertical: 13,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginTop: 8,
  },
  detailText: {
    flex: 1,
    color: '#5F5B52',
    fontSize: 12,
    lineHeight: 17,
  },
  enrollmentNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FFF5E6',
  },
  enrollmentText: {
    flex: 1,
    color: '#8A5A20',
    fontSize: 11,
    lineHeight: 16,
  },
  footerNote: {
    color: '#969084',
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 10,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#BD6D4E',
    borderRadius: 13,
    paddingVertical: 13,
    marginBottom: 18,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 15,
  },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E8CFC4',
    borderRadius: 10,
    backgroundColor: '#FFF9F6',
  },
  editButtonText: {
    color: '#BD6D4E',
    fontSize: 12,
    fontWeight: '700',
  },
  statusActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  deactivateButton: {
    backgroundColor: '#F8EDE7',
  },
  activateButton: {
    backgroundColor: '#E7F4E9',
  },
  statusActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  deactivateText: {
    color: '#A34F3D',
  },
  activateText: {
    color: '#287542',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(25, 23, 20, 0.48)',
  },
  modalCard: {
    maxHeight: '90%',
    backgroundColor: '#FAF9F6',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitleGroup: {
    flex: 1,
  },
  modalEyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  modalTitle: {
    color: '#292821',
    fontSize: 23,
    fontWeight: '800',
    marginTop: 5,
  },
  inputLabel: {
    color: '#5F5B52',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 12,
  },
  input: {
    minHeight: 47,
    borderWidth: 1,
    borderColor: '#E2DED5',
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: '#292821',
    backgroundColor: '#FFFFFF',
    fontSize: 13,
  },
  formHint: {
    color: '#858176',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 7,
  },
  roleOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleOption: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2DED5',
    backgroundColor: '#FFFFFF',
  },
  roleOptionSelected: {
    borderColor: '#BD6D4E',
    backgroundColor: '#F8EDE7',
  },
  roleOptionText: {
    color: '#5F5B52',
    fontSize: 11,
    fontWeight: '600',
  },
  roleOptionTextSelected: {
    color: '#A65338',
    fontWeight: '800',
  },
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 24,
    borderRadius: 12,
    backgroundColor: '#BD6D4E',
  },
  disabledButton: {
    opacity: 0.65,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 5,
  },
  cancelButtonText: {
    color: '#6F6A60',
    fontSize: 13,
    fontWeight: '700',
  },
});

