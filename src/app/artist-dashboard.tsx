import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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

type Section =
  | 'artwork'
  | 'add'
  | 'orders'
  | 'earnings'
  | 'messages'
  | 'profile'
  | 'settings';

type Theme = 'light' | 'dark' | 'system';

type Artwork = {
  id: string;
  title: string;
  category: string;
  price: string;
  description: string;
  image?: string | null;
  status: 'Draft' | 'Published';
};

type ApiArtwork = {
  id: string;
  title: string;
  category: string;
  price: number | string;
  description?: string | null;
  image?: string | null;
  status?: string;
};

type Order = {
  id: string;
  status?: string;
  total?: number | string;
  totalAmount?: number | string;
  amount?: number | string;
  createdAt?: string;
  artworkTitle?: string;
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

const THEME_KEY = 'artist-wrld-artist-theme';
const BACKUPS_KEY = 'artist-wrld-artist-backups';

type SavedBackup = {
  id: string;
  createdAt: string;
  artworkCount: number;
  json: string;
};

const SECTIONS: {
  key: Section;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'artwork', label: 'My Artwork', icon: 'images-outline' },
  { key: 'add', label: 'Add Artwork', icon: 'add-circle-outline' },
  { key: 'orders', label: 'Orders', icon: 'receipt-outline' },
  { key: 'earnings', label: 'Earnings', icon: 'wallet-outline' },
  { key: 'messages', label: 'Messages', icon: 'chatbubbles-outline' },
  { key: 'profile', label: 'My Profile', icon: 'person-outline' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline' },
];

const LIGHT = {
  background: '#FAF9F6',
  card: '#FFFFFF',
  text: '#302A26',
  muted: '#77716A',
  border: '#EEE5DE',
  accent: '#BD6D4E',
  input: '#FBFAF7',
  soft: '#F8EDE7',
  danger: '#B42318',
};

const DARK = {
  background: '#201F1B',
  card: '#2C2A25',
  text: '#F6F1E9',
  muted: '#C0B8AB',
  border: '#48443B',
  accent: '#BD6D4E',
  input: '#343129',
  soft: '#39342D',
  danger: '#FF8A80',
};

type Colors = typeof LIGHT;

function money(value: unknown): string {
  const amount = Number(value ?? 0);
  return `GH\u20B5 ${Number.isFinite(amount)
    ? amount.toLocaleString('en-GH', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })
    : '0'}`;
}

function orderTotal(order: Order): number {
  const value = Number(order.total ?? order.totalAmount ?? order.amount ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function dateLabel(value?: string): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString();
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function toArtwork(art: ApiArtwork, fallback?: Artwork): Artwork {
  return {
    id: art.id,
    title: art.title,
    category: art.category,
    price: String(art.price),
    description: art.description ?? '',
    image: art.image ?? fallback?.image ?? null,
    status:
      art.status === 'Published'
        ? 'Published'
        : art.status === 'Draft'
          ? 'Draft'
          : fallback?.status ?? 'Draft',
  };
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
      quality: 0.8,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];

    if (!asset.base64) {
      Alert.alert('Image unavailable', 'Please choose another image.');
      return null;
    }

    if (Math.ceil(asset.base64.length * 0.75) > 5 * 1024 * 1024) {
      Alert.alert('Image too large', 'Choose an image that is 5 MB or smaller.');
      return null;
    }

    return `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`;
  } catch (error) {
    Alert.alert('Image selection failed', errorMessage(error, 'Unable to select this image.'));
    return null;
  }
}

export default function ArtistDashboard() {
  const router = useRouter();
  const { user, isCheckingSession } = useAuth();
  const systemDark = useColorScheme() === 'dark';

  const [section, setSection] = useState<Section>('artwork');
  const [theme, setTheme] = useState<Theme>('system');

  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileLocation, setProfileLocation] = useState('');
  const [profileImage, setProfileImage] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImage, setNewImage] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Artwork | null>(null);

  const [messageRecipient, setMessageRecipient] = useState('');
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');

  const [backupText, setBackupText] = useState('');
  const [backupExpanded, setBackupExpanded] = useState(false);
  const [savedBackups, setSavedBackups] = useState<SavedBackup[]>([]);

  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');

  const colors = theme === 'dark' || (theme === 'system' && systemDark)
    ? DARK
    : LIGHT;

  const loadDashboard = useCallback(async () => {
    if (!user) return;

    async function getJson<T>(path: string, fallback: string): Promise<T> {
      const response = await authenticatedFetch(path);
      const payload = await response.json() as T & { message?: string };
      if (!response.ok) throw new Error(payload.message || fallback);
      return payload;
    }

    const results = await Promise.allSettled([
      getJson<{ artworks?: ApiArtwork[] }>('/api/artworks', 'Unable to load your artwork.'),
      getJson<{ orders?: Order[] }>('/api/workspace/orders', 'Unable to load orders.'),
      getJson<{ messages?: Message[] }>('/api/workspace/messages', 'Unable to load messages.'),
      getJson<{
        user?: { email?: string; fullName?: string };
        profile?: { bio?: string | null; location?: string | null; profileImage?: string | null };
      }>('/api/dashboard/profile', 'Unable to load your profile.'),
      getJson<{ preferences?: { key: string; value: string }[] }>(
        '/api/dashboard/preferences',
        'Unable to load preferences.',
      ),
    ]);

    const failures: string[] = [];

    if (results[0].status === 'fulfilled') {
      setArtworks((results[0].value.artworks ?? []).map((art) => toArtwork(art)));
    } else {
      failures.push(errorMessage(results[0].reason, 'Artwork unavailable'));
    }

    if (results[1].status === 'fulfilled') {
      setOrders(results[1].value.orders ?? []);
    } else {
      failures.push(errorMessage(results[1].reason, 'Orders unavailable'));
    }

    if (results[2].status === 'fulfilled') {
      setMessages(results[2].value.messages ?? []);
    } else {
      failures.push(errorMessage(results[2].reason, 'Messages unavailable'));
    }

    if (results[3].status === 'fulfilled') {
      const data = results[3].value;
      setProfileName(data.user?.fullName ?? user.fullName ?? '');
      setProfileEmail(data.user?.email ?? '');
      setProfileBio(data.profile?.bio ?? '');
      setProfileLocation(data.profile?.location ?? '');
      setProfileImage(data.profile?.profileImage ?? '');
    } else {
      failures.push(errorMessage(results[3].reason, 'Profile unavailable'));
    }

    if (results[4].status === 'fulfilled') {
      const savedTheme = results[4].value.preferences?.find(
        (item) => item.key === 'artist-theme',
      )?.value;

      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
        setTheme(savedTheme);
        AsyncStorage.setItem(THEME_KEY, savedTheme).catch(() => {});
      }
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

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(BACKUPS_KEY)
      .then((saved) => {
        if (!active || !saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setSavedBackups(parsed as SavedBackup[]);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  async function persistBackups(next: SavedBackup[]) {
    setSavedBackups(next);
    try {
      await AsyncStorage.setItem(BACKUPS_KEY, JSON.stringify(next));
    } catch (error) {
      Alert.alert('Backup not stored', errorMessage(error, 'Unable to store this backup on your device.'));
    }
  }

  function confirmDeleteSavedBackup(entry: SavedBackup) {
    Alert.alert(
      'Delete backup?',
      'This removes the saved backup from this device. Your artwork and account are not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void persistBackups(savedBackups.filter((item) => item.id !== entry.id));
            setNotice('Backup deleted.');
          },
        },
      ],
    );
  }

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

  async function send(
    path: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body: unknown,
    fallback: string,
  ) {
    const response = await authenticatedFetch(path, {
      method,
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
    const payload = await response.json() as {
      message?: string;
      artwork?: ApiArtwork;
      item?: Message;
    };
    if (!response.ok) throw new Error(payload.message || fallback);
    return payload;
  }

  async function saveProfile() {
    if (!user) return;

    if (profileName.trim().length < 2) {
      Alert.alert('Name required', 'Your full name must contain at least two characters.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      await send(
        '/api/dashboard/profile',
        'PUT',
        {
          fullName: profileName.trim(),
          ...(profileEmail.trim() ? { email: profileEmail.trim() } : {}),
          bio: profileBio,
          location: profileLocation,
          profileImage: profileImage || null,
        },
        'Unable to save your profile.',
      );
      setNotice('Your artist profile was saved.');
    } catch (error) {
      Alert.alert('Save failed', errorMessage(error, 'Unable to save your profile.'));
    } finally {
      setBusy(false);
    }
  }

  async function chooseProfileImage() {
    const image = await pickImage([1, 1]);
    if (image) {
      setProfileImage(image);
      setNotice('Photo selected. Tap Save Profile to save it.');
    }
  }

  async function chooseNewImage() {
    const image = await pickImage([4, 3]);
    if (image) setNewImage(image);
  }

  async function chooseDraftImage() {
    const image = await pickImage([4, 3]);
    if (image) setDraft((current) => (current ? { ...current, image } : current));
  }

  async function createArtwork() {
    if (!newTitle.trim() || !newCategory.trim() || !newPrice.trim()) {
      Alert.alert('Missing details', 'Enter a title, category, and price.');
      return;
    }

    const price = Number(newPrice);

    if (!Number.isFinite(price) || price <= 0) {
      Alert.alert('Invalid price', 'Enter a price greater than zero.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const payload = await send(
        '/api/artworks',
        'POST',
        {
          title: newTitle.trim(),
          category: newCategory.trim(),
          price,
          description: newDescription.trim(),
          image: newImage.trim() || null,
          status: 'Draft',
        },
        'Unable to create artwork.',
      );

      if (payload.artwork) {
        const created = toArtwork(payload.artwork);
        if (!created.image && newImage) created.image = newImage;
        setArtworks((current) => [created, ...current]);
      }

      setNewTitle('');
      setNewCategory('');
      setNewPrice('');
      setNewDescription('');
      setNewImage('');
      setNotice('Artwork saved as a draft. Publish it from My Artwork once your account is approved.');
      setSection('artwork');
    } catch (error) {
      Alert.alert('Creation failed', errorMessage(error, 'Unable to create artwork.'));
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!draft?.title.trim() || !draft.category.trim() || !draft.price.trim()) {
      Alert.alert('Missing details', 'Enter an artwork title, category and price.');
      return;
    }

    const price = Number(draft.price);

    if (!Number.isFinite(price) || price <= 0) {
      Alert.alert('Invalid price', 'Enter a price greater than zero.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const payload = await send(
        `/api/artworks/${encodeURIComponent(draft.id)}`,
        'PATCH',
        {
          title: draft.title.trim(),
          category: draft.category.trim(),
          price,
          description: draft.description,
          image: draft.image ?? null,
        },
        'Unable to save your artwork.',
      );

      if (!payload.artwork) {
        throw new Error('The server did not return the updated artwork.');
      }

      const saved = toArtwork(payload.artwork, draft);
      setArtworks((current) => current.map((art) => (art.id === saved.id ? saved : art)));
      setEditingId(null);
      setDraft(null);
      setNotice('Your artwork changes were saved.');
    } catch (error) {
      Alert.alert('Save failed', errorMessage(error, 'Unable to save your artwork.'));
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(art: Artwork) {
    const next = art.status === 'Published' ? 'Draft' : 'Published';
    setBusy(true);
    setNotice('');

    try {
      await send(
        `/api/artworks/${encodeURIComponent(art.id)}`,
        'PATCH',
        { status: next },
        'Unable to update artwork status.',
      );
      setArtworks((current) =>
        current.map((item) => (item.id === art.id ? { ...item, status: next } : item)),
      );
      setNotice(`Artwork is now ${next.toLowerCase()}.`);
    } catch (error) {
      Alert.alert('Update failed', errorMessage(error, 'Unable to update artwork.'));
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(art: Artwork) {
    Alert.alert(
      'Delete artwork?',
      `Delete "${art.title}" permanently? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await send(
                  `/api/artworks/${encodeURIComponent(art.id)}`,
                  'DELETE',
                  undefined,
                  'Unable to delete artwork.',
                );
                setArtworks((current) => current.filter((item) => item.id !== art.id));
                setNotice('Your artwork was deleted.');
              } catch (error) {
                Alert.alert('Delete failed', errorMessage(error, 'Unable to delete artwork.'));
              }
            })();
          },
        },
      ],
    );
  }

  async function sendMessage() {
    if (!messageRecipient.trim() || !messageSubject.trim() || !messageBody.trim()) {
      Alert.alert('Message', 'Enter the recipient account ID, subject, and message.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const payload = await send(
        '/api/workspace/messages',
        'POST',
        {
          recipientId: messageRecipient.trim(),
          subject: messageSubject.trim(),
          body: messageBody.trim(),
        },
        'Unable to send the message.',
      );

      if (payload.item) {
        const item = payload.item;
        setMessages((current) => [item, ...current]);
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
      await send(
        `/api/workspace/messages/${encodeURIComponent(message.id)}/read`,
        'PATCH',
        undefined,
        'Unable to mark message as read.',
      );
      setMessages((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
    } catch (error) {
      Alert.alert('Messages', errorMessage(error, 'Unable to update the message.'));
    }
  }

  async function changeTheme(next: Theme) {
    setTheme(next);
    setNotice('');

    try {
      await AsyncStorage.setItem(THEME_KEY, next);

      await send(
        '/api/dashboard/preferences',
        'PUT',
        { key: 'artist-theme', value: next },
        'Unable to sync your theme preference.',
      );

      setNotice('Theme preference saved.');
    } catch (error) {
      setNotice(`Theme saved on this device. Server sync: ${errorMessage(error, 'unavailable')}`);
    }
  }
  function createBackup() {
    const backup = {
      format: 'ARTIST_WRLD_ARTIST_BACKUP_V1',
      version: 1,
      createdAt: new Date().toISOString(),
      scope: 'Current artist account only',
      profile: { email: profileEmail, bio: profileBio, location: profileLocation },
      artworks: artworks.map((art) => ({ ...art })),
      orders: orders.map((order) => ({ ...order })),
      settings: { theme },
    };

    const json = JSON.stringify(backup, null, 2);
    setBackupText(json);
    void persistBackups(
      [
        { id: String(Date.now()), createdAt: backup.createdAt, artworkCount: artworks.length, json },
        ...savedBackups,
      ].slice(0, 10),
    );
    setNotice('Backup prepared. Copy the JSON below and keep it somewhere safe.');
  }

  function restoreBackup() {
    try {
      const parsed = JSON.parse(backupText);

      const valid =
        parsed?.version === 1 &&
        Array.isArray(parsed?.artworks) &&
        (parsed?.format === undefined || parsed.format === 'ARTIST_WRLD_ARTIST_BACKUP_V1');

      if (!valid) throw new Error('Invalid backup format');

      const restored = parsed.artworks.filter((art: unknown) => {
        if (!art || typeof art !== 'object' || Array.isArray(art)) return false;
        const item = art as Partial<Artwork>;
        return (
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.category === 'string' &&
          typeof item.price === 'string' &&
          typeof item.description === 'string' &&
          (item.status === 'Draft' || item.status === 'Published')
        );
      }) as Artwork[];

      if (restored.length !== parsed.artworks.length) {
        throw new Error('Backup contains invalid artwork records');
      }

      setArtworks((current) => {
        const merged = new Map(current.map((art) => [art.id, art]));
        restored.forEach((art) => {
          if (!merged.has(art.id)) merged.set(art.id, art);
        });
        return Array.from(merged.values());
      });

      const profile = parsed.profile;
      if (profile && typeof profile === 'object') {
        if (!profileEmail.trim() && typeof profile.email === 'string') setProfileEmail(profile.email);
        if (!profileBio.trim() && typeof profile.bio === 'string') setProfileBio(profile.bio);
        if (!profileLocation.trim() && typeof profile.location === 'string') {
          setProfileLocation(profile.location);
        }
      }

      setNotice('Restore complete. Existing artwork, profile values and orders were preserved.');
    } catch {
      Alert.alert(
        'Restore failed',
        'The backup is invalid, corrupted, or contains unsupported data. Nothing was restored.',
      );
    }
  }

  /* ---------- section renderers ---------- */

  function renderArtwork() {
    return (
      <>
        <Heading
          title="My Artwork"
          subtitle="Select an artwork to update its details."
          colors={colors}
        />

        {artworks.length ? artworks.map((art) => {
          const editing = editingId === art.id && draft;

          return (
            <View
              key={art.id}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              {editing && draft ? (
                <>
                  {draft.image ? (
                    <Image source={{ uri: draft.image }} style={styles.artImage} resizeMode="cover" />
                  ) : null}
                  <ActionButton
                    title={draft.image ? 'Change artwork image' : 'Choose artwork image'}
                    icon="image-outline"
                    onPress={() => void chooseDraftImage()}
                    colors={colors}
                    variant="outline"
                  />
                  <Field
                    label="Artwork title"
                    value={draft.title}
                    onChangeText={(title) => setDraft({ ...draft, title })}
                    colors={colors}
                  />
                  <Field
                    label="Category"
                    value={draft.category}
                    onChangeText={(category) => setDraft({ ...draft, category })}
                    colors={colors}
                  />
                  <Field
                    label={'Price (GH\u20B5)'}
                    value={draft.price}
                    onChangeText={(price) => setDraft({ ...draft, price })}
                    keyboardType="decimal-pad"
                    colors={colors}
                  />
                  <Field
                    label="Description"
                    value={draft.description}
                    onChangeText={(description) => setDraft({ ...draft, description })}
                    multiline
                    colors={colors}
                  />
                  <ActionButton
                    title={busy ? 'Saving...' : 'Save changes'}
                    icon="checkmark-circle-outline"
                    onPress={() => void saveEdit()}
                    disabled={busy}
                    colors={colors}
                  />
                  <ActionButton
                    title="Cancel"
                    icon="close-outline"
                    onPress={() => {
                      setEditingId(null);
                      setDraft(null);
                    }}
                    colors={colors}
                    variant="outline"
                  />
                </>
              ) : (
                <>
                  {art.image ? (
                    <Image source={{ uri: art.image }} style={styles.artImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.artPlaceholder, { backgroundColor: colors.soft }]}>
                      <Ionicons name="image-outline" size={38} color={colors.accent} />
                      <Text style={[styles.muted, { color: colors.muted }]}>No image yet</Text>
                    </View>
                  )}

                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.text }]}>{art.title}</Text>
                      <Text style={[styles.muted, { color: colors.muted }]}>{art.category}</Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: colors.soft }]}>
                      <Text style={[styles.statusText, { color: colors.accent }]}>
                        {art.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.price, { color: colors.accent }]}>{money(art.price)}</Text>
                  {!!art.description && (
                    <Text style={[styles.bodyText, { color: colors.muted }]}>{art.description}</Text>
                  )}

                  <View style={styles.row}>
                    <ActionButton
                      title="Edit"
                      icon="create-outline"
                      onPress={() => {
                        setEditingId(art.id);
                        setDraft({ ...art });
                      }}
                      colors={colors}
                      variant="outline"
                      flex
                    />
                    <ActionButton
                      title={art.status === 'Published' ? 'Unpublish' : 'Publish'}
                      icon={art.status === 'Published' ? 'eye-off-outline' : 'cloud-upload-outline'}
                      onPress={() => void togglePublish(art)}
                      disabled={busy}
                      colors={colors}
                      flex
                    />
                  </View>
                  <ActionButton
                    title="Delete artwork"
                    icon="trash-outline"
                    onPress={() => confirmDelete(art)}
                    colors={colors}
                    variant="danger"
                  />
                </>
              )}
            </View>
          );
        }) : (
          <EmptyState
            icon="images-outline"
            title="No artwork yet"
            detail="Artwork saved to your artist account will appear here."
            action="Add Artwork"
            onAction={() => setSection('add')}
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderAdd() {
    return (
      <>
        <Heading
          title="Add Artwork"
          subtitle="Create a new listing. New listings start as drafts."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Field
            label="Artwork title *"
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="e.g. Quiet Horizons"
            colors={colors}
          />
          <Field
            label="Category *"
            value={newCategory}
            onChangeText={setNewCategory}
            placeholder="e.g. Painting, Photography"
            colors={colors}
          />
          <Field
            label={'Price (GH\u20B5) *'}
            value={newPrice}
            onChangeText={setNewPrice}
            placeholder="0.00"
            keyboardType="decimal-pad"
            colors={colors}
          />
          <Field
            label="Description"
            value={newDescription}
            onChangeText={setNewDescription}
            placeholder="Describe the artwork."
            multiline
            colors={colors}
          />

          {newImage ? (
            <Image source={{ uri: newImage }} style={styles.artImage} resizeMode="cover" />
          ) : null}
          <ActionButton
            title={newImage ? 'Change Artwork Image' : 'Choose Artwork Image'}
            icon="image-outline"
            onPress={() => void chooseNewImage()}
            colors={colors}
            variant="outline"
          />
          <ActionButton
            title={busy ? 'Creating...' : 'Save as Draft'}
            icon="save-outline"
            onPress={() => void createArtwork()}
            disabled={busy}
            colors={colors}
          />
        </View>
      </>
    );
  }

  function renderOrders() {
    return (
      <>
        <Heading
          title="Sales & Orders"
          subtitle="Orders associated with your artist account."
          colors={colors}
        />

        {orders.length ? orders.map((order) => (
          <View
            key={order.id}
            style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Order #{order.id.slice(-8)}
              </Text>
              <View style={[styles.statusPill, { backgroundColor: colors.soft }]}>
                <Text style={[styles.statusText, { color: colors.accent }]}>
                  {(order.status || 'PENDING').replace(/_/g, ' ').toUpperCase()}
                </Text>
              </View>
            </View>
            {!!order.artworkTitle && (
              <Text style={[styles.bodyText, { color: colors.text }]}>{order.artworkTitle}</Text>
            )}
            <Text style={[styles.price, { color: colors.accent }]}>{money(orderTotal(order))}</Text>
            <Text style={[styles.muted, { color: colors.muted }]}>
              Placed {dateLabel(order.createdAt)}
            </Text>
          </View>
        )) : (
          <EmptyState
            icon="receipt-outline"
            title="No orders yet"
            detail="Orders for your artwork will appear here when buyers place them."
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderEarnings() {
    const total = orders.reduce((sum, order) => sum + orderTotal(order), 0);

    return (
      <>
        <Heading
          title="Earnings"
          subtitle="Order values are not the same as confirmed payments or payouts."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Total order value</Text>
          <Text style={[styles.bigNumber, { color: colors.text }]}>{money(total)}</Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            Calculated from the order totals returned by your account. This is not a verified payout balance.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Order history</Text>
          {orders.length ? orders.map((order) => (
            <View
              key={order.id}
              style={[styles.listRow, { borderBottomColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.bodyText, { color: colors.text }]}>
                  Order #{order.id.slice(-8)}
                </Text>
                <Text style={[styles.muted, { color: colors.muted }]}>
                  {(order.status ?? 'Status unavailable').replace(/_/g, ' ')}
                </Text>
              </View>
              <Text style={[styles.price, { color: colors.accent, marginTop: 0 }]}>
                {money(orderTotal(order))}
              </Text>
            </View>
          )) : (
            <Text style={[styles.muted, { color: colors.muted }]}>
              No order history is available yet.
            </Text>
          )}
        </View>
      </>
    );
  }

  function renderMessages() {
    return (
      <>
        <Heading
          title="Messages"
          subtitle="Contact buyers and review your conversations."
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
                {incoming ? 'Received' : 'Sent'}{' \u00B7 '}{dateLabel(message.createdAt)}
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

  function renderProfile() {
    return (
      <>
        <Heading
          title="My Profile"
          subtitle="Manage the details buyers see about you."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.profileHeader}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatar} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, styles.center, { backgroundColor: colors.soft }]}>
                <Ionicons name="person-outline" size={35} color={colors.accent} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {profileName.trim() || user?.fullName || 'Artist'}
              </Text>
              <Text style={[styles.muted, { color: colors.muted }]}>Artist account</Text>
            </View>
          </View>

          <ActionButton
            title={profileImage ? 'Change Profile Image' : 'Choose Profile Image'}
            icon="image-outline"
            onPress={() => void chooseProfileImage()}
            colors={colors}
            variant="outline"
          />
          <Field
            label="Full name"
            value={profileName}
            onChangeText={setProfileName}
            placeholder="Your full name"
            colors={colors}
          />
          <Field
            label="Email"
            value={profileEmail}
            onChangeText={setProfileEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            colors={colors}
          />
          <Field
            label="Studio location"
            value={profileLocation}
            onChangeText={setProfileLocation}
            placeholder="City or region"
            colors={colors}
          />
          <Field
            label="Artist biography"
            value={profileBio}
            onChangeText={setProfileBio}
            placeholder="Tell buyers about your art and creative practice."
            multiline
            colors={colors}
          />
          <ActionButton
            title={busy ? 'Saving...' : 'Save Profile'}
            icon="checkmark-circle-outline"
            onPress={() => void saveProfile()}
            disabled={busy}
            colors={colors}
          />
          <Text style={[styles.notice, { color: colors.muted }]}>
            Publishing requires artist approval. You can save drafts while you prepare your artwork.
          </Text>
        </View>
      </>
    );
  }

  function renderSettings() {
    return (
      <>
        <Heading
          title="Studio Settings"
          subtitle="Personalise your studio and keep a copy of your data."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.settingHeading}>
            <Ionicons name="contrast-outline" size={24} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Appearance</Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                Choose how Artist-Wrld looks. Saved on this device and synced to your account.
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
            onPress={() => setBackupExpanded((value) => !value)}
            style={styles.settingHeading}
            accessibilityRole="button"
            accessibilityState={{ expanded: backupExpanded }}
          >
            <Ionicons name="cloud-download-outline" size={25} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Backup & Restore</Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                Back up your artwork or restore missing items.
              </Text>
            </View>
            <Ionicons
              name={backupExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.muted}
            />
          </Pressable>

          {backupExpanded && (
            <View style={{ marginTop: 8 }}>
              <ActionButton
                title="Create Backup"
                icon="cloud-upload-outline"
                onPress={createBackup}
                colors={colors}
              />

              <Text style={[styles.sectionHeading, { color: colors.text }]}>Saved backups</Text>
              {savedBackups.length ? savedBackups.map((entry) => (
                <View key={entry.id} style={[styles.listRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bodyText, { color: colors.text }]}>
                      {dateLabel(entry.createdAt)}
                    </Text>
                    <Text style={[styles.muted, { color: colors.muted }]}>
                      {entry.artworkCount} artwork(s)
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setBackupText(entry.json);
                      setNotice('Backup loaded. Tap Restore Backup to use it.');
                    }}
                    style={[styles.smallButton, { backgroundColor: colors.accent }]}
                  >
                    <Text style={styles.smallButtonText}>Load</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeleteSavedBackup(entry)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete backup"
                    style={{
                      width: 39,
                      height: 37,
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: colors.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="trash-outline" size={19} color={colors.danger} />
                  </Pressable>
                </View>
              )) : (
                <Text style={[styles.muted, { color: colors.muted, marginVertical: 8 }]}>
                  No saved backups yet. Tap Create Backup to save one.
                </Text>
              )}
              <Field
                label="Backup JSON"
                value={backupText}
                onChangeText={setBackupText}
                placeholder="Your backup appears here. Paste a saved backup here to restore."
                multiline
                autoCapitalize="none"
                colors={colors}
              />
              <ActionButton
                title="Restore Backup"
                icon="refresh-outline"
                onPress={() =>
                  Alert.alert(
                    'Restore artwork?',
                    'Restored items will be added without replacing existing artwork.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Restore', onPress: restoreBackup },
                    ],
                  )
                }
                colors={colors}
                variant="outline"
              />
              <Text style={[styles.notice, { color: colors.muted }]}>
                Restoring only adds missing artwork and fills empty profile fields. Existing records and orders are never changed.
              </Text>
            </View>
          )}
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

  if (user.role !== 'ARTIST' && user.role !== 'ADMIN') {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.loadingScreen}>
          <Ionicons name="lock-closed-outline" size={35} color={colors.accent} />
          <Text style={[styles.cardTitle, { color: colors.text, marginTop: 12 }]}>
            Artist access only
          </Text>
          <ActionButton
            title="Back to Profile"
            icon="arrow-back-outline"
            onPress={() => router.replace('/profile')}
            colors={colors}
          />
        </View>
      </SafeAreaView>
    );
  }

  const unread = messages.filter(
    (message) => message.recipientId === user.id && !message.readAt,
  ).length;
  const displayName = (profileName.trim() || user.fullName || '').trim();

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
          onPress={() => setSection('profile')}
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
          <Text style={[styles.eyebrow, { color: colors.accent }]}>ARTIST-WRLD STUDIO</Text>
          <Text style={[styles.welcomeTitle, { color: colors.text }]}>
            Welcome back{displayName ? `, ${user.fullName.trim().split(/\s+/)[0]}` : ''}.
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            Manage your artwork, orders, earnings and studio settings.
          </Text>
        </View>

        <View style={styles.statGrid}>
          <StatCard
            label="My artworks"
            value={String(artworks.length)}
            icon="images-outline"
            colors={colors}
            onPress={() => setSection('artwork')}
          />
          <StatCard
            label="Orders"
            value={String(orders.length)}
            icon="receipt-outline"
            colors={colors}
            onPress={() => setSection('orders')}
          />
          <StatCard
            label="Unread"
            value={String(unread)}
            icon="chatbubble-outline"
            colors={colors}
            onPress={() => setSection('messages')}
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
                onPress={() => setSection(item.key)}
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
                  {item.label}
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
          <View style={[styles.errorBox, { borderColor: colors.border }]}>
            <Ionicons name="alert-circle-outline" size={21} color={colors.accent} />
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
            <Text style={[styles.muted, { color: colors.muted }]}>Loading your studio...</Text>
          </View>
        ) : (
          <>
            {section === 'artwork' && renderArtwork()}
            {section === 'add' && renderAdd()}
            {section === 'orders' && renderOrders()}
            {section === 'earnings' && renderEarnings()}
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

function Heading({
  title,
  subtitle,
  colors,
}: {
  title: string;
  subtitle: string;
  colors: Colors;
}) {
  return (
    <View style={styles.headingBlock}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.muted, { color: colors.muted }]}>{subtitle}</Text>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  editable = true,
  keyboardType = 'default',
  autoCapitalize,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  editable?: boolean;
  keyboardType?: 'default' | 'email-address' | 'decimal-pad';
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
        multiline={multiline}
        editable={editable}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize ?? (keyboardType === 'email-address' ? 'none' : 'sentences')}
        style={[
          styles.input,
          {
            backgroundColor: colors.input,
            color: colors.text,
            borderColor: colors.border,
            opacity: editable ? 1 : 0.65,
          },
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
  flex = false,
  colors,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'solid' | 'outline' | 'danger';
  flex?: boolean;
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
          borderWidth: 1,
          opacity: disabled ? 0.65 : 1,
        },
        flex && { flex: 1 },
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
  action,
  onAction,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  action?: string;
  onAction?: () => void;
  colors: Colors;
}) {
  return (
    <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons name={icon} size={38} color={colors.accent} />
      <Text style={[styles.cardTitle, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.muted, { color: colors.muted, textAlign: 'center' }]}>{detail}</Text>
      {!!action && !!onAction && (
        <Pressable
          onPress={onAction}
          style={[styles.smallButton, { backgroundColor: colors.accent, marginTop: 6 }]}
        >
          <Text style={styles.smallButtonText}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 100, gap: 17 },
  center: { alignItems: 'center', justifyContent: 'center' },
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

  welcomeCard: { borderRadius: 20, padding: 20, gap: 8 },
  eyebrow: { fontSize: 10, letterSpacing: 2, fontWeight: '900' },
  welcomeTitle: { fontSize: 25, lineHeight: 31, fontWeight: '800' },
  muted: { fontSize: 13, lineHeight: 20 },
  bodyText: { fontSize: 14, lineHeight: 21 },
  sectionTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  headingBlock: { gap: 5 },
  sectionHeading: { fontSize: 17, fontWeight: '800', marginTop: 8, marginBottom: 4 },

  statGrid: { flexDirection: 'row', gap: 9 },
  statCard: { flex: 1, minWidth: 0, paddingVertical: 15, paddingHorizontal: 10, borderRadius: 15, borderWidth: 1, gap: 5 },
  statValue: { fontSize: 23, fontWeight: '800' },
  statLabel: { fontSize: 11, lineHeight: 15 },
  bigNumber: { fontSize: 30, fontWeight: '800' },

  sectionNav: { gap: 8, paddingRight: 6 },
  sectionTab: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 30, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 11 },

  noticeBox: { borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorBox: { borderWidth: 1, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { fontSize: 11, lineHeight: 17, marginTop: 8 },

  artImage: { width: '100%', height: 200, borderRadius: 12 },
  artPlaceholder: { height: 150, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  price: { fontSize: 17, fontWeight: '800', marginTop: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1 },

  smallButton: { minHeight: 37, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  smallButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  card: { borderWidth: 1, borderRadius: 17, padding: 15, gap: 10 },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  emptyState: { alignItems: 'center', padding: 24, borderRadius: 17, borderWidth: 1, gap: 11 },

  fieldBlock: { gap: 7, marginTop: 7 },
  fieldLabel: { fontSize: 12, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, minHeight: 45 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  actionButton: { minHeight: 46, borderRadius: 30, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 4 },
  actionButtonText: { fontSize: 13, fontWeight: '800' },

  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 4 },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  settingHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  themeRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  themeOption: { flex: 1, alignItems: 'center', borderRadius: 25, borderWidth: 1, paddingVertical: 11 },
});