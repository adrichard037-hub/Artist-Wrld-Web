import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomNavigation from '@/components/bottom-navigation';
import { useAuth } from '@/lib/AuthContext';
import { authenticatedFetch } from '@/lib/auth';

type DeliveryStatus = 'Assigned' | 'Picked Up' | 'In Transit' | 'Delivered';

type DeliveryAssignment = {
  id: string;
  orderReference?: string | null;
  artworkTitle: string;
  customerName: string;
  pickup: string;
  destination: string;
  scheduledDate?: string | null;
  status: DeliveryStatus;
  createdAt?: string;
  updatedAt?: string;
};

type Section =
  | 'overview'
  | 'all'
  | 'assigned'
  | 'transit'
  | 'completed'
  | 'messages'
  | 'profile'
  | 'settings';

type Theme = 'light' | 'dark' | 'system';

type Snapshot = {
  id: string;
  format?: string;
  createdAt?: string;
};

type Message = {
  id: string;
  senderId: string;
  recipientId: string;
  subject: string;
  body: string;
  createdAt?: string;
  readAt?: string | null;
};

type ApiPayload = {
  message?: string;
  assignments?: DeliveryAssignment[];
  assignment?: DeliveryAssignment;
  messages?: Message[];
  item?: Message;
  user?: { fullName?: string; email?: string };
  profile?: {
    phone?: string | null;
    serviceArea?: string | null;
    location?: string | null;
    profileImage?: string | null;
    avatar?: string | null;
  };
};

const THEME_KEY = 'artist-wrld-delivery-theme';

const STATUS_OPTIONS: DeliveryStatus[] = ['Assigned', 'Picked Up', 'In Transit', 'Delivered'];

const SECTIONS: {
  key: Section;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [

  { key: 'all', label: 'All Deliveries', icon: 'albums-outline' },
  { key: 'assigned', label: 'Awaiting Pickup', icon: 'cube-outline' },
  { key: 'transit', label: 'In Transit', icon: 'bicycle-outline' },
  { key: 'completed', label: 'Completed', icon: 'checkmark-circle-outline' },
  { key: 'messages', label: 'Messages', icon: 'chatbubbles-outline' },
  { key: 'profile', label: 'My Profile', icon: 'person-outline' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline' },
];

const LIST_SECTIONS: Section[] = ['all', 'assigned', 'transit', 'completed'];

const LIGHT = {
  background: '#FAF9F6',
  card: '#FFFFFF',
  text: '#292821',
  muted: '#716E65',
  border: '#E9E4DC',
  accent: '#BD6D4E',
  input: '#FFFFFF',
  soft: '#F2E8E1',
  success: '#397653',
  warning: '#A36A26',
  danger: '#A6443E',
};

const DARK = {
  background: '#1E1E1B',
  card: '#292923',
  text: '#F7F2EA',
  muted: '#C0B9AC',
  border: '#444139',
  accent: '#D58A6D',
  input: '#242420',
  soft: '#3A302A',
  success: '#85C99B',
  warning: '#E4B36C',
  danger: '#ED9288',
};

type Colors = typeof LIGHT;

function formatDate(value?: string | null): string {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not scheduled';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function statusColor(status: string, colors: Colors): string {
  if (status === 'Delivered') return colors.success;
  if (status === 'In Transit') return colors.accent;
  if (status === 'Picked Up') return colors.warning;
  return colors.muted;
}

async function pickImage(aspect: [number, number]): Promise<string | null> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to choose an image.');
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect,
      quality: 0.65,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];

    if (!asset.base64) {
      Alert.alert('Image unavailable', 'Please choose another image.');
      return null;
    }

    const mimeType = asset.mimeType?.toLowerCase() || 'image/jpeg';

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      Alert.alert('Unsupported photo', 'Please select a JPEG, PNG, or WebP image.');
      return null;
    }

    if (asset.base64.length > 7_000_000) {
      Alert.alert('Photo too large', 'Please choose a smaller photo and try again.');
      return null;
    }

    return `data:${mimeType};base64,${asset.base64}`;
  } catch (error) {
    Alert.alert('Image selection failed', errorMessage(error, 'Unable to select this image.'));
    return null;
  }
}

async function getJson(path: string, fallback: string): Promise<ApiPayload> {
  const response = await authenticatedFetch(path);
  const payload = await response.json() as ApiPayload;
  if (!response.ok) throw new Error(payload.message || fallback);
  return payload;
}

