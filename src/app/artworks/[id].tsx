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

type Artwork = {
  id: string;
  title: string;
  category: string;
  description?: string | null;
  price: number;
  image?: string | null;
  artist?: string | null;
};

function formatPrice(price: number) {
  return `GH₵ ${Number(price).toLocaleString('en-GH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function ArtworkDetailPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const artworkId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [artwork, setArtwork] = useState<Artwork | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadArtwork = useCallback(async () => {
    if (!artworkId) {
      setError('The artwork could not be identified.');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/artworks/public`);

      if (!response.ok) {
        throw new Error('Unable to connect to the artwork gallery.');
      }

      const data = await response.json();

      if (!Array.isArray(data.artworks)) {
        throw new Error('The gallery returned an unexpected response.');
      }

      setError('');
      const match = data.artworks.find(
        (item: Artwork) => String(item.id) === artworkId,
      );

      if (!match) {
        setArtwork(null);
        setError('This artwork is unavailable or is no longer published.');
        return;
      }

      setArtwork({
        ...match,
        price: Number(match.price),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while loading this artwork.',
      );
    } finally {
      setLoading(false);
    }
  }, [artworkId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadArtwork();
  }, [loadArtwork]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.navigate('/artworks' as never)}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Back to gallery"
            >
              <Ionicons name="arrow-back" size={19} color="#292821" />
              <Text style={styles.backText}>Back to gallery</Text>
            </Pressable>

            <Pressable
              onPress={() => router.navigate('/' as never)}
              style={styles.brandButton}
              accessibilityRole="button"
              accessibilityLabel="Go to home"
            >
              <Text style={styles.brand}>artist-wrld.</Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator size="large" color="#BD6D4E" />
              <Text style={styles.stateTitle}>Finding your artwork</Text>
              <Text style={styles.stateText}>
                Please wait while we load the details.
              </Text>
            </View>
          ) : error ? (
            <View style={styles.stateContainer}>
              <View style={styles.stateIcon}>
                <Ionicons
                  name="image-outline"
                  size={30}
                  color="#BD6D4E"
                />
              </View>
              <Text style={styles.stateTitle}>Artwork unavailable</Text>
              <Text style={styles.stateText}>{error}</Text>

              <Pressable
                onPress={() => {
                  setLoading(true);
                  setError('');
                  void loadArtwork();
                }}
                style={styles.primaryButton}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>Try again</Text>
              </Pressable>

              <Pressable
                onPress={() => router.navigate('/artworks' as never)}
                style={styles.secondaryButton}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryButtonText}>Return to gallery</Text>
              </Pressable>
            </View>
          ) : artwork ? (
            <>
              <View style={styles.breadcrumb}>
                <Text style={styles.breadcrumbText}>GALLERY</Text>
                <Ionicons
                  name="chevron-forward"
                  size={12}
                  color="#A09B91"
                />
                <Text style={styles.breadcrumbCurrent} numberOfLines={1}>
                  {artwork.category}
                </Text>
              </View>

              <View style={styles.hero}>
                {artwork.image ? (
                  <Image
                    source={{ uri: artwork.image }}
                    style={styles.artworkImage}
                    contentFit="contain"
                    transition={200}
                    accessibilityLabel={artwork.title}
                  />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons
                      name="image-outline"
                      size={54}
                      color="#B9AFA2"
                    />
                    <Text style={styles.placeholderText}>
                      Artwork image unavailable
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.details}>
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryText}>
                    {artwork.category}
                  </Text>
                </View>

                <Text style={styles.title}>{artwork.title}</Text>

                <Pressable
                  onPress={() => router.navigate('/artists' as never)}
                  style={styles.artistRow}
                  accessibilityRole="button"
                  accessibilityLabel="Browse our artists"
                >
                  <View style={styles.artistIcon}>
                    <Ionicons
                      name="person-outline"
                      size={17}
                      color="#BD6D4E"
                    />
                  </View>
                  <View style={styles.artistCopy}>
                    <Text style={styles.artistLabel}>CREATED BY</Text>
                    <Text style={styles.artistName}>
                      {artwork.artist || 'Independent artist'}
                    </Text>
                  </View>
                  <Ionicons
                    name="arrow-forward"
                    size={17}
                    color="#BD6D4E"
                  />
                </Pressable>

                <View style={styles.divider} />

                <Text style={styles.sectionLabel}>THE ARTWORK</Text>
                <Text style={styles.description}>
                  {artwork.description?.trim() ||
                    'A unique piece of art from our creative community. Explore the artist directory to discover more original work.'}
                </Text>

                <View style={styles.priceCard}>
                  <View style={styles.priceCopy}>
                    <Text style={styles.priceLabel}>ARTWORK PRICE</Text>
                    <Text style={styles.price}>{formatPrice(artwork.price)}</Text>
                    <Text style={styles.priceNote}>
                      Original art. A story worth keeping.
                    </Text>
                  </View>
                  <View style={styles.priceIcon}>
                    <Ionicons
                      name="heart-outline"
                      size={23}
                      color="#BD6D4E"
                    />
                  </View>
                </View>

                <Pressable
                  onPress={() => router.navigate('/artists' as never)}
                  style={styles.primaryButton}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryButtonText}>
                    Discover the artists
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={17}
                    color="#FFFFFF"
                  />
                </Pressable>

                <Pressable
                  onPress={() => router.navigate('/artworks' as never)}
                  style={styles.secondaryButton}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryButtonText}>
                    Explore more artwork
                  </Text>
                </Pressable>

                <View style={styles.storyCard}>
                  <Text style={styles.storyEyebrow}>ART WITH MEANING</Text>
                  <Text style={styles.storyTitle}>
                    Every piece carries a story.
                  </Text>
                  <Text style={styles.storyText}>
                    Artist-Wrld connects you with original work and the
                    independent African artists behind it.
                  </Text>
                </View>
              </View>
            </>
          ) : null}

          <View style={styles.footer}>
            <Text style={styles.footerBrand}>artist-wrld.</Text>
            <Text style={styles.footerText}>
              © 2026 Artist-Wrld. Made for the love of art.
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
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 118,
  },
  topBar: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingRight: 8,
  },
  backText: {
    marginLeft: 7,
    color: '#716E65',
    fontSize: 12,
    fontWeight: '600',
  },
  brandButton: {
    paddingVertical: 8,
    paddingLeft: 8,
  },
  brand: {
    color: '#292821',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 16,
  },
  breadcrumbText: {
    color: '#8A857A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  breadcrumbCurrent: {
    flexShrink: 1,
    color: '#BD6D4E',
    fontSize: 11,
    fontWeight: '600',
  },
  hero: {
    width: '100%',
    height: 340,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#F0EDE6',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  placeholderText: {
    color: '#858176',
    fontSize: 12,
  },
  details: {
    paddingTop: 25,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F8EDE7',
  },
  categoryText: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    marginTop: 15,
    color: '#292821',
    fontSize: 30,
    lineHeight: 37,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingVertical: 12,
  },
  artistIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8EDE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistCopy: {
    flex: 1,
    marginLeft: 11,
  },
  artistLabel: {
    color: '#8A857A',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  artistName: {
    marginTop: 4,
    color: '#292821',
    fontSize: 14,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#E9E5DD',
    marginVertical: 16,
  },
  sectionLabel: {
    color: '#8A857A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  description: {
    marginTop: 12,
    color: '#625F56',
    fontSize: 14,
    lineHeight: 24,
  },
  priceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 25,
    padding: 19,
    borderRadius: 16,
    backgroundColor: '#F1EEE7',
  },
  priceCopy: {
    flex: 1,
  },
  priceLabel: {
    color: '#858176',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  price: {
    marginTop: 7,
    color: '#BD6D4E',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  priceNote: {
    marginTop: 5,
    color: '#716E65',
    fontSize: 11,
  },
  priceIcon: {
    width: 45,
    height: 45,
    marginLeft: 10,
    borderRadius: 23,
    backgroundColor: '#FAF9F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    minHeight: 53,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 22,
    paddingHorizontal: 18,
    borderRadius: 13,
    backgroundColor: '#BD6D4E',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: '#E3DED5',
    borderRadius: 13,
    backgroundColor: '#FAF9F6',
  },
  secondaryButtonText: {
    color: '#514D44',
    fontSize: 12,
    fontWeight: '700',
  },
  stateContainer: {
    minHeight: 410,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  stateIcon: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 32,
    backgroundColor: '#F8EDE7',
  },
  stateTitle: {
    marginTop: 17,
    color: '#292821',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  stateText: {
    marginTop: 9,
    color: '#716E65',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
  },
  storyCard: {
    marginTop: 30,
    padding: 20,
    borderRadius: 16,
    backgroundColor: '#292821',
  },
  storyEyebrow: {
    color: '#D9A38C',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  storyTitle: {
    marginTop: 10,
    color: '#FFFFFF',
    fontSize: 19,
    lineHeight: 26,
    fontWeight: '800',
  },
  storyText: {
    marginTop: 8,
    color: '#D0CDC4',
    fontSize: 12,
    lineHeight: 20,
  },
  footer: {
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 12,
  },
  footerBrand: {
    color: '#292821',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  footerText: {
    marginTop: 7,
    color: '#8A857A',
    fontSize: 10,
    textAlign: 'center',
  },
});
