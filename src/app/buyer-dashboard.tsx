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

type Section =
  | 'explore'
  | 'wishlist'
  | 'orders'
  | 'messages'
  | 'profile'
  | 'settings';

type Theme = 'light' | 'dark' | 'system';

type Artwork = {
  id: string;
  title: string;
  category: string;
  description?: string | null;
  price: number | string;
  image?: string | null;
  artist?: string | null;
  status?: string;
};

type WishlistItem = {
  id?: string;
  artworkId?: string;
  artwork?: Artwork;
  createdAt?: string;
};

type Order = {
  id: string;
  status?: string;
  total?: number | string;
  totalAmount?: number | string;
  amount?: number | string;
  quantity?: number;
  createdAt?: string;
  artworkTitle?: string;
  artworkId?: string;
  shippingAddress?: string;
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

type Snapshot = {
  id: string;
  format?: string;
  createdAt?: string;
};

type ProfilePayload = {
  user?: {
    id?: string;
    fullName?: string;
    username?: string;
    email?: string;
    role?: string;
  };
  profile?: {
    location?: string | null;
    profileImage?: string | null;
    bio?: string | null;
  };
  message?: string;
};

const THEME_KEY = 'artist-wrld-buyer-theme';

const SECTIONS: {
  key: Section;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'explore', label: 'Explore Art', icon: 'color-palette-outline' },
  { key: 'wishlist', label: 'My Wishlist', icon: 'heart-outline' },
  { key: 'orders', label: 'My Orders', icon: 'receipt-outline' },
  { key: 'messages', label: 'Messages', icon: 'chatbubble-ellipses-outline' },
  { key: 'profile', label: 'My Profile', icon: 'person-outline' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline' },
];

const LIGHT = {
  background: '#FAF9F6',
  card: '#FFFFFF',
  text: '#292821',
  muted: '#716E65',
  border: '#E9E3DA',
  accent: '#BD6D4E',
  accentText: '#FFFFFF',
  input: '#FFFFFF',
  soft: '#F4EEE7',
};

const DARK = {
  background: '#201F1B',
  card: '#2C2A25',
  text: '#F6F1E9',
  muted: '#C0B8AB',
  border: '#48443B',
  accent: '#BD6D4E',
  accentText: '#FFFFFF',
  input: '#343129',
  soft: '#39342D',
};

function money(value: unknown): string {
  const amount = Number(value ?? 0);
  return `GH\u20B5 ${Number.isFinite(amount)
    ? amount.toLocaleString('en-GH', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })
    : '0'}`;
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

export default function BuyerDashboard() {
  const router = useRouter();
  const { user, isCheckingSession } = useAuth();
  const systemDark = useColorScheme() === 'dark';

  const [section, setSection] = useState<Section>('explore');
  const [theme, setTheme] = useState<Theme>('system');

  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileLocation, setProfileLocation] = useState('');
  const [profileImage, setProfileImage] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [messageRecipient, setMessageRecipient] = useState('');
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);

  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [settingsExpanded, setSettingsExpanded] = useState(false);

  const colors = theme === 'dark' || (theme === 'system' && systemDark)
    ? DARK
    : LIGHT;

  const loadJson = useCallback(async <T,>(
    path: string,
    fallback: string,
  ): Promise<T> => {
    const response = await authenticatedFetch(path);
    const payload = await response.json() as T & { message?: string };

    if (!response.ok) {
      throw new Error(payload.message || fallback);
    }

    return payload;
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!user || user.role !== 'BUYER') return;

    const results = await Promise.allSettled([
      loadJson<{ artworks?: Artwork[] }>(
        '/api/artworks/public',
        'Unable to load the art gallery.',
      ),
      loadJson<{ items?: WishlistItem[] }>(
        '/api/wishlist',
        'Unable to load your wishlist.',
      ),
      loadJson<{ orders?: Order[] }>(
        '/api/workspace/orders',
        'Unable to load your orders.',
      ),
      loadJson<{ messages?: Message[] }>(
        '/api/workspace/messages',
        'Unable to load your messages.',
      ),
      loadJson<ProfilePayload>(
        '/api/dashboard/profile',
        'Unable to load your profile.',
      ),
    ]);

    setLoadError('');
    const failures: string[] = [];

    if (results[0].status === 'fulfilled') {
      setArtworks(results[0].value.artworks ?? []);
    } else {
      failures.push(errorMessage(results[0].reason, 'Gallery unavailable'));
    }

    if (results[1].status === 'fulfilled') {
      setWishlist(results[1].value.items ?? []);
    } else {
      failures.push(errorMessage(results[1].reason, 'Wishlist unavailable'));
    }

    if (results[2].status === 'fulfilled') {
      setOrders(results[2].value.orders ?? []);
    } else {
      failures.push(errorMessage(results[2].reason, 'Orders unavailable'));
    }

    if (results[3].status === 'fulfilled') {
      setMessages(results[3].value.messages ?? []);
    } else {
      failures.push(errorMessage(results[3].reason, 'Messages unavailable'));
    }

    if (results[4].status === 'fulfilled') {
      const profile = results[4].value;
      setProfileName(profile.user?.fullName ?? user.fullName ?? '');
      setProfileEmail(profile.user?.email ?? user.email ?? '');
      setProfileLocation(profile.profile?.location ?? '');
      setProfileImage(profile.profile?.profileImage ?? '');
    } else {
      failures.push(errorMessage(results[4].reason, 'Profile unavailable'));
    }

    if (failures.length) {
      setLoadError(failures.join('\n'));
    }
  }, [loadJson, user]);

  const loadSnapshots = useCallback(async () => {
    try {
      const payload = await loadJson<{ snapshots?: Snapshot[] }>(
        '/api/workspace/backups',
        'Unable to load your backups.',
      );
      setSnapshots(payload.snapshots ?? []);
    } catch (error) {
      setNotice(errorMessage(error, 'Unable to load your backups.'));
    }
  }, [loadJson]);

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(THEME_KEY)
      .then((saved) => {
        if (
          active &&
          (saved === 'light' || saved === 'dark' || saved === 'system')
        ) {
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

    if (user.role !== 'BUYER') {
      router.replace('/profile');
      return;
    }

    let active = true;

    async function load() {
      try {
        await loadDashboard();
      } catch (error) {
        if (active) {
          setLoadError(errorMessage(error, 'Unable to load your dashboard.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [isCheckingSession, user, router, loadDashboard]);

  const filteredArtworks = useMemo(() => {
    const query = search.trim().toLowerCase();

    return artworks.filter((art) => {
      const matchesCategory =
        category === 'All' ||
        String(art.category ?? '').toLowerCase() === category.toLowerCase();

      const matchesSearch =
        !query ||
        [art.title, art.artist, art.category, art.description]
          .some((value) => String(value ?? '').toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    });
  }, [artworks, category, search]);

  const wishlistedIds = useMemo(
    () => new Set(wishlist.map((item) => item.artwork?.id ?? item.artworkId)),
    [wishlist],
  );

  const visibleWishlist = wishlist.filter((item) => item.artwork);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await loadDashboard();
      if (section === 'settings') await loadSnapshots();
    } catch (error) {
      setLoadError(errorMessage(error, 'Refresh failed.'));
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleWishlist(art: Artwork) {
    setBusy(true);
    setNotice('');

    try {
      const saved = wishlistedIds.has(art.id);
      const response = await authenticatedFetch(
        saved
          ? `/api/wishlist/${encodeURIComponent(art.id)}`
          : '/api/wishlist',
        saved
          ? { method: 'DELETE' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ artworkId: art.id }),
            },
      );

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to update your wishlist.');
      }

      setWishlist((current) =>
        saved
          ? current.filter(
              (item) => (item.artwork?.id ?? item.artworkId) !== art.id,
            )
          : [
              {
                artwork: art,
                artworkId: art.id,
                id: `${art.id}-${Date.now()}`,
              },
              ...current,
            ],
      );

      setNotice(saved ? 'Artwork removed from your wishlist.' : 'Artwork saved to your wishlist.');
    } catch (error) {
      Alert.alert('Wishlist', errorMessage(error, 'Unable to update your wishlist.'));
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder() {
    if (!selectedArtwork) return;

    if (shippingAddress.trim().length < 5) {
      Alert.alert('Shipping address', 'Enter a complete shipping address before placing your order.');
      return;
    }

    Alert.alert(
      'Confirm order',
      `Request an order for "${selectedArtwork.title}" at ${money(selectedArtwork.price)}?\n\nCreating an order does not confirm payment.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Place order',
          onPress: () => {
            void submitOrder(selectedArtwork);
          },
        },
      ],
    );
  }

  async function submitOrder(art: Artwork) {
    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch('/api/workspace/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artworkId: art.id,
          quantity: 1,
          shippingAddress: shippingAddress.trim(),
        }),
      });

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to place your order.');
      }

      setSelectedArtwork(null);
      setShippingAddress('');
      setNotice('Your order was created. Payment is not confirmed by order creation.');
      setSection('orders');
      await loadDashboard();
    } catch (error) {
      Alert.alert('Order failed', errorMessage(error, 'Unable to place your order.'));
    } finally {
      setBusy(false);
    }
  }

  async function chooseProfilePhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
        base64: true,
      });

      if (result.canceled) return;

      const asset = result.assets[0];

      if (!asset || !asset.base64) {
        Alert.alert(
          'Profile photo',
          'The selected photo could not be read. Please choose another photo.',
        );
        return;
      }

      const mimeType = asset.mimeType?.toLowerCase() || 'image/jpeg';

      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        Alert.alert(
          'Unsupported photo',
          'Please select a JPEG, PNG, or WebP image.',
        );
        return;
      }

      // Keep the encoded image within the backend profile field limit.
      if (asset.base64.length > 7_000_000) {
        Alert.alert(
          'Photo too large',
          'Please select a smaller photo and try again.',
        );
        return;
      }

      setProfileImage(`data:${mimeType};base64,${asset.base64}`);
      setNotice('Photo selected. Tap Save Profile to save it.');
    } catch (error) {
      Alert.alert(
        'Photo selection failed',
        errorMessage(error, 'Unable to open your photo library.'),
      );
    }
  }
  async function saveProfile() {
    if (profileName.trim().length < 2) {
      Alert.alert('Profile', 'Your full name must contain at least two characters.');
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const response = await authenticatedFetch('/api/dashboard/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: profileName.trim(),
          email: profileEmail.trim(),
          location: profileLocation.trim() || null,
          profileImage: profileImage.trim() || null,
        }),
      });

      const payload = await response.json() as ProfilePayload;

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to save your profile.');
      }

      if (payload.user) {
        setProfileName(payload.user.fullName ?? profileName);
        setProfileEmail(payload.user.email ?? profileEmail);
      }

      if (payload.profile) {
        setProfileLocation(payload.profile.location ?? '');
        setProfileImage(payload.profile.profileImage ?? '');
      }

      setNotice('Your profile was saved.');
    } catch (error) {
      Alert.alert('Profile', errorMessage(error, 'Unable to save your profile.'));
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage() {
    if (
      !messageRecipient.trim() ||
      !messageSubject.trim() ||
      !messageBody.trim()
    ) {
      Alert.alert('Message', 'Enter the artist account ID, subject, and message.');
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

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to send your message.');
      }

      setMessageSubject('');
      setMessageBody('');
      setNotice('Message sent successfully.');
      const refreshed = await loadJson<{ messages?: Message[] }>(
        '/api/workspace/messages',
        'Message sent, but the inbox could not be refreshed.',
      );
      setMessages(refreshed.messages ?? []);
    } catch (error) {
      Alert.alert('Messages', errorMessage(error, 'Unable to send your message.'));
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

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to mark message as read.');
      }

      setMessages((current) =>
        current.map((item) =>
          item.id === message.id
            ? { ...item, readAt: new Date().toISOString() }
            : item,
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

      const response = await authenticatedFetch('/api/dashboard/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'theme', value: next }),
      });

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Theme saved locally, but server sync failed.');
      }

      setNotice('Theme preference saved.');
    } catch (error) {
      setNotice(
        `Theme saved on this device. Server sync: ${errorMessage(error, 'unavailable')}`,
      );
    }
  }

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
        backup?: unknown;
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

      setNotice(
        'Server backup created. Your buyer data is stored in a snapshot associated with your account.',
      );

      Alert.alert('Backup created', 'Your account backup was saved on the server.');
    } catch (error) {
      Alert.alert('Backup failed', errorMessage(error, 'Unable to create your backup.'));
    } finally {
      setBusy(false);
    }
  }

  async function restoreBackup(snapshot: Snapshot) {
    Alert.alert(
      'Restore backup?',
      'Restoration is limited to your own buyer-account snapshot. Existing records are not overwritten.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: () => {
            void submitRestore(snapshot);
          },
        },
      ],
    );
  }

  async function submitRestore(snapshot: Snapshot) {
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
    } catch (error) {
      Alert.alert('Restore failed', errorMessage(error, 'Unable to restore your backup.'));
    } finally {
      setBusy(false);
    }
  }



  function confirmDeleteBackup(snapshot: Snapshot) {
    Alert.alert(
      'Delete backup?',
      'This permanently deletes this backup snapshot. Your live account data is not affected.',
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
        const payload = await response.json().catch(() => ({})) as { message?: string };
        throw new Error(payload.message || 'Unable to delete this backup.');
      }

      setSnapshots((current) => current.filter((item) => item.id !== snapshot.id));
      setNotice('Backup deleted.');
    } catch (error) {
      Alert.alert('Delete failed', errorMessage(error, 'Unable to delete this backup.'));
    } finally {
      setBusy(false);
    }
  }

  function openArtwork(art: Artwork) {
    router.navigate(`/artworks/${encodeURIComponent(art.id)}` as never);
  }

  function renderArtworkCard(art: Artwork, saved = false) {
    const isSaved = wishlistedIds.has(art.id);

    return (
      <View key={art.id} style={[styles.artCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Pressable
          onPress={() => openArtwork(art)}
          accessibilityRole="button"
          accessibilityLabel={`View ${art.title}`}
        >
          {art.image ? (
            <Image source={{ uri: art.image }} style={styles.artImage} resizeMode="cover" />
          ) : (
            <View style={[styles.artPlaceholder, { backgroundColor: colors.soft }]}>
              <Ionicons name="image-outline" size={38} color={colors.accent} />
              <Text style={[styles.placeholderText, { color: colors.muted }]}>Artwork preview</Text>
            </View>
          )}
        </Pressable>

        <View style={styles.artDetails}>
          <Text style={[styles.artTitle, { color: colors.text }]} numberOfLines={2}>
            {art.title}
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]} numberOfLines={1}>
            {art.artist || art.category || 'Independent artist'}
          </Text>
          <Text style={[styles.price, { color: colors.accent }]}>{money(art.price)}</Text>

          <View style={styles.row}>
            <Pressable
              style={[styles.smallButton, { backgroundColor: colors.accent }]}
              onPress={() => setSelectedArtwork(art)}
            >
              <Text style={styles.smallButtonText}>Order</Text>
            </Pressable>

            <Pressable
              style={[styles.iconButton, { borderColor: colors.border }]}
              onPress={() => void toggleWishlist(art)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Ionicons
                name={isSaved ? 'heart' : 'heart-outline'}
                size={21}
                color={colors.accent}
              />
            </Pressable>

            {saved && (
              <Pressable
                style={[styles.iconButton, { borderColor: colors.border }]}
                onPress={() => openArtwork(art)}
                accessibilityRole="button"
                accessibilityLabel="View artwork details"
              >
                <Ionicons name="arrow-forward" size={19} color={colors.text} />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  }

  function renderExplore() {
    const categories = [
      'All',
      ...Array.from(new Set(artworks.map((art) => art.category).filter(Boolean))),
    ];

    return (
      <>
        <Heading
          title="Explore Art"
          subtitle="Discover original work from independent artists."
          colors={colors}
        />

        <View style={[styles.searchBox, { backgroundColor: colors.input, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search art, artists or categories"
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
            accessibilityLabel="Search artwork"
          />
          {!!search && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={19} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
        >
          {categories.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCategory(item)}
              style={[
                styles.categoryPill,
                {
                  backgroundColor: category === item ? colors.accent : colors.card,
                  borderColor: category === item ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={{ color: category === item ? '#FFFFFF' : colors.text, fontWeight: '600' }}>
                {item}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={[styles.resultCount, { color: colors.muted }]}>
          {filteredArtworks.length} artwork{filteredArtworks.length === 1 ? '' : 's'} found
        </Text>

        {filteredArtworks.length ? (
          <View style={styles.artGrid}>
            {filteredArtworks.map((art) => renderArtworkCard(art))}
          </View>
        ) : (
          <EmptyState
            icon="color-palette-outline"
            title="No artwork found"
            detail={artworks.length ? 'Try a different search or category.' : 'Published artwork will appear here.'}
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderWishlist() {
    return (
      <>
        <Heading
          title="My Wishlist"
          subtitle="Keep the artwork you love close at hand."
          colors={colors}
        />
        {visibleWishlist.length ? (
          <View style={styles.artGrid}>
            {visibleWishlist.map((item) =>
              renderArtworkCard(item.artwork!, true),
            )}
          </View>
        ) : (
          <EmptyState
            icon="heart-outline"
            title="Your wishlist is empty"
            detail="Save artwork from Explore Art and it will appear here."
            action="Explore Art"
            onAction={() => setSection('explore')}
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderOrders() {
    return (
      <>
        <Heading
          title="My Orders"
          subtitle="Track your purchases and order status."
          colors={colors}
        />

        <View style={styles.statGrid}>
          <StatCard
            label="Total orders"
            value={String(orders.length)}
            icon="receipt-outline"
            colors={colors}
          />
          <StatCard
            label="In progress"
            value={String(orders.filter((order) =>
              ['PENDING', 'PROCESSING', 'PAID', 'SHIPPED'].includes(
                String(order.status ?? '').toUpperCase(),
              ),
            ).length)}
            icon="time-outline"
            colors={colors}
          />
        </View>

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
                  {(order.status || 'PENDING').replace(/_/g, ' ')}
                </Text>
              </View>
            </View>

            <Text style={[styles.muted, { color: colors.muted }]}>
              Placed {dateLabel(order.createdAt)}
            </Text>
            {!!order.artworkTitle && (
              <Text style={[styles.bodyText, { color: colors.text }]}>
                {order.artworkTitle}
              </Text>
            )}
            {!!order.quantity && (
              <Text style={[styles.muted, { color: colors.muted }]}>
                Quantity: {order.quantity}
              </Text>
            )}
            <Text style={[styles.price, { color: colors.accent }]}>
              {money(order.total ?? order.totalAmount ?? order.amount)}
            </Text>
            <Text style={[styles.muted, { color: colors.muted }]}>
              Order creation does not itself confirm payment.
            </Text>
          </View>
        )) : (
          <EmptyState
            icon="receipt-outline"
            title="No orders yet"
            detail="When you order artwork, its status will appear here."
            action="Explore Art"
            onAction={() => setSection('explore')}
            colors={colors}
          />
        )}
      </>
    );
  }

  function renderMessages() {
    return (
      <>
        <Heading
          title="Messages"
          subtitle="Contact artists and review your conversations."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Contact an artist</Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            Use the artist&apos;s account ID to address your message.
          </Text>

          <Field
            label="Artist account ID"
            value={messageRecipient}
            onChangeText={setMessageRecipient}
            placeholder="Enter artist account ID"
            colors={colors}
          />
          <Field
            label="Subject"
            value={messageSubject}
            onChangeText={setMessageSubject}
            placeholder="What would you like to ask?"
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

        <Text style={[styles.sectionHeading, { color: colors.text }]}>Your conversations</Text>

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
                {incoming ? 'From' : 'To'}: {incoming ? message.senderId : message.recipientId}
              </Text>
              <Text style={[styles.bodyText, { color: colors.text }]} numberOfLines={3}>
                {message.body}
              </Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                {dateLabel(message.createdAt)}
              </Text>
            </Pressable>
          );
        }) : (
          <EmptyState
            icon="chatbubble-ellipses-outline"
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
          subtitle="Manage the details associated with your buyer account."
          colors={colors}
        />

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.profileHeader}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatar} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.soft }]}>
                <Ionicons name="person-outline" size={35} color={colors.accent} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {profileName || 'Buyer'}
              </Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                Buyer account
              </Text>
            </View>
          </View>

          <Field
            label="Full name"
            value={profileName}
            onChangeText={setProfileName}
            placeholder="Your full name"
            colors={colors}
          />
          <Field
            label="Email address"
            value={profileEmail}
            onChangeText={setProfileEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            colors={colors}
          />
          <Field
            label="Location"
            value={profileLocation}
            onChangeText={setProfileLocation}
            placeholder="City or region"
            colors={colors}
          />
          <View style={{ gap: 12, marginTop: 4 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Profile Photo
            </Text>

            <View style={{ alignItems: 'center', gap: 12 }}>
              {profileImage ? (
                <Image
                  source={{ uri: profileImage }}
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: 56,
                    backgroundColor: colors.soft,
                  }}
                  resizeMode="cover"
                  accessibilityLabel="Selected profile photo preview"
                />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    styles.avatarFallback,
                    {
                      backgroundColor: colors.soft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                  ]}
                >
                  <Ionicons
                    name="person-outline"
                    size={35}
                    color={colors.accent}
                  />
                </View>
              )}

              <ActionButton
                title="Choose Profile Photo"
                icon="image-outline"
                onPress={() => void chooseProfilePhoto()}
                disabled={busy}
                colors={colors}
              />

              <Text
                style={[
                  styles.muted,
                  { color: colors.muted, textAlign: 'center' },
                ]}
              >
                Choose a photo from your phone, crop it, then tap Save Profile.
              </Text>
            </View>
          </View>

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

  function renderSettings() {
    return (
      <>
        <Heading
          title="Settings"
          subtitle="Personalise your experience and protect your account data."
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

          <Text style={[styles.muted, { color: colors.muted, marginTop: 12 }]}>
            Theme selection is stored locally and synchronised with your account preferences when available.
          </Text>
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
              <Text style={[styles.cardTitle, { color: colors.text }]}>Backup & Restore</Text>
              <Text style={[styles.muted, { color: colors.muted }]}>
                Save or restore data associated with your buyer account.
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
                <View key={snapshot.id} style={[styles.snapshotRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bodyText, { color: colors.text }]}>
                      {dateLabel(snapshot.createdAt)}
                    </Text>
                    <Text style={[styles.muted, { color: colors.muted }]}>
                      Snapshot {snapshot.id.slice(-10)}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Pressable
                      onPress={() => void restoreBackup(snapshot)}
                      disabled={busy}
                      style={[styles.smallButton, { backgroundColor: colors.accent }]}
                    >
                      <Text style={styles.smallButtonText}>Restore</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDeleteBackup(snapshot)}
                      disabled={busy}
                      style={[styles.iconButton, { borderColor: colors.border }]}
                      accessibilityRole="button"
                      accessibilityLabel="Delete backup"
                    >
                      <Ionicons name="trash-outline" size={19} color="#B42318" />
                    </Pressable>
                  </View>
                </View>
              )) : (
                <Text style={[styles.muted, { color: colors.muted, marginVertical: 12 }]}>
                  No backups found. Create a backup to see it here.
                </Text>
              )}

              <Text style={[styles.notice, { color: colors.muted }]}>
                Restores use the server&apos;s account-scoped, create-only process. Existing records are not overwritten. Backups are not a payment or transaction reversal mechanism.
              </Text>
            </View>
          )}
        </View>

        
      </>
    );
  }

  if (isCheckingSession || (!user && !isCheckingSession)) {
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

  if (!user) return null;

  if (user.role !== 'BUYER') {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.loadingScreen}>
          <Ionicons name="lock-closed-outline" size={35} color={colors.accent} />
          <Text style={[styles.cardTitle, { color: colors.text, marginTop: 12 }]}>
            Buyer access only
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

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Pressable
            onPress={() => router.replace('/profile')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              alignSelf: 'flex-start',
              minHeight: 44,
              paddingRight: 12,
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to Profile"
          >
            <Ionicons
              name="arrow-back-outline"
              size={23}
              color={colors.accent}
            />
            <Text
              style={{
                color: colors.text,
                fontSize: 16,
                fontWeight: '700',
                marginLeft: 8,
              }}
            >
              Profile
            </Text>
          </Pressable>
        </View>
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
          <Text style={[styles.eyebrow, { color: colors.accent }]}>BUYER DASHBOARD</Text>
          <Text style={[styles.welcomeTitle, { color: colors.text }]}>
            Welcome back{profileName.trim() ? `, ${profileName.trim().split(/\s+/)[0]}` : ''}.
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            Find meaningful art, connect with artists, and keep track of your purchases.
          </Text>
        </View>

        <View style={styles.statGrid}>
          <StatCard
            label="Saved art"
            value={String(wishlist.length)}
            icon="heart-outline"
            colors={colors}
            onPress={() => setSection('wishlist')}
          />
          <StatCard
            label="My orders"
            value={String(orders.length)}
            icon="receipt-outline"
            colors={colors}
            onPress={() => setSection('orders')}
          />
          <StatCard
            label="Messages"
            value={String(messages.filter((message) =>
              message.recipientId === user.id && !message.readAt,
            ).length)}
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
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={selected ? '#FFFFFF' : colors.accent}
                />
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
            <Text style={[styles.bodyText, { color: colors.text }]}>{notice}</Text>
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
            <Text style={[styles.muted, { color: colors.muted }]}>Loading your dashboard...</Text>
          </View>
        ) : (
          <>
            {section === 'explore' && renderExplore()}
            {section === 'wishlist' && renderWishlist()}
            {section === 'orders' && renderOrders()}
            {section === 'messages' && renderMessages()}
            {section === 'profile' && renderProfile()}
            {section === 'settings' && renderSettings()}
          </>
        )}


      </ScrollView>

      {selectedArtwork && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: colors.text, flex: 1 }]}>
                Place an order
              </Text>
              <Pressable onPress={() => setSelectedArtwork(null)}>
                <Ionicons name="close-circle-outline" size={25} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.bodyText, { color: colors.text }]}>
              {selectedArtwork.title}
            </Text>
            <Text style={[styles.price, { color: colors.accent }]}>
              {money(selectedArtwork.price)}
            </Text>
            <Field
              label="Shipping address"
              value={shippingAddress}
              onChangeText={setShippingAddress}
              placeholder="Enter your delivery address"
              multiline
              colors={colors}
            />
            <Text style={[styles.notice, { color: colors.muted }]}>
              This creates a pending order request. It does not process or confirm payment.
            </Text>
            <ActionButton
              title={busy ? 'Submitting...' : 'Confirm Order'}
              icon="bag-check-outline"
              onPress={() => void placeOrder()}
              disabled={busy}
              colors={colors}
            />
          </View>
        </View>
      )}

      <BottomNavigation />
    </SafeAreaView>
  );
}

function Heading({
  title,
  subtitle,
  colors,
}: {
  title: string;
  subtitle: string;
  colors: typeof LIGHT;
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
  keyboardType,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address';
  colors: typeof LIGHT;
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
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        style={[
          styles.input,
          {
            backgroundColor: colors.input,
            color: colors.text,
            borderColor: colors.border,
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
  colors,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  colors: typeof LIGHT;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.actionButton,
        {
          backgroundColor: colors.accent,
          opacity: disabled ? 0.65 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={19} color="#FFFFFF" />
      <Text style={styles.actionButtonText}>{title}</Text>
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
  colors: typeof LIGHT;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.statCard,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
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
  colors: typeof LIGHT;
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
  content: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 36, gap: 17 },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 8 },
  loadingInline: { alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 19,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  brand: { fontSize: 23, fontWeight: '900', letterSpacing: -0.8 },
  topSubtitle: { fontSize: 12, marginTop: 1 },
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

  sectionNav: { gap: 8, paddingRight: 6 },
  sectionTab: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 30, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 11 },

  noticeBox: { borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorBox: { borderWidth: 1, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { fontSize: 11, lineHeight: 17, marginTop: 8 },

  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13, minHeight: 48 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14 },
  categoryList: { gap: 8, paddingRight: 5 },
  categoryPill: { borderWidth: 1, borderRadius: 25, paddingHorizontal: 14, paddingVertical: 9 },
  resultCount: { fontSize: 12 },
  artGrid: { gap: 14 },
  artCard: { borderRadius: 17, overflow: 'hidden', borderWidth: 1 },
  artImage: { width: '100%', height: 210 },
  artPlaceholder: { height: 170, alignItems: 'center', justifyContent: 'center', gap: 8 },
  placeholderText: { fontSize: 12 },
  artDetails: { padding: 14, gap: 6 },
  artTitle: { fontSize: 16, lineHeight: 21, fontWeight: '800' },
  price: { fontSize: 17, fontWeight: '800', marginTop: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 7 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },

  smallButton: { minHeight: 37, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  smallButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  iconButton: { width: 39, height: 37, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  card: { borderWidth: 1, borderRadius: 17, padding: 15, gap: 10 },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '800' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  emptyState: { alignItems: 'center', padding: 24, borderRadius: 17, borderWidth: 1, gap: 11 },

  fieldBlock: { gap: 7, marginTop: 7 },
  fieldLabel: { fontSize: 12, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, minHeight: 45 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  actionButton: { minHeight: 46, borderRadius: 30, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 10 },
  actionButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  avatar: { width: 76, height: 76, borderRadius: 40 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  settingHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  themeRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  themeOption: { flex: 1, alignItems: 'center', borderRadius: 25, borderWidth: 1, paddingVertical: 11 },
  snapshotRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1 },


  modalOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20, zIndex: 10 },
  modalCard: { borderRadius: 20, padding: 20, gap: 12, elevation: 8 },
});