export default function DeliveryDashboard() {
  const router = useRouter();
  const { user, isCheckingSession } = useAuth();
  const systemDark = useColorScheme() === 'dark';

  const [section, setSection] = useState<Section>('all');
  const [theme, setTheme] = useState<Theme>('system');
  const [assignments, setAssignments] = useState<DeliveryAssignment[]>([]);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageRecipient, setMessageRecipient] = useState('');
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [profileImage, setProfileImage] = useState('');

  const [busy, setBusy] = useState(false);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');

  const colors = theme === 'dark' || (theme === 'system' && systemDark)
    ? DARK
    : LIGHT;

  const loadDashboard = useCallback(async () => {
    const results = await Promise.allSettled([
      getJson('/api/deliveries/', 'Unable to load your deliveries.'),
      getJson('/api/dashboard/profile', 'Unable to load your profile.'),
      getJson('/api/workspace/messages', 'Unable to load messages.'),
    ]);

    const failures: string[] = [];

    if (results[0].status === 'fulfilled') {
      const list = results[0].value.assignments;
      setAssignments(Array.isArray(list) ? list : []);
    } else {
      failures.push(errorMessage(results[0].reason, 'Deliveries unavailable'));
    }

    if (results[1].status === 'fulfilled') {
      const data = results[1].value;
      setFullName(data.user?.fullName ?? user?.fullName ?? '');
      setEmail(data.user?.email ?? user?.email ?? '');
      setPhone(data.profile?.phone ?? '');
      setServiceArea(data.profile?.serviceArea ?? data.profile?.location ?? '');
      setProfileImage(data.profile?.profileImage ?? data.profile?.avatar ?? '');
    } else {
      failures.push(errorMessage(results[1].reason, 'Profile unavailable'));
    }

    if (results[2].status === 'fulfilled') {
      setMessages(results[2].value.messages ?? []);
    } else {
      failures.push(errorMessage(results[2].reason, 'Messages unavailable'));
    }

    setLoadError(failures.join('\n'));
  }, [user]);

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(THEME_KEY)
      .then((saved) => {
        if (active && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setTheme(saved);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isCheckingSession) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (user.role !== 'DELIVERY_MAN' && user.role !== 'ADMIN') return;

    let active = true;

    async function load() {
      try {
        await loadDashboard();
      } catch (error) {
        if (active) setLoadError(errorMessage(error, 'Unable to load your dashboard.'));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [isCheckingSession, user, router, loadDashboard]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await loadDashboard();
    } catch (error) {
      setLoadError(errorMessage(error, 'Refresh failed.'));
    } finally {
      setRefreshing(false);
    }
  }

  const counts = useMemo(() => ({
    total: assignments.length,
    assigned: assignments.filter((item) => item.status === 'Assigned').length,
    transit: assignments.filter(
      (item) => item.status === 'Picked Up' || item.status === 'In Transit',
    ).length,
    completed: assignments.filter((item) => item.status === 'Delivered').length,
  }), [assignments]);

  const filteredAssignments = useMemo(() => {
    let result = [...assignments];

    if (section === 'assigned') {
      result = result.filter((item) => item.status === 'Assigned');
    } else if (section === 'transit') {
      result = result.filter(
        (item) => item.status === 'Picked Up' || item.status === 'In Transit',
      );
    } else if (section === 'completed') {
      result = result.filter((item) => item.status === 'Delivered');
    }

    const term = search.trim().toLowerCase();

    if (term) {
      result = result.filter((item) =>
        [
          item.artworkTitle,
          item.customerName,
          item.orderReference,
          item.pickup,
          item.destination,
          item.status,
        ].some((value) => value?.toLowerCase().includes(term)),
      );
    }

    return result;
  }, [assignments, section, search]);

  function goTo(next: Section) {
    setSection(next);
    setSearch('');
  }

  function changeStatus(assignment: DeliveryAssignment) {
    const nextStatuses = STATUS_OPTIONS.slice(STATUS_OPTIONS.indexOf(assignment.status) + 1);

    if (assignment.status === 'Delivered' || nextStatuses.length === 0) {
      Alert.alert('Delivery completed', 'This assignment is already marked as delivered.');
      return;
    }

    Alert.alert(
      'Update delivery status',
      `Current status: ${assignment.status}\n\nChoose the next status for "${assignment.artworkTitle}".`,
      [
        { text: 'Cancel', style: 'cancel' },
        ...nextStatuses.map((status) => ({
          text: status,
          onPress: () => {
            void updateStatus(assignment, status);
          },
        })),
      ],
    );
  }

  async function updateStatus(assignment: DeliveryAssignment, status: DeliveryStatus) {
    setUpdatingId(assignment.id);
    setNotice('');

    try {
      const response = await authenticatedFetch(
        `/api/deliveries/${encodeURIComponent(assignment.id)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      );

      const payload = await response.json() as ApiPayload;

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to update delivery status.');
      }

      const updated = payload.assignment;

      setAssignments((current) =>
        current.map((item) => {
          if (item.id !== assignment.id) return item;
          return updated && updated.id === item.id ? updated : { ...item, status };
        }),
      );

      setNotice(`Delivery status changed to "${status}".`);
    } catch (error) {
      Alert.alert('Update failed', errorMessage(error, 'Unable to update delivery status.'));
    } finally {
      setUpdatingId('');
    }
  }

  async function chooseProfileImage() {
    const image = await pickImage([1, 1]);

    if (image) {
      setProfileImage(image);
      setNotice('Photo selected. Tap Save Profile to save it.');
    }
  }

  async function sendMessage() {
    if (!messageRecipient.trim() || !messageSubject.trim() || !messageBody.trim()) {
      Alert.alert('Message', 'Enter the recipient account ID, subject, and message.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch('/api/workspace/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: messageRecipient.trim(),
          subject: messageSubject.trim(),
          body: messageBody.trim(),
        }),
      });

      const payload = await response.json() as ApiPayload;

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to send the message.');
      }

      const sent = payload.item;

      if (sent) {
        setMessages((current) => [sent, ...current]);
      }

      setMessageSubject('');
      setMessageBody('');
      setNotice('Message sent successfully.');
    } catch (error) {
      Alert.alert('Message failed', errorMessage(error, 'Unable to send the message.'));
    } finally {
      setBusy(false);
    }
  }

  async function markMessageRead(message: Message) {
    if (message.recipientId !== user?.id || message.readAt) return;

    try {
      const response = await authenticatedFetch(
        `/api/workspace/messages/${encodeURIComponent(message.id)}/read`,
        { method: 'PATCH' },
      );

      const payload = await response.json() as ApiPayload;

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to mark message as read.');
      }

      setMessages((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
    } catch (error) {
      Alert.alert('Messages', errorMessage(error, 'Unable to update the message.'));
    }
  }

  async function saveProfile() {
    if (!fullName.trim() || !email.trim()) {
      Alert.alert('Missing information', 'Full name and email are required.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch('/api/dashboard/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          serviceArea: serviceArea.trim() || null,
          ...(profileImage ? { avatar: profileImage } : {}),
        }),
      });

      const payload = await response.json() as ApiPayload;

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to save your profile.');
      }

      setNotice('Your delivery profile was saved.');
    } catch (error) {
      Alert.alert('Save failed', errorMessage(error, 'Unable to save your profile.'));
    } finally {
      setBusy(false);
    }
  }

  async function changeTheme(next: Theme) {
    setTheme(next);
    setNotice('');

    try {
      await AsyncStorage.setItem(THEME_KEY, next);

      const response = await authenticatedFetch('/api/dashboard/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'delivery-theme', value: next }),
      });

      if (!response.ok) {
        const payload = await response.json() as ApiPayload;
        throw new Error(payload.message || 'Unable to sync theme preference.');
      }

      setNotice('Theme preference saved.');
    } catch (error) {
      setNotice(`Theme saved on this device. Server sync: ${errorMessage(error, 'unavailable')}`);
    }
  }

  /* ---------- renderers ---------- */

  function renderAssignment(item: DeliveryAssignment) {
    const tint = statusColor(item.status, colors);
    const isUpdating = updatingId === item.id;

    return (
      <View
        key={item.id}
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{item.artworkTitle}</Text>
            <Text style={[styles.muted, { color: colors.muted }]}>
              {item.orderReference
                ? `Order ${item.orderReference}`
                : `Assignment ${item.id.slice(0, 8)}`}
            </Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: `${tint}20` }]}>
            <Text style={[styles.statusText, { color: tint }]}>{item.status.toUpperCase()}</Text>
          </View>
        </View>

        <DetailRow icon="person-outline" label="CUSTOMER" value={item.customerName} colors={colors} />
        <DetailRow icon="location-outline" label="PICKUP" value={item.pickup} colors={colors} />
        <DetailRow icon="navigate-outline" label="DESTINATION" value={item.destination} colors={colors} />
        <DetailRow
          icon="calendar-outline"
          label="SCHEDULED"
          value={formatDate(item.scheduledDate)}
          colors={colors}
        />

        {item.status !== 'Delivered' ? (
          <ActionButton
            title={isUpdating ? 'Updating...' : 'Update Status'}
            icon="arrow-forward-circle-outline"
            onPress={() => changeStatus(item)}
            disabled={isUpdating}
            colors={colors}
          />
        ) : (
          <View style={[styles.doneBox, { backgroundColor: colors.soft }]}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={[styles.doneText, { color: colors.success }]}>Delivery completed</Text>
          </View>
        )}
      </View>
    );
  }

  function renderOverview() {
    return (
      <>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionHeading, { color: colors.text }]}>Recent assignments</Text>
          <Pressable onPress={() => goTo('all')}>
            <Text style={[styles.link, { color: colors.accent }]}>View all</Text>
          </Pressable>
        </View>

        {assignments.length ? assignments.slice(0, 3).map(renderAssignment) : (
          <EmptyState
            icon="file-tray-outline"
            title="No assignments yet"
            detail="New delivery assignments will appear here when an administrator assigns them to you."
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderList() {
    const current = SECTIONS.find((item) => item.key === section);

    return (
      <>
        <Heading
          title={current?.label ?? 'Deliveries'}
          subtitle="Search and update the deliveries assigned to you."
          colors={colors}
        />

        <View style={[styles.searchBox, { backgroundColor: colors.input, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search deliveries, customers or addresses"
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.text }]}
            autoCapitalize="none"
            accessibilityLabel="Search deliveries"
          />
          {!!search && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={19} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <Text style={[styles.muted, { color: colors.muted }]}>
          {filteredAssignments.length} {filteredAssignments.length === 1 ? 'assignment' : 'assignments'}
        </Text>

        {filteredAssignments.length ? filteredAssignments.map(renderAssignment) : (
          <EmptyState
            icon="file-tray-outline"
            title="No matching deliveries"
            detail="Assignments matching this section and search will appear here."
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderProfile() {
    return (
      <>
        <Heading
          title="My Profile"
          subtitle="Keep your contact details and service area up to date."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.profileHeader}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatar} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
                <Ionicons name="person-outline" size={35} color={colors.accent} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {fullName || 'Delivery worker'}
              </Text>
              <Text style={[styles.muted, { color: colors.muted }]}>{user?.role === 'ADMIN' ? 'Administrator' : 'Delivery account'}</Text>
            </View>
          </View>

          <ActionButton
            title={profileImage ? 'Change Profile Photo' : 'Choose Profile Photo'}
            icon="image-outline"
            onPress={() => void chooseProfileImage()}
            disabled={busy}
            colors={colors}
            variant="outline"
          />
          <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your full name" colors={colors} />
          <Field
            label="Email address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            colors={colors}
          />
          <Field
            label="Phone number"
            value={phone}
            onChangeText={setPhone}
            placeholder="Your contact number"
            keyboardType="phone-pad"
            colors={colors}
          />
          <Field
            label="Service area"
            value={serviceArea}
            onChangeText={setServiceArea}
            placeholder="City, region or delivery zone"
            colors={colors}
          />
          <ActionButton
            title={busy ? 'Saving...' : 'Save Profile'}
            icon="checkmark-circle-outline"
            onPress={() => void saveProfile()}
            disabled={busy}
            colors={colors}
          />
        </View>
      </>
    );
  }

  function renderMessages() {
    return (
      <>
        <Heading
          title="Messages"
          subtitle="Contact the team and review your conversations."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Compose message</Text>
          <Field
            label="Recipient account ID"
            value={messageRecipient}
            onChangeText={setMessageRecipient}
            placeholder="Recipient user ID"
            autoCapitalize="none"
            colors={colors}
          />
          <Field
            label="Subject"
            value={messageSubject}
            onChangeText={setMessageSubject}
            placeholder="Message subject"
            colors={colors}
          />
          <Field
            label="Message"
            value={messageBody}
            onChangeText={setMessageBody}
            placeholder="Write your message..."
            multiline
            colors={colors}
          />
          <ActionButton
            title={busy ? 'Sending...' : 'Send Message'}
            icon="send-outline"
            onPress={() => void sendMessage()}
            disabled={busy}
            colors={colors}
          />
        </View>

        <Text style={[styles.sectionHeading, { color: colors.text }]}>Inbox & sent</Text>

        {messages.length ? messages.map((message) => {
          const incoming = message.recipientId === user?.id;

          return (
            <Pressable
              key={message.id}
              onPress={() => {
                if (incoming && !message.readAt) void markMessageRead(message);
                Alert.alert(
                  message.subject,
                  `${incoming ? 'From' : 'To'} account: ${incoming ? message.senderId : message.recipientId}\n\n${message.body}`,
                );
              }}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: colors.text, flex: 1 }]}>
                  {message.subject}
                </Text>
                {incoming && !message.readAt && (
                  <View style={[styles.statusPill, { backgroundColor: colors.soft }]}>
                    <Text style={[styles.statusText, { color: colors.accent }]}>UNREAD</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.muted, { color: colors.muted }]}>
                {incoming ? 'Received' : 'Sent'}{' \u00B7 '}{formatDate(message.createdAt)}
              </Text>
              <Text style={[styles.bodyText, { color: colors.text }]} numberOfLines={3}>
                {message.body}
              </Text>
            </Pressable>
          );
        }) : (
          <EmptyState
            icon="chatbubbles-outline"
            title="No messages yet"
            detail="Messages you send and receive will appear here."
            colors={colors}
          />
        )}
      </>
    );
  }

  const loadSnapshots = useCallback(async () => {
    try {
      const response = await authenticatedFetch('/api/workspace/backups');
      const payload = await response.json() as {
        message?: string;
        snapshots?: Snapshot[];
      };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to load your backups.');
      }

      setSnapshots(payload.snapshots ?? []);
    } catch (error) {
      setNotice(errorMessage(error, 'Unable to load your backups.'));
    }
  }, []);

  async function createBackup() {
    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch('/api/workspace/backup', {
        method: 'POST',
      });

      const payload = await response.json() as {
        message?: string;
        snapshot?: Snapshot;
      };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to create your backup.');
      }

      if (payload.snapshot) {
        setSnapshots((current) => [
          payload.snapshot!,
          ...current.filter((item) => item.id !== payload.snapshot!.id),
        ]);
      } else {
        await loadSnapshots();
      }

      setNotice('Server backup created successfully.');
      Alert.alert(
        'Backup created',
        'Your delivery account backup was saved on the server.',
      );
    } catch (error) {
      Alert.alert(
        'Backup failed',
        errorMessage(error, 'Unable to create your backup.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmRestoreBackup(snapshot: Snapshot) {
    Alert.alert(
      'Restore backup?',
      'Restoration is limited to your own delivery-account snapshot. Existing records are not overwritten.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: () => {
            void submitRestoreBackup(snapshot);
          },
        },
      ],
    );
  }

  async function submitRestoreBackup(snapshot: Snapshot) {
    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch('/api/workspace/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshotId: snapshot.id }),
      });

      const payload = await response.json() as {
        message?: string;
        restored?: Record<string, number>;
      };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to restore your backup.');
      }

      setNotice(
        `Restore completed. ${payload.message ?? 'Existing data was preserved.'}`,
      );

      await loadDashboard();
      await loadSnapshots();

      Alert.alert(
        'Restore completed',
        payload.message || 'Your backup was processed successfully.',
      );
    } catch (error) {
      Alert.alert(
        'Restore failed',
        errorMessage(error, 'Unable to restore your backup.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteBackup(snapshot: Snapshot) {
    Alert.alert(
      'Delete backup?',
      'This permanently deletes the selected backup snapshot. Your live account data is not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void submitDeleteBackup(snapshot);
          },
        },
      ],
    );
  }

  async function submitDeleteBackup(snapshot: Snapshot) {
    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch(
        `/api/workspace/backups/${encodeURIComponent(snapshot.id)}`,
        { method: 'DELETE' },
      );

      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as {
          message?: string;
        };

        throw new Error(payload.message || 'Unable to delete this backup.');
      }

      setSnapshots((current) =>
        current.filter((item) => item.id !== snapshot.id),
      );

      setNotice('Backup deleted.');
    } catch (error) {
      Alert.alert(
        'Delete failed',
        errorMessage(error, 'Unable to delete this backup.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function renderSettings() {
    return (
      <>
        <Heading
          title="Settings"
          subtitle="Personalise your workspace and manage your account."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.settingHeading}>
            <Ionicons name="contrast-outline" size={24} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Appearance</Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                Choose how Artist-Wrld looks on this device.
              </Text>
            </View>
          </View>

          <View style={styles.themeRow}>
            {(['light', 'dark', 'system'] as Theme[]).map((item) => (
              <Pressable
                key={item}
                onPress={() => void changeTheme(item)}
                style={[
                  styles.themeOption,
                  {
                    backgroundColor: theme === item ? colors.accent : colors.soft,
                    borderColor: theme === item ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text style={{ color: theme === item ? '#FFFFFF' : colors.text, fontWeight: '700' }}>
                  {item.charAt(0).toUpperCase() + item.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            onPress={() => {
              const next = !settingsExpanded;
              setSettingsExpanded(next);
              if (next) void loadSnapshots();
            }}
            style={styles.settingHeading}
            accessibilityRole="button"
            accessibilityState={{ expanded: settingsExpanded }}
          >
            <Ionicons name="cloud-download-outline" size={25} color={colors.accent} />

            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Backup & Restore
              </Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                Save or restore data associated with your delivery account.
              </Text>
            </View>

            <Ionicons
              name={settingsExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.muted}
            />
          </Pressable>

          {settingsExpanded && (
            <View style={{ marginTop: 16 }}>
              <ActionButton
                title={busy ? 'Working...' : 'Create Server Backup'}
                icon="cloud-upload-outline"
                onPress={() => void createBackup()}
                disabled={busy}
                colors={colors}
              />

              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                Available backups
              </Text>

              {snapshots.length ? snapshots.map((snapshot) => (
                <View
                  key={snapshot.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bodyText, { color: colors.text }]}>
                      {snapshot.createdAt
                        ? new Date(snapshot.createdAt).toLocaleString()
                        : 'Backup date unavailable'}
                    </Text>
                    <Text style={[styles.muted, { color: colors.muted }]}>
                      Snapshot {snapshot.id.slice(-10)}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable
                      onPress={() => confirmRestoreBackup(snapshot)}
                      disabled={busy}
                      accessibilityRole="button"
                      style={{
                        backgroundColor: colors.accent,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        borderRadius: 9,
                        opacity: busy ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                        Restore
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => confirmDeleteBackup(snapshot)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Delete backup"
                      style={{
                        borderWidth: 1,
                        borderColor: colors.border,
                        padding: 9,
                        borderRadius: 9,
                        opacity: busy ? 0.5 : 1,
                      }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={colors.danger}
                      />
                    </Pressable>
                  </View>
                </View>
              )) : (
                <Text style={[styles.muted, { color: colors.muted, marginVertical: 12 }]}>
                  No backups found. Create a backup to see it here.
                </Text>
              )}

              <Text style={[styles.muted, { color: colors.muted, marginTop: 12 }]}>
                Restores use the server&apos;s account-scoped, create-only process.
                Existing records are not overwritten. Backups do not reverse
                payments or transactions.
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.noticeBox, { backgroundColor: colors.soft }]}>
          <Ionicons name="shield-checkmark-outline" size={21} color={colors.accent} />
          <Text style={[styles.bodyText, { color: colors.text, flex: 1 }]}>
            Delivery assignments are stored on the server. Assignment creation and account access are controlled by your assigned permissions.
          </Text>
        </View>
      </>
    );
  }

  /* ---------- gates ---------- */

  if (isCheckingSession || !user) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.loadingScreen}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.muted, { color: colors.muted, marginTop: 12 }]}>
            {isCheckingSession ? 'Checking your account...' : 'Redirecting to sign in...'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (user.role !== 'DELIVERY_MAN' && user.role !== 'ADMIN') {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.loadingScreen}>
          <Ionicons name="lock-closed-outline" size={35} color={colors.accent} />
          <Text style={[styles.cardTitle, { color: colors.text, marginTop: 12 }]}>
            Delivery access only
          </Text>
          <Text style={[styles.muted, { color: colors.muted, textAlign: 'center' }]}>
            This dashboard is available to delivery workers and administrators.
          </Text>
          <ActionButton
            title="Return to Profile"
            icon="arrow-back-outline"
            onPress={() => router.replace('/profile')}
            colors={colors}
          />
        </View>
      </SafeAreaView>
    );
  }

  const firstName = (user.fullName || '').trim().split(/\s+/)[0];
  const unread = messages.filter(
    (message) => message.recipientId === user.id && !message.readAt,
  ).length;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.replace('/profile')}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back to Profile"
        >
          <Ionicons name="arrow-back-outline" size={23} color={colors.accent} />
          <Text style={[styles.backText, { color: colors.text }]}>Profile</Text>
        </Pressable>
        <Pressable
          onPress={() => goTo('profile')}
          style={[styles.topAvatar, { backgroundColor: colors.soft }]}
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
        >
          {profileImage ? (
            <Image source={{ uri: profileImage }} style={styles.topAvatarImage} resizeMode="cover" />
          ) : (
            <Ionicons name="person-outline" size={22} color={colors.accent} />
          )}
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.accent}
          />
        }
      >
        <View style={[styles.welcomeCard, { backgroundColor: colors.soft }]}>
          <Text style={[styles.eyebrow, { color: colors.accent }]}>ARTIST-WRLD LOGISTICS</Text>
          <Text style={[styles.welcomeTitle, { color: colors.text }]}>
            Welcome back{firstName ? `, ${firstName}` : ''}.
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            Keep every artwork moving safely from pickup to destination.
          </Text>
        </View>

        <View style={styles.statGrid}>
          <StatCard
            label="Awaiting pickup"
            value={String(counts.assigned)}
            icon="cube-outline"
            colors={colors}
            onPress={() => goTo('assigned')}
          />
          <StatCard
            label="On the way"
            value={String(counts.transit)}
            icon="bicycle-outline"
            colors={colors}
            onPress={() => goTo('transit')}
          />
          <StatCard
            label="Delivered"
            value={String(counts.completed)}
            icon="checkmark-circle-outline"
            colors={colors}
            onPress={() => goTo('completed')}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sectionNav}
        >
          {SECTIONS.map((item) => {
            const selected = section === item.key;

            return (
              <Pressable
                key={item.key}
                onPress={() => goTo(item.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[
                  styles.sectionTab,
                  {
                    backgroundColor: selected ? colors.accent : colors.card,
                    borderColor: selected ? colors.accent : colors.border,
                  },
                ]}
              >
                <Ionicons name={item.icon} size={18} color={selected ? '#FFFFFF' : colors.accent} />
                <Text
                  style={{
                    color: selected ? '#FFFFFF' : colors.text,
                    fontSize: 12,
                    fontWeight: '700',
                  }}
                >
                  {item.key === 'messages' && unread > 0 ? `${item.label} (${unread})` : item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {!!notice && (
          <View style={[styles.noticeBox, { backgroundColor: colors.soft }]}>
            <Text style={[styles.bodyText, { color: colors.text, flex: 1 }]}>{notice}</Text>
            <Pressable onPress={() => setNotice('')}>
              <Ionicons name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>
        )}

        {!!loadError && (
          <View style={[styles.errorBox, { borderColor: colors.danger, backgroundColor: colors.card }]}>
            <Ionicons name="alert-circle-outline" size={21} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Some data could not load</Text>
              <Text style={[styles.muted, { color: colors.muted }]}>{loadError}</Text>
            </View>
            <Pressable onPress={() => void handleRefresh()}>
              <Ionicons name="refresh-outline" size={21} color={colors.accent} />
            </Pressable>
          </View>
        )}

        {loading ? (
          <View style={styles.loadingInline}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.muted, { color: colors.muted }]}>Loading your deliveries...</Text>
          </View>
        ) : (
          <>
            {section === 'overview' && renderOverview()}
            {LIST_SECTIONS.includes(section) && renderList()}
            {section === 'messages' && renderMessages()}
            {section === 'profile' && renderProfile()}
            {section === 'settings' && renderSettings()}
          </>
        )}
      </ScrollView>

      <BottomNavigation />
    </SafeAreaView>
  );
}

/* ---------- shared components ---------- */

function Heading({ title, subtitle, colors }: { title: string; subtitle: string; colors: Colors }) {
  return (
    <View style={styles.headingBlock}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.muted, { color: colors.muted }]}>{subtitle}</Text>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  colors: Colors;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={17} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.detailLabel, { color: colors.muted }]}>{label}</Text>
        <Text style={[styles.bodyText, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
  autoCapitalize,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences';
  colors: Colors;
}) {
  return (
    <View style={styles.fieldBlock}>
      <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize ?? (keyboardType === 'email-address' ? 'none' : 'sentences')}
        style={[
          styles.input,
          { backgroundColor: colors.input, color: colors.text, borderColor: colors.border },
          multiline && styles.multiline,
        ]}
      />
    </View>
  );
}

function ActionButton({
  title,
  icon,
  onPress,
  disabled = false,
  variant = 'solid',
  colors,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'solid' | 'outline' | 'danger';
  colors: Colors;
}) {
  const solid = variant === 'solid';
  const tint = variant === 'danger' ? colors.danger : colors.accent;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.actionButton,
        {
          backgroundColor: solid ? colors.accent : 'transparent',
          borderColor: solid ? colors.accent : tint,
          opacity: disabled ? 0.65 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={19} color={solid ? '#FFFFFF' : tint} />
      <Text style={[styles.actionButtonText, { color: solid ? '#FFFFFF' : tint }]}>{title}</Text>
    </Pressable>
  );
}

function StatCard({
  label,
  value,
  icon,
  colors,
  onPress,
}: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  colors: Colors;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <Ionicons name={icon} size={21} color={colors.accent} />
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
    </Pressable>
  );
}

function EmptyState({
  icon,
  title,
  detail,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  colors: Colors;
}) {
  return (
    <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons name={icon} size={38} color={colors.accent} />
      <Text style={[styles.cardTitle, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.muted, { color: colors.muted, textAlign: 'center' }]}>{detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 100, gap: 17 },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 8 },
  loadingInline: { alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 19,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  backButton: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingRight: 12 },
  backText: { fontSize: 16, fontWeight: '700', marginLeft: 8 },
  topAvatar: { width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  topAvatarImage: { width: 43, height: 43, borderRadius: 22 },
  brandMark: { width: 43, height: 43, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 17, fontWeight: '800', letterSpacing: -0.5 },
  iconButton: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  welcomeCard: { borderRadius: 20, padding: 20, gap: 8 },
  eyebrow: { fontSize: 10, letterSpacing: 2, fontWeight: '900' },
  welcomeTitle: { fontSize: 25, lineHeight: 31, fontWeight: '800' },
  muted: { fontSize: 13, lineHeight: 20 },
  bodyText: { fontSize: 14, lineHeight: 21 },
  sectionTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  headingBlock: { gap: 5 },
  sectionHeading: { fontSize: 17, fontWeight: '800' },
  link: { fontSize: 12, fontWeight: '700' },

  statGrid: { flexDirection: 'row', gap: 9 },
  statCard: { flex: 1, minWidth: 0, paddingVertical: 15, paddingHorizontal: 10, borderRadius: 15, borderWidth: 1, gap: 5 },
  statValue: { fontSize: 23, fontWeight: '800' },
  statLabel: { fontSize: 11, lineHeight: 15 },

  sectionNav: { gap: 8, paddingRight: 6 },
  sectionTab: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 30, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 11 },

  noticeBox: { borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorBox: { borderWidth: 1, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },

  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13, minHeight: 48 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14 },

  card: { borderWidth: 1, borderRadius: 17, padding: 15, gap: 10 },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  detailLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 2 },
  doneBox: { borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneText: { fontSize: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', padding: 24, borderRadius: 17, borderWidth: 1, gap: 11 },

  fieldBlock: { gap: 7, marginTop: 7 },
  fieldLabel: { fontSize: 12, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, minHeight: 45 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  actionButton: { minHeight: 46, borderRadius: 30, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 4 },
  actionButtonText: { fontSize: 13, fontWeight: '800' },

  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 4 },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  settingHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  themeRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  themeOption: { flex: 1, alignItems: 'center', borderRadius: 25, borderWidth: 1, paddingVertical: 11 },
});


