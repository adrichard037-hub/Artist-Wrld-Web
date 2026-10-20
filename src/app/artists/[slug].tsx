import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import BottomNavigation from '@/components/bottom-navigation';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://10.194.137.177:4000';

type Artist = {
  id: string;
  slug?: string;
  name: string;
  bio: string;
  location: string;
  image: string | null;
  specialty: string;
};

type Artwork = {
  id: string;
  title: string;
  category: string;
  description: string;
  price: number;
  image: string | null;
  createdAt?: string;
};

type ArtistProfileResponse = {
  artist?: {
    id?: string;
    slug?: string;
    name?: string;
    bio?: string | null;
    location?: string | null;
    image?: string | null;
    specialty?: string | null;
  };
  artworks?: {
    id?: string | number;
    title?: string | null;
    category?: string | null;
    description?: string | null;
    price?: number | string | null;
    image?: string | null;
    createdAt?: string;
  }[];
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function formatPrice(price: number) {
  return `GH₵ ${price.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ArtistProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slug: string | string[] }>();
  const rawSlug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const artistId = rawSlug ? decodeURIComponent(rawSlug) : '';

  const [artist, setArtist] = useState<Artist | null>(null);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(artistId));
  const [errorMessage, setErrorMessage] = useState(
    artistId ? '' : 'We could not identify this artist.',
  );
  const [retryKey, setRetryKey] = useState(0);

  const loadProfile = useCallback(async () => {
    if (!artistId) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/artists/public/${encodeURIComponent(artistId)}`,
      );

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('This artist could not be found or is no longer available.');
        }

        throw new Error('We could not load this artist profile.');
      }

      setErrorMessage('');
      const data: ArtistProfileResponse = await response.json();

      if (!data.artist || !data.artist.id) {
        throw new Error('The server returned an incomplete artist profile.');
      }

      const item = data.artist;

      setArtist({
        id: String(item.id),
        slug: item.slug ? String(item.slug) : String(item.id),
        name: String(item.name || 'Independent artist'),
        bio: String(item.bio || ''),
        location: String(item.location || ''),
        image:
          typeof item.image === 'string' && item.image.trim()
            ? item.image
            : null,
        specialty: String(item.specialty || 'Contemporary art'),
      });

      setArtworks(
        (Array.isArray(data.artworks) ? data.artworks : []).map((artwork) => ({
          id: String(artwork.id ?? ''),
          title: String(artwork.title || 'Untitled artwork'),
          category: String(artwork.category || 'Artwork'),
          description: String(artwork.description || ''),
          price: Number(artwork.price) || 0,
          image:
            typeof artwork.image === 'string' && artwork.image.trim()
              ? artwork.image
              : null,
          createdAt: artwork.createdAt,
        })),
      );
    } catch (error) {
      setArtist(null);
      setArtworks([]);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to connect to Artist-Wrld.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [artistId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProfile();
  }, [loadProfile, retryKey]);

  const retryProfile = () => {
    if (!artistId) return;
    setIsLoading(true);
    setErrorMessage('');
    setRetryKey((value) => value + 1);
  };

  const openArtwork = (artworkId: string) => {
    if (!artworkId) return;
    router.navigate(`/artworks/${encodeURIComponent(artworkId)}` as never);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.page}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.navigate('/artists' as never)}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Back to artists"
            >
              <Ionicons name="arrow-back" size={19} color="#292821" />
            </Pressable>

            <Pressable
              onPress={() => router.navigate('/' as never)}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <Text style={styles.brand}>artist-wrld.</Text>
            </Pressable>

            <View style={styles.communityBadge}>
              <View style={styles.badgeDot} />
              <Text style={styles.badgeText}>ARTIST PROFILE</Text>
            </View>
          </View>

          {isLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#BD6D4E" />
              <Text style={styles.stateTitle}>Meeting the artist...</Text>
              <Text style={styles.stateMessage}>
                Loading their profile and published artworks.
              </Text>
            </View>
          ) : errorMessage ? (
            <View style={styles.stateCard}>
              <View style={styles.stateIcon}>
                <Ionicons
                  name="cloud-offline-outline"
                  size={27}
                  color="#BD6D4E"
                />
              </View>
              <Text style={styles.stateTitle}>Profile unavailable</Text>
              <Text style={styles.stateMessage}>{errorMessage}</Text>

              <Pressable
                style={styles.primaryButton}
                onPress={retryProfile}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>Try again</Text>
              </Pressable>

              <Pressable
                style={styles.textButton}
                onPress={() => router.navigate('/artists' as never)}
                accessibilityRole="button"
              >
                <Text style={styles.textButtonLabel}>Back to all artists</Text>
              </Pressable>
            </View>
          ) : artist ? (
            <>
              <View style={styles.hero}>
                <View style={styles.heroEyebrow}>
                  <View style={styles.heroEyebrowLine} />
                  <Text style={styles.eyebrowText}>THE CREATIVE MIND</Text>
                </View>

                <View style={styles.profileImageFrame}>
                  {artist.image ? (
                    <Image
                      source={{ uri: artist.image }}
                      style={styles.profileImage}
                      contentFit="cover"
                      transition={200}
                    />
                  ) : (
                    <View style={styles.profileInitials}>
                      <Text style={styles.profileInitialsText}>
                        {getInitials(artist.name)}
                      </Text>
                    </View>
                  )}

                  <View style={styles.profileImageAccent} />
                </View>

                <Text style={styles.artistName}>{artist.name}</Text>

                <Text style={styles.artistSpecialty}>
                  {artist.specialty}
                </Text>

                {artist.location ? (
                  <View style={styles.locationRow}>
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color="#716E65"
                    />
                    <Text style={styles.locationText}>{artist.location}</Text>
                  </View>
                ) : null}

                <View style={styles.profileStats}>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>
                      {artworks.length.toString()}
                    </Text>
                    <Text style={styles.statLabel}>PUBLISHED WORKS</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>
                      {new Set(
                        artworks.map((artwork) => artwork.category),
                      ).size.toString()}
                    </Text>
                    <Text style={styles.statLabel}>ART CATEGORIES</Text>
                  </View>
                </View>
              </View>

              <View style={styles.section}>
                <View style={styles.sectionHeading}>
                  <View>
                    <Text style={styles.sectionEyebrow}>THE STORY</Text>
                    <Text style={styles.sectionTitle}>About the artist</Text>
                  </View>
                  <Ionicons
                    name="sparkles-outline"
                    size={23}
                    color="#BD6D4E"
                  />
                </View>

                <Text style={styles.biography}>
                  {artist.bio.trim() ||
                    'This artist is part of the Artist-Wrld creative community. Explore their published work to discover their artistic style.'}
                </Text>

                <View style={styles.specialtyCard}>
                  <View style={styles.specialtyIcon}>
                    <Ionicons
                      name="color-palette-outline"
                      size={21}
                      color="#BD6D4E"
                    />
                  </View>
                  <View style={styles.specialtyCopy}>
                    <Text style={styles.specialtyLabel}>ARTISTIC PRACTICE</Text>
                    <Text style={styles.specialtyValue}>
                      {artist.specialty}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.section}>
                <View style={styles.sectionHeading}>
                  <View>
                    <Text style={styles.sectionEyebrow}>MADE WITH PURPOSE</Text>
                    <Text style={styles.sectionTitle}>Published artworks</Text>
                  </View>
                  <Text style={styles.artworkCount}>
                    {artworks.length} {artworks.length === 1 ? 'WORK' : 'WORKS'}
                  </Text>
                </View>

                {artworks.length === 0 ? (
                  <View style={styles.emptyArtworks}>
                    <Ionicons
                      name="images-outline"
                      size={31}
                      color="#BD6D4E"
                    />
                    <Text style={styles.emptyTitle}>
                      New work is on its way
                    </Text>
                    <Text style={styles.emptyMessage}>
                      This artist has not published any artworks yet. Check
                      back later to see what they create.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.artworkGrid}>
                    {artworks.map((artwork) => (
                      <Pressable
                        key={artwork.id}
                        style={styles.artworkCard}
                        onPress={() => openArtwork(artwork.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`View ${artwork.title}`}
                      >
                        <View style={styles.artworkImageFrame}>
                          {artwork.image ? (
                            <Image
                              source={{ uri: artwork.image }}
                              style={styles.artworkImage}
                              contentFit="cover"
                              transition={180}
                            />
                          ) : (
                            <View style={styles.artworkImagePlaceholder}>
                              <Ionicons
                                name="image-outline"
                                size={31}
                                color="#B6AFA2"
                              />
                            </View>
                          )}

                          <View style={styles.categoryBadge}>
                            <Text
                              numberOfLines={1}
                              style={styles.categoryBadgeText}
                            >
                              {artwork.category}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.artworkInfo}>
                          <Text
                            numberOfLines={2}
                            style={styles.artworkTitle}
                          >
                            {artwork.title}
                          </Text>
                          <Text style={styles.artworkPrice}>
                            {formatPrice(artwork.price)}
                          </Text>
                          <View style={styles.viewArtworkRow}>
                            <Text style={styles.viewArtworkText}>
                              View artwork
                            </Text>
                            <Ionicons
                              name="arrow-forward"
                              size={13}
                              color="#BD6D4E"
                            />
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.inviteCard}>
                <Text style={styles.inviteEyebrow}>ART CONNECTS US</Text>
                <Text style={styles.inviteTitle}>
                  Every artwork has a story.
                </Text>
                <Text style={styles.inviteText}>
                  Discover more original creations from independent African
                  artists.
                </Text>
                <Pressable
                  style={styles.inviteButton}
                  onPress={() => router.navigate('/artworks' as never)}
                  accessibilityRole="button"
                >
                  <Text style={styles.inviteButtonText}>Explore the gallery</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color="#FFFFFF"
                  />
                </Pressable>
              </View>
            </>
          ) : null}

          <View style={styles.footer}>
            <Text style={styles.footerBrand}>artist-wrld.</Text>
            <Text style={styles.footerText}>
              Art, culture and connection.
            </Text>
            <Text style={styles.copyright}>
              © {new Date().getFullYear()} Artist-Wrld. All rights reserved.
            </Text>
          </View>
        </ScrollView>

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
  scrollContent: {
    paddingHorizontal: 22,
    paddingBottom: 22,
  },
  topRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backButton: {
    width: 37,
    height: 37,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#E9E6DE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: '#292821',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  communityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0EAE0',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 20,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#BD6D4E',
  },
  badgeText: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#716E65',
  },
  hero: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 28,
  },
  heroEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 19,
  },
  heroEyebrowLine: {
    width: 23,
    height: 1,
    backgroundColor: '#BD6D4E',
  },
  eyebrowText: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.7,
  },
  profileImageFrame: {
    width: 138,
    height: 138,
    borderRadius: 69,
    padding: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E0D5',
    marginBottom: 19,
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 64,
    backgroundColor: '#E8D8C3',
  },
  profileInitials: {
    flex: 1,
    borderRadius: 64,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8D8C3',
  },
  profileInitialsText: {
    color: '#76513F',
    fontSize: 36,
    fontWeight: '700',
    letterSpacing: 1,
  },
  profileImageAccent: {
    position: 'absolute',
    width: 15,
    height: 15,
    right: 5,
    bottom: 12,
    borderRadius: 8,
    backgroundColor: '#BD6D4E',
    borderWidth: 3,
    borderColor: '#FAF9F6',
  },
  artistName: {
    color: '#292821',
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  artistSpecialty: {
    color: '#BD6D4E',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 5,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 9,
  },
  locationText: {
    color: '#716E65',
    fontSize: 12,
  },
  profileStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEE9E0',
    borderRadius: 16,
    marginTop: 24,
    paddingVertical: 17,
    paddingHorizontal: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  statNumber: {
    color: '#292821',
    fontSize: 22,
    fontWeight: '700',
  },
  statLabel: {
    color: '#858176',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 35,
    backgroundColor: '#E9E6DE',
  },
  section: {
    marginTop: 15,
    marginBottom: 17,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  sectionEyebrow: {
    color: '#BD6D4E',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 5,
  },
  sectionTitle: {
    color: '#292821',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  biography: {
    color: '#716E65',
    fontSize: 14,
    lineHeight: 23,
  },
  specialtyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F2EEE7',
    borderRadius: 13,
    padding: 14,
    marginTop: 19,
  },
  specialtyIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialtyCopy: {
    flex: 1,
    gap: 4,
  },
  specialtyLabel: {
    color: '#858176',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  specialtyValue: {
    color: '#292821',
    fontSize: 13,
    fontWeight: '600',
  },
  artworkCount: {
    color: '#858176',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  artworkGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  artworkCard: {
    width: '48.2%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEE9E0',
  },
  artworkImageFrame: {
    width: '100%',
    aspectRatio: 0.91,
    backgroundColor: '#F0EAE0',
    position: 'relative',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  artworkImagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0EAE0',
  },
  categoryBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    maxWidth: '88%',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  categoryBadgeText: {
    color: '#716E65',
    fontSize: 9,
    fontWeight: '600',
  },
  artworkInfo: {
    paddingHorizontal: 10,
    paddingTop: 11,
    paddingBottom: 12,
  },
  artworkTitle: {
    minHeight: 36,
    color: '#292821',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  artworkPrice: {
    color: '#BD6D4E',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  viewArtworkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },
  viewArtworkText: {
    color: '#716E65',
    fontSize: 10,
    fontWeight: '600',
  },
  emptyArtworks: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#EEE9E0',
    paddingHorizontal: 22,
    paddingVertical: 27,
  },
  emptyTitle: {
    color: '#292821',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 12,
  },
  emptyMessage: {
    color: '#716E65',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 7,
  },
  inviteCard: {
    backgroundColor: '#292821',
    borderRadius: 17,
    padding: 21,
    marginTop: 8,
    marginBottom: 14,
  },
  inviteEyebrow: {
    color: '#D9A18A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  inviteTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '700',
    marginTop: 10,
  },
  inviteText: {
    color: '#D0CCC2',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 8,
  },
  inviteButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#BD6D4E',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 17,
  },
  inviteButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEE9E0',
    borderRadius: 17,
    paddingHorizontal: 22,
    paddingVertical: 38,
    marginTop: 35,
  },
  stateIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: '#F8EDE7',
    marginBottom: 12,
  },
  stateTitle: {
    color: '#292821',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 13,
  },
  stateMessage: {
    color: '#716E65',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: '#BD6D4E',
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
    marginTop: 20,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  textButton: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  textButtonLabel: {
    color: '#716E65',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E9E6DE',
    paddingTop: 20,
    paddingBottom: 9,
    marginTop: 14,
  },
  footerBrand: {
    color: '#292821',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  footerText: {
    color: '#716E65',
    fontSize: 11,
    marginTop: 6,
  },
  copyright: {
    color: '#858176',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 13,
  },
});
