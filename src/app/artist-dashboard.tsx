import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import BottomNavigation from '../components/bottom-navigation';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Alert, Image, ScrollView, StyleSheet, Text, TextInput,
  Pressable, View,
} from 'react-native';
import { SafeAreaView as SafeAreaContainer } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/AuthContext';
import { authenticatedFetch } from '@/lib/auth';
import * as ImagePicker from 'expo-image-picker';

type Artwork = {
  id: string;
  title: string;
  category: string;
  price: string;
  description: string;
  image?: string | null;
  status: 'Draft' | 'Published';
};

type DashboardOrder = {
  id: string;
  status?: string;
  total?: number | string;
  totalAmount?: number | string;
  amount?: number | string;
  createdAt?: string;
  artworkTitle?: string;
};

type DashboardMessage = {
  id: string;
  senderId: string;
  recipientId: string;
  subject: string;
  body: string;
  createdAt?: string;
  readAt?: string | null;
};



export default function ArtistDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Artwork | null>(null);
  const [section, setSection] = useState('artwork');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [backupText, setBackupText] = useState('');

  const [profileEmail, setProfileEmail] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileLocation, setProfileLocation] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImage, setNewImage] = useState('');
  const [creatingArtwork, setCreatingArtwork] = useState(false);

  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  const [messages, setMessages] = useState<DashboardMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageRecipient, setMessageRecipient] = useState('');
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadArtwork() {
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError('');

      try {
        const response = await authenticatedFetch('/api/artworks');
        const payload = await response.json() as {
          message?: string;
          artworks?: {
            id: string;
            title: string;
            category: string;
            price: number | string;
            description: string | null;
            image?: string | null;
            status?: string;
          }[];
        };

        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load your artwork.');
        }

        const loadedArtwork: Artwork[] = (payload.artworks ?? []).map((art) => ({
          id: art.id,
          title: art.title,
          category: art.category,
          price: String(art.price),
          description: art.description ?? '',
          image: art.image ?? null,
          status: art.status === 'Published' ? 'Published' : 'Draft',
        }));

        if (active) {
          setArtworks(loadedArtwork);
        }
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load your artwork.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadArtwork();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    AsyncStorage.getItem('artist-wrld-artist-theme').then(saved => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setTheme(saved);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const response = await authenticatedFetch('/api/dashboard/profile');
        const payload = await response.json() as {
          user?: { email?: string; fullName?: string };
          profile?: { bio?: string | null; location?: string | null; profileImage?: string | null };
          message?: string;
        };

        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load your profile.');
        }

        if (active) {
          setProfileEmail(payload.user?.email ?? '');
          setProfileBio(payload.profile?.bio ?? '');
          setProfileLocation(payload.profile?.location ?? '');
          setProfileImage(payload.profile?.profileImage ?? '');
        }
      } catch (error) {
        if (active) {
          Alert.alert(
            'Profile unavailable',
            error instanceof Error ? error.message : 'Unable to load your profile.',
          );
        }
      }
    }

    async function loadOrders() {
      setOrdersLoading(true);
      setOrdersError('');

      try {
        const response = await authenticatedFetch('/api/workspace/orders');
        const payload = await response.json() as {
          orders?: DashboardOrder[];
          message?: string;
        };

        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load orders.');
        }

        if (active) setOrders(payload.orders ?? []);
      } catch (error) {
        if (active) {
          setOrdersError(
            error instanceof Error ? error.message : 'Unable to load orders.',
          );
        }
      } finally {
        if (active) setOrdersLoading(false);
      }
    }

    async function loadMessages() {
      setMessagesLoading(true);

      try {
        const response = await authenticatedFetch('/api/workspace/messages');
        const payload = await response.json() as {
          messages?: DashboardMessage[];
          message?: string;
        };

        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load messages.');
        }

        if (active) setMessages(payload.messages ?? []);
      } catch (error) {
        if (active) {
          Alert.alert(
            'Messages unavailable',
            error instanceof Error ? error.message : 'Unable to load messages.',
          );
        }
      } finally {
        if (active) setMessagesLoading(false);
      }
    }

    if (user) {
      void loadProfile();
      void loadOrders();
      void loadMessages();
    }

    return () => {
      active = false;
    };
  }, [user]);

  const selectProfileImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission needed',
          'Allow photo library access to choose your profile image.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];

      if (!asset.base64) {
        Alert.alert('Image unavailable', 'Please choose another image.');
        return;
      }

      if (Math.ceil(asset.base64.length * 0.75) > 5 * 1024 * 1024) {
        Alert.alert('Image too large', 'Choose an image that is 5 MB or smaller.');
        return;
      }

      const mimeType = asset.mimeType ?? 'image/jpeg';
      setProfileImage(`data:${mimeType};base64,${asset.base64}`);
    } catch (error) {
      Alert.alert(
        'Image selection failed',
        error instanceof Error ? error.message : 'Unable to select this image.',
      );
    }
  };
  const saveArtistProfile = async () => {
    if (!user) return;

    if (!user.fullName?.trim()) {
      Alert.alert('Name required', 'Your account must have a full name.');
      return;
    }

    setProfileSaving(true);

    try {
      const response = await authenticatedFetch('/api/dashboard/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: user.fullName.trim(),
          ...(profileEmail.trim() ? { email: profileEmail.trim() } : {}),
          bio: profileBio,
          location: profileLocation,
          profileImage: profileImage || null,
        }),
      });

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to save your profile.');
      }

      Alert.alert('Profile saved', 'Your artist profile has been updated.');
    } catch (error) {
      Alert.alert(
        'Save failed',
        error instanceof Error ? error.message : 'Unable to save your profile.',
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const createNewArtwork = async () => {
    if (!newTitle.trim() || !newCategory.trim() || !newPrice.trim()) {
      Alert.alert('Missing details', 'Enter a title, category, and price.');
      return;
    }

    const numericPrice = Number(newPrice);

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      Alert.alert('Invalid price', 'Enter a price greater than zero.');
      return;
    }

    setCreatingArtwork(true);

    try {
      const response = await authenticatedFetch('/api/artworks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory.trim(),
          price: numericPrice,
          description: newDescription.trim(),
          image: newImage.trim() || null,
          status: 'Draft',
        }),
      });

      const payload = await response.json() as {
        message?: string;
        artwork?: {
          id: string;
          title: string;
          category: string;
          price: number | string;
          description?: string | null;
          image?: string | null;
          status?: string;
        };
      };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to create artwork.');
      }

      if (payload.artwork) {
        const created: Artwork = {
          id: payload.artwork.id,
          title: payload.artwork.title,
          category: payload.artwork.category,
          price: String(payload.artwork.price),
          description: payload.artwork.description ?? '',
          image: (payload.artwork.image ?? newImage.trim()) || null,
          status: payload.artwork.status === 'Published' ? 'Published' : 'Draft',
        };

        setArtworks(current => [created, ...current]);
      }

      setNewTitle('');
      setNewCategory('');
      setNewPrice('');
      setNewDescription('');
      setNewImage('');

      Alert.alert(
        'Artwork created',
        'Your artwork was saved as a draft. You can publish it from My Artwork after your artist account is approved.',
      );
      setSection('artwork');
    } catch (error) {
      Alert.alert(
        'Creation failed',
        error instanceof Error ? error.message : 'Unable to create artwork.',
      );
    } finally {
      setCreatingArtwork(false);
    }
  };

  const sendDashboardMessage = async () => {
    if (!messageRecipient.trim() || !messageSubject.trim() || !messageBody.trim()) {
      Alert.alert('Missing details', 'Enter the recipient account ID, subject, and message.');
      return;
    }

    setSendingMessage(true);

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

      const payload = await response.json() as {
        message?: string;
        item?: DashboardMessage;
      };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to send the message.');
      }

      if (payload.item) {
        setMessages(current => [payload.item!, ...current]);
      }

      setMessageSubject('');
      setMessageBody('');
      Alert.alert('Message sent', 'Your message has been sent.');
    } catch (error) {
      Alert.alert(
        'Message failed',
        error instanceof Error ? error.message : 'Unable to send the message.',
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const changeTheme = async (value: 'light' | 'dark' | 'system') => {
    setTheme(value);
    try {
      await AsyncStorage.setItem('artist-wrld-artist-theme', value);
    } catch {
      Alert.alert('Theme not saved', 'Your theme preference could not be saved.');
    }
  };

  const updateArtworkStatus = async (art: Artwork) => {
    const nextStatus = art.status === 'Published' ? 'Draft' : 'Published';

    try {
      const response = await authenticatedFetch(
        `/api/artworks/${encodeURIComponent(art.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to update artwork status.');
      }

      setArtworks(current => current.map(item =>
        item.id === art.id ? { ...item, status: nextStatus } : item
      ));

      Alert.alert('Artwork updated', `Artwork is now ${nextStatus.toLowerCase()}.`);
    } catch (error) {
      Alert.alert('Update failed', error instanceof Error ? error.message : 'Unable to update artwork.');
    }
  };

  const deleteArtwork = (art: Artwork) => {
    Alert.alert(
      'Delete artwork?',
      `Delete "${art.title}" permanently? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await authenticatedFetch(
                `/api/artworks/${encodeURIComponent(art.id)}`,
                { method: 'DELETE' },
              );
              const payload = await response.json() as { message?: string };

              if (!response.ok) {
                throw new Error(payload.message || 'Unable to delete artwork.');
              }

              setArtworks(current => current.filter(item => item.id !== art.id));
              Alert.alert('Deleted', 'Your artwork has been deleted.');
            } catch (error) {
              Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unable to delete artwork.');
            }
          },
        },
      ],
    );
  };

  const startEdit = (art: Artwork) => {
    setEditingId(art.id);
    setDraft({ ...art });
  };

  const saveEdit = async () => {
    if (!draft?.title.trim() || !draft.category.trim() || !draft.price.trim()) {
      Alert.alert('Missing details', 'Enter an artwork title, category and price.');
      return;
    }

    const numericPrice = Number(draft.price);

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      Alert.alert('Invalid price', 'Enter a price greater than zero.');
      return;
    }

    setSaving(true);

    try {
      const response = await authenticatedFetch(
        `/api/artworks/${encodeURIComponent(draft.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: draft.title.trim(),
            category: draft.category.trim(),
            price: numericPrice,
            description: draft.description,
            image: draft.image ?? null,
          }),
        },
      );

      const payload = await response.json() as {
        message?: string;
        artwork?: {
          id: string;
          title: string;
          category: string;
          price: number | string;
          description: string | null;
          image?: string | null;
          status?: string;
        };
      };

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to save your artwork.');
      }

      if (!payload.artwork) {
        throw new Error('The server did not return the updated artwork.');
      }

      const savedArtwork: Artwork = {
        id: payload.artwork.id,
        title: payload.artwork.title,
        category: payload.artwork.category,
        price: String(payload.artwork.price),
        description: payload.artwork.description ?? '',
        image: payload.artwork.image ?? draft.image ?? null,
        status:
          payload.artwork.status === 'Published'
            ? 'Published'
            : payload.artwork.status === 'Draft'
              ? 'Draft'
              : draft.status,
      };

      setArtworks(current =>
        current.map(art => art.id === savedArtwork.id ? savedArtwork : art),
      );
      setEditingId(null);
      setDraft(null);

      Alert.alert('Saved', 'Your artwork changes have been saved to your account.');
    } catch (error) {
      Alert.alert(
        'Save failed',
        error instanceof Error ? error.message : 'Unable to save your artwork.',
      );
    } finally {
      setSaving(false);
    }
  };

  const selectArtworkImage = async (target: 'new' | 'edit' = 'new') => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission needed',
          'Allow photo library access to choose an artwork image.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];

      if (!asset.base64) {
        Alert.alert('Image unavailable', 'Please choose another image.');
        return;
      }

      const estimatedBytes = Math.ceil(asset.base64.length * 0.75);

      if (estimatedBytes > 5 * 1024 * 1024) {
        Alert.alert('Image too large', 'Choose an image that is 5 MB or smaller.');
        return;
      }

      const mimeType = asset.mimeType ?? 'image/jpeg';
      const selectedImage = `data:${mimeType};base64,${asset.base64}`;

      if (target === 'edit') {
        setDraft(current => (current ? { ...current, image: selectedImage } : current));
      } else {
        setNewImage(selectedImage);
      }
    } catch (error) {
      Alert.alert(
        'Image selection failed',
        error instanceof Error ? error.message : 'Unable to select this image.',
      );
    }
  };
  const createBackup = () => {
    const backup = {
      format: 'ARTIST_WRLD_ARTIST_BACKUP_V1',
      version: 1,
      createdAt: new Date().toISOString(),
      scope: 'Current artist account only',
      profile: {
        email: profileEmail,
        bio: profileBio,
        location: profileLocation,
      },
      artworks: artworks.map(art => ({ ...art })),
      orders: orders.map(order => ({ ...order })),
      settings: {
        theme,
      },
      restorePolicy: {
        existingData: 'Never overwrite',
        existingSettings: 'Never overwrite',
        transactionalRecords: 'Never modify',
      },
    };

    setBackupText(JSON.stringify(backup, null, 2));
    Alert.alert(
      'Backup prepared',
      'Your artist profile, artwork, orders and settings are included. Copy the JSON and keep it somewhere safe.',
    );
  };

  const restoreBackup = () => {
    try {
      const parsed = JSON.parse(backupText);

      const isLegacyBackup =
        parsed?.version === 1 && Array.isArray(parsed?.artworks);

      const isCurrentBackup =
        parsed?.format === 'ARTIST_WRLD_ARTIST_BACKUP_V1' &&
        parsed?.scope === 'Current artist account only' &&
        parsed?.profile !== null &&
        typeof parsed?.profile === 'object' &&
        !Array.isArray(parsed.profile) &&
        Array.isArray(parsed?.artworks) &&
        Array.isArray(parsed?.orders) &&
        parsed?.settings !== null &&
        typeof parsed?.settings === 'object' &&
        !Array.isArray(parsed.settings);

      if (!isLegacyBackup && !isCurrentBackup) {
        throw new Error('Invalid backup format');
      }

      const restored = parsed.artworks.filter((art: unknown) => {
        if (!art || typeof art !== 'object' || Array.isArray(art)) {
          return false;
        }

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

      if (isCurrentBackup) {
        const profile = parsed.profile;
        const settings = parsed.settings;

        if (
          typeof profile.email !== 'string' ||
          typeof profile.bio !== 'string' ||
          typeof profile.location !== 'string' ||
          (settings.theme !== undefined &&
            !['light', 'dark', 'system'].includes(settings.theme))
        ) {
          throw new Error('Backup contains invalid profile or settings');
        }
      }

      // Merge by ID. Existing artwork is never replaced.
      setArtworks(current => {
        const merged = new Map(current.map(art => [art.id, art]));

        restored.forEach(art => {
          if (!merged.has(art.id)) {
            merged.set(art.id, art);
          }
        });

        return Array.from(merged.values());
      });

      // Restore profile fields only when the current field is empty.
      if (isCurrentBackup) {
        if (!profileEmail.trim() && parsed.profile.email.trim()) {
          setProfileEmail(parsed.profile.email);
        }

        if (!profileBio.trim() && parsed.profile.bio.trim()) {
          setProfileBio(parsed.profile.bio);
        }

        if (!profileLocation.trim() && parsed.profile.location.trim()) {
          setProfileLocation(parsed.profile.location);
        }

        // Do not replace an existing non-default theme preference.
        if (theme === 'system' && parsed.settings.theme) {
          setTheme(parsed.settings.theme);
        }
      }

      // Orders are included in the backup for reference, but restoring
      // never changes live orders, payments, or transactions.
      Alert.alert(
        'Restore complete',
        'Missing artwork and empty profile fields were restored where possible. Existing artwork, profile values, orders and transactions were preserved.',
      );
    } catch {
      Alert.alert(
        'Restore failed',
        'The backup is invalid, corrupted, or contains unsupported data. Nothing was restored.',
      );
    }
  };

  if (user && user.role !== 'ARTIST' && user.role !== 'ADMIN') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Artist access only</Text>
        <Pressable style={styles.button} onPress={() => router.replace('/profile')}>
          <Text style={styles.buttonText}>Back to Profile</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaContainer style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable style={styles.back} onPress={() => router.replace('/profile')}>
          <Ionicons name="arrow-back" size={19} color="#5C5148" />
          <Text style={styles.backText}>Profile</Text>
        </Pressable>

        <View style={styles.headingRow}>
          <View style={styles.headingIcon}>
            <Ionicons name="color-palette-outline" size={25} color="#BD6D4E" />
          </View>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>ARTIST-WRLD STUDIO</Text>
            <Text style={styles.title}>Artist Dashboard</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          {user?.fullName ? `Welcome back, ${user.fullName}. Manage your creative work here.` : 'Manage your artwork, orders, earnings and studio settings.'}
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{artworks.length}</Text>
            <Text style={styles.statLabel}>My artworks</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>GH₵</Text>
            <Text style={styles.statLabel}>Prices in cedis</Text>
          </View>
        </View>

        <Text style={styles.navigationLabel}>STUDIO MENU</Text>
        <View style={styles.tabs}>
          {([
            ['profile', 'person-outline', 'My Profile'],
            ['artwork', 'images-outline', 'My Artwork'],
            ['add', 'add-circle-outline', 'Add Artwork'],
            ['orders', 'receipt-outline', 'Sales & Orders'],
            ['earnings', 'wallet-outline', 'Earnings'],
            ['messages', 'chatbubbles-outline', 'Messages'],
            ['settings', 'settings-outline', 'Settings'],
          ] as const).map(([key, icon, label]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: section === key }}
              style={[styles.tab, section === key && styles.activeTab]}
              onPress={() => setSection(key)}
            >
              <Ionicons
                name={icon}
                size={18}
                color={section === key ? '#FFFFFF' : '#BD6D4E'}
              />
              <Text style={[styles.tabText, section === key && styles.activeTabText]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {section === 'profile' ? (
          <>
            <Text style={styles.sectionTitle}>My Profile</Text>
            <Text style={styles.helper}>Manage the details buyers see about you.</Text>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Profile image</Text>
              <Pressable style={styles.button} onPress={selectProfileImage}>
                <Text style={styles.buttonText}>
                  {profileImage ? 'Change Profile Image' : 'Choose Profile Image'}
                </Text>
              </Pressable>
              {profileImage ? (
                <Text style={styles.helper}>Profile image selected. Press Save Profile to upload it.</Text>
              ) : null}

              <Text style={styles.fieldLabel}>Full name</Text>
              <TextInput
                style={styles.input}
                value={user?.fullName ?? ''}
                editable={false}
              />

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.input}
                value={profileEmail}
                onChangeText={setProfileEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>Studio location</Text>
              <TextInput
                style={styles.input}
                value={profileLocation}
                onChangeText={setProfileLocation}
                placeholder="City or region"
              />

              <Text style={styles.fieldLabel}>Artist biography</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={profileBio}
                onChangeText={setProfileBio}
                multiline
                placeholder="Tell buyers about your art and creative practice."
              />

              <Pressable
                style={styles.button}
                onPress={saveArtistProfile}
                disabled={profileSaving}
              >
                <Text style={styles.buttonText}>
                  {profileSaving ? 'Saving...' : 'Save Profile'}
                </Text>
              </Pressable>

              <Text style={styles.notice}>
                Publishing requires artist approval. You can save drafts while you prepare your artwork.
              </Text>
            </View>
          </>
        ) : section === 'add' ? (
          <>
            <Text style={styles.sectionTitle}>Add Artwork</Text>
            <Text style={styles.helper}>Create a new artwork listing. New listings start as drafts.</Text>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Artwork title *</Text>
              <TextInput
                style={styles.input}
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder="e.g. Quiet Horizons"
              />

              <Text style={styles.fieldLabel}>Category *</Text>
              <TextInput
                style={styles.input}
                value={newCategory}
                onChangeText={setNewCategory}
                placeholder="e.g. Painting, Photography"
              />

              <Text style={styles.fieldLabel}>Price (GH₵) *</Text>
              <TextInput
                style={styles.input}
                value={newPrice}
                onChangeText={setNewPrice}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />

              <Text style={styles.fieldLabel}>Artwork image (optional)</Text>
              <Pressable style={styles.button} onPress={() => { void selectArtworkImage('new'); }}>
                <Text style={styles.buttonText}>
                  {newImage.startsWith('data:image/') ? 'Change Artwork Image' : 'Choose Artwork Image'}
                </Text>
              </Pressable>
              {newImage ? (
                <>
                  <Image
                    source={{ uri: newImage }}
                    style={{ width: '100%', height: 190, borderRadius: 12, marginTop: 12 }}
                    resizeMode="cover"
                  />
                  <Text style={styles.helper}>Artwork image selected.</Text>
                </>
              ) : null}

              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={newDescription}
                onChangeText={setNewDescription}
                multiline
                placeholder="Describe the artwork."
              />

              <Pressable
                style={styles.button}
                onPress={createNewArtwork}
                disabled={creatingArtwork}
              >
                <Text style={styles.buttonText}>
                  {creatingArtwork ? 'Creating...' : 'Save as Draft'}
                </Text>
              </Pressable>
            </View>
          </>
        ) : section === 'orders' ? (
          <>
            <Text style={styles.sectionTitle}>Sales & Orders</Text>
            <Text style={styles.helper}>Orders associated with your artist account.</Text>

            {ordersLoading ? (
              <Text style={styles.helper}>Loading orders...</Text>
            ) : ordersError ? (
              <View style={styles.card}>
                <Text style={styles.description}>{ordersError}</Text>
              </View>
            ) : orders.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.artTitle}>No orders yet</Text>
                <Text style={styles.description}>
                  Orders for your artwork will appear here when buyers place them.
                </Text>
              </View>
            ) : orders.map(order => (
              <View style={styles.card} key={order.id}>
                <Text style={styles.artTitle}>
                  Order #{order.id.slice(0, 10)}
                </Text>
                <Text style={styles.description}>
                  Status: {order.status ?? 'Status unavailable'}
                </Text>
                {order.artworkTitle ? (
                  <Text style={styles.description}>Artwork: {order.artworkTitle}</Text>
                ) : null}
                <Text style={styles.price}>
                  GH₵ {Number(order.total ?? order.totalAmount ?? order.amount ?? 0).toLocaleString()}
                </Text>
                {order.createdAt ? (
                  <Text style={styles.helper}>
                    {new Date(order.createdAt).toLocaleDateString()}
                  </Text>
                ) : null}
              </View>
            ))}
          </>
        ) : section === 'earnings' ? (
          <>
            <Text style={styles.sectionTitle}>Earnings</Text>
            <Text style={styles.helper}>
              Order values are not the same as confirmed payments or payouts.
            </Text>
            <View style={styles.card}>
              <Text style={styles.artTitle}>Total order value</Text>
              <Text style={styles.statNumber}>
                GH₵ {orders.reduce(
                  (sum, order) => sum + Number(order.total ?? order.totalAmount ?? order.amount ?? 0),
                  0,
                ).toLocaleString()}
              </Text>
              <Text style={styles.description}>
                Calculated from the order totals returned by your account API. This is not a verified payout balance.
              </Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.artTitle}>Order history</Text>
              {ordersLoading ? (
                <Text style={styles.helper}>Loading order history...</Text>
              ) : orders.length === 0 ? (
                <Text style={styles.description}>No order history is available yet.</Text>
              ) : orders.map(order => (
                <View key={order.id} style={styles.messageRow}>
                  <Text style={styles.editText}>Order #{order.id.slice(0, 10)}</Text>
                  <Text style={styles.description}>
                    GH₵ {Number(order.total ?? order.totalAmount ?? order.amount ?? 0).toLocaleString()}
                    {' · '}{order.status ?? 'Status unavailable'}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : section === 'messages' ? (
          <>
            <Text style={styles.sectionTitle}>Messages</Text>
            <Text style={styles.helper}>
                View conversations and send a message using the recipient&apos;s account ID.
            </Text>

            <View style={styles.card}>
              <Text style={styles.artTitle}>Compose Message</Text>
              <Text style={styles.fieldLabel}>Recipient account ID</Text>
              <TextInput
                style={styles.input}
                value={messageRecipient}
                onChangeText={setMessageRecipient}
                autoCapitalize="none"
                placeholder="Recipient user ID"
              />

              <Text style={styles.fieldLabel}>Subject</Text>
              <TextInput
                style={styles.input}
                value={messageSubject}
                onChangeText={setMessageSubject}
                placeholder="Message subject"
              />

              <Text style={styles.fieldLabel}>Message</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={messageBody}
                onChangeText={setMessageBody}
                multiline
                placeholder="Write your message..."
              />

              <Pressable
                style={styles.button}
                onPress={sendDashboardMessage}
                disabled={sendingMessage}
              >
                <Text style={styles.buttonText}>
                  {sendingMessage ? 'Sending...' : 'Send Message'}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.sectionTitle}>Inbox & Sent</Text>
            {messagesLoading ? (
              <Text style={styles.helper}>Loading messages...</Text>
            ) : messages.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.description}>No messages available yet.</Text>
              </View>
            ) : messages.map(message => (
              <View style={styles.card} key={message.id}>
                <Text style={styles.artTitle}>{message.subject}</Text>
                <Text style={styles.helper}>
                  {message.senderId === user?.id ? 'Sent' : 'Received'}
                  {' · '}
                  {message.createdAt ? new Date(message.createdAt).toLocaleDateString() : 'Date unavailable'}
                </Text>
                <Text style={styles.description}>{message.body}</Text>
              </View>
            ))}
          </>
        ) : section === 'artwork' ? (
          <>
            <Text style={styles.sectionTitle}>My Artwork</Text>
            <Text style={styles.helper}>Select an artwork to update its details.</Text>
            {loading ? (
              <Text style={styles.helper}>Loading your artwork...</Text>
            ) : loadError ? (
              <View style={styles.card}>
                <Text style={styles.description}>{loadError}</Text>
                <Pressable
                  style={styles.editButton}
                  onPress={() => router.replace('/artist-dashboard')}
                >
                  <Text style={styles.editText}>Try again</Text>
                </Pressable>
              </View>
            ) : artworks.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.artTitle}>No artwork yet</Text>
                <Text style={styles.description}>
                  Artwork saved to your artist account will appear here.
                </Text>
              </View>
            ) : null}

            {!loading && !loadError && artworks.map(art => (
              <View key={art.id} style={styles.card}>
                {editingId === art.id && draft ? (
                  <>
                    {draft.image ? (
                      <Image
                        source={{ uri: draft.image }}
                        style={{ width: '100%', height: 190, borderRadius: 12, marginBottom: 8 }}
                        resizeMode="cover"
                      />
                    ) : null}
                    <Pressable style={styles.editButton} onPress={() => selectArtworkImage('edit')}>
                      <Ionicons name="image-outline" size={17} color="#A85C40" />
                      <Text style={styles.editText}>
                        {draft.image ? 'Change artwork image' : 'Choose artwork image'}
                      </Text>
                    </Pressable>
                    <Text style={styles.fieldLabel}>Artwork title</Text>
                    <TextInput style={styles.input} value={draft.title} onChangeText={title => setDraft({ ...draft, title })} />
                    <Text style={styles.fieldLabel}>Category</Text>
                    <TextInput style={styles.input} value={draft.category} onChangeText={category => setDraft({ ...draft, category })} />
                    <Text style={styles.fieldLabel}>Price (GH₵)</Text>
                    <TextInput style={styles.input} value={draft.price} keyboardType="decimal-pad" onChangeText={price => setDraft({ ...draft, price })} />
                    <Text style={styles.fieldLabel}>Description</Text>
                    <TextInput style={[styles.input, styles.multiline]} value={draft.description} multiline onChangeText={description => setDraft({ ...draft, description })} />
                    <View style={styles.actions}>
                      <Pressable
                        style={styles.button}
                        onPress={saveEdit}
                        disabled={saving}
                      >
                        <Text style={styles.buttonText}>
                          {saving ? 'Saving...' : 'Save changes'}
                        </Text>
                      </Pressable>
                      <Pressable style={styles.cancelButton} onPress={() => { setEditingId(null); setDraft(null); }}>
                        <Text style={styles.cancelText}>Cancel</Text>
                      </Pressable>
                    </View>
                  </>
                ) : (
                  <>
                    {art.image ? (
                      <Image
                        source={{ uri: art.image }}
                        style={{ width: '100%', height: 190, borderRadius: 12, marginBottom: 12 }}
                        resizeMode="cover"
                      />
                    ) : null}
                    <View style={styles.artHeading}>
                      {!art.image ? <View style={styles.artIcon}><Ionicons name="image-outline" size={23} color="#BD6D4E" /></View> : null}
                      <View style={styles.artInfo}>
                        <Text style={styles.artTitle}>{art.title}</Text>
                        <Text style={styles.category}>{art.category}</Text>
                      </View>
                      <Text style={styles.price}>GH₵ {Number(art.price).toLocaleString()}</Text>
                    </View>
                    <Text style={styles.description}>{art.description}</Text>
                    <Text style={[styles.helper, { fontWeight: '800', marginTop: 10 }]}>
                      Status: {art.status}
                    </Text>
                    <Pressable style={styles.editButton} onPress={() => startEdit(art)}>
                      <Ionicons name="create-outline" size={17} color="#A85C40" />
                      <Text style={styles.editText}>Edit artwork</Text>
                    </Pressable>
                    <Pressable style={styles.button} onPress={() => updateArtworkStatus(art)}>
                      <Text style={styles.buttonText}>
                        {art.status === 'Published' ? 'Unpublish artwork' : 'Publish artwork'}
                      </Text>
                    </Pressable>
                    <Pressable style={styles.restoreButton} onPress={() => deleteArtwork(art)}>
                      <Text style={styles.buttonText}>Delete artwork</Text>
                    </Pressable>
                  </>
                )}
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Studio Settings</Text>
            <View style={styles.card}>
              <Text style={styles.artTitle}>Interface Theme</Text>
              <Text style={styles.helper}>Choose how Artist-Wrld looks on this device.</Text>
              {(['light', 'dark', 'system'] as const).map(option => (
                <Pressable
                  key={option}
                  style={[styles.themeOption, theme === option && styles.themeOptionActive]}
                  onPress={() => changeTheme(option)}
                >
                  <Ionicons
                    name={theme === option ? 'radio-button-on' : 'radio-button-off'}
                    size={19}
                    color="#A85C40"
                  />
                  <Text style={styles.editText}>
                    {option === 'system' ? 'System Default' : option === 'light' ? 'Light Theme' : 'Dark Theme'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.card}>
              <View style={styles.settingHeading}>
                <Ionicons name="cloud-download-outline" size={23} color="#BD6D4E" />
                <View style={styles.artInfo}>
                  <Text style={styles.artTitle}>Backup & Restore</Text>
                  <Text style={styles.helper}>Back up your artwork or restore missing items.</Text>
                </View>
              </View>
              <Pressable style={styles.button} onPress={createBackup}>
                <Text style={styles.buttonText}>Create Backup</Text>
              </Pressable>
              <Text style={styles.fieldLabel}>Backup JSON</Text>
              <TextInput
                style={[styles.input, styles.multiline, styles.backupInput]}
                value={backupText}
                onChangeText={setBackupText}
                multiline
                placeholder="Your backup appears here. Paste a saved backup here to restore."
                placeholderTextColor="#9A9187"
                autoCapitalize="none"
              />
              <Pressable style={styles.restoreButton} onPress={() => Alert.alert(
                'Restore artwork?',
                'Restored items will be added without replacing existing artwork.',
                [{ text: 'Cancel', style: 'cancel' }, { text: 'Restore', onPress: restoreBackup }]
              )}>
                <Text style={styles.buttonText}>Restore Backup</Text>
              </Pressable>
              <Text style={styles.notice}>
                Note: artwork edits currently remain in this screen&apos;s session. Persistent saving and server-backed backups require the artwork API to be connected.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
      <BottomNavigation />
    </SafeAreaContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF9F6' },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headingIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#F3E6DE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  headingCopy: {
    flex: 1,
  },
  deleteButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: '#F0C7C4', borderRadius: 11, padding: 11, marginTop: 9 },
  deleteText: { color: '#B42318', fontSize: 13, fontWeight: '700' },
  themeOption: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 10, marginTop: 7, backgroundColor: '#FBFAF7' },
  themeOptionActive: { borderWidth: 1, borderColor: '#A85C40', backgroundColor: '#F8EDE7' },
  content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8F6F1', padding: 24 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 10, paddingRight: 12, marginBottom: 20 },
  backText: { color: '#BD6D4E', fontSize: 13, fontWeight: '600', marginLeft: 7 },
  eyebrow: { color: '#BD6D4E', fontSize: 10, fontWeight: '700', letterSpacing: 1.3, marginBottom: 4 },
  title: { color: '#302A26', fontSize: 23, fontWeight: '700' },
  subtitle: { color: '#77716A', fontSize: 14, lineHeight: 21, marginTop: 14, marginBottom: 20 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#EEE5DE', padding: 18 },
  statNumber: { color: '#302A26', fontSize: 27, fontWeight: '700' },
  statLabel: { color: '#77716A', fontSize: 12, marginTop: 3 },
  navigationLabel: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginBottom: 9,
  },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', padding: 4, gap: 8, borderRadius: 16, backgroundColor: '#F3E6DE', marginBottom: 20 },
  tab: { flexGrow: 1, minWidth: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 11, borderRadius: 20, borderWidth: 1, borderColor: '#E8DED6', backgroundColor: '#FFFFFF' },
  activeTab: { backgroundColor: '#BD6D4E', borderColor: '#BD6D4E' },
  tabText: { color: '#62584F', fontWeight: '600', fontSize: 12 },
  activeTabText: { color: '#FFFFFF' },
  sectionTitle: { color: '#302A26', fontSize: 21, fontWeight: '700', marginBottom: 5 },
  helper: { color: '#82796F', fontSize: 12, lineHeight: 18, marginBottom: 14 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEE5DE', borderRadius: 16, padding: 18, marginTop: 12 },
  artHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  artIcon: { width: 43, height: 43, borderRadius: 13, backgroundColor: '#F8EDE7', alignItems: 'center', justifyContent: 'center' },
  artInfo: { flex: 1 },
  artTitle: { color: '#302B25', fontSize: 15, fontWeight: '800' },
  category: { color: '#92877B', fontSize: 12, marginTop: 4 },
  price: { color: '#A85C40', fontSize: 12, fontWeight: '800' },
  description: { color: '#777066', fontSize: 13, lineHeight: 20, marginTop: 13 },
  editButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: '#E9D4C9', borderRadius: 11, padding: 11, marginTop: 15 },
  editText: { color: '#A85C40', fontSize: 13, fontWeight: '700' },
  fieldLabel: { color: '#62584E', fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: '#FBFAF7', borderWidth: 1, borderColor: '#E7E0D6', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: '#302B25', fontSize: 14 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 15 },
  button: { backgroundColor: '#A85C40', borderRadius: 11, alignItems: 'center', paddingVertical: 13, paddingHorizontal: 17, marginTop: 13 },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  cancelButton: { justifyContent: 'center', paddingHorizontal: 12, marginTop: 13 },
  cancelText: { color: '#777066', fontWeight: '700' },
  settingHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 9 },
  backupInput: { minHeight: 145, fontSize: 12 },
  restoreButton: { backgroundColor: '#655B50', borderRadius: 11, alignItems: 'center', paddingVertical: 13, marginTop: 12 },
  notice: { color: '#8A796A', fontSize: 11, lineHeight: 17, marginTop: 14 },
  messageRow: { borderBottomWidth: 1, borderBottomColor: '#EEE7DE', paddingVertical: 10 },
});




