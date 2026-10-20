import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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

type SortOption = 'featured' | 'price-low' | 'price-high' | 'title';

const categories = [
  'All',
  'Paintings',
  'Photography',
  'Abstract',
  'Sculpture',
  'More',
];

function formatPrice(price: number) {
  return `GH\u20B5 ${Number(price).toLocaleString('en-GH', {
    maximumFractionDigits: 2,
  })}`;
}

export default function ArtworksScreen() {
  const router = useRouter();

  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortOption, setSortOption] = useState<SortOption>('featured');

  const loadArtworks = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/artworks/public`);

      if (!response.ok) {
        throw new Error('Unable to load the gallery right now.');
      }

      const data = await response.json();

      if (!Array.isArray(data.artworks)) {
        throw new Error('The gallery returned an unexpected response.');
      }

      setError('');
      setArtworks(
        data.artworks.map((item: Artwork) => ({
          ...item,
          price: Number(item.price),
        })),
      );
    } catch {
      setError(
        'We could not connect to the gallery. Check your connection and try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadArtworks();
  }, [loadArtworks]);

  const filteredArtworks = useMemo(() => {
    const query = search.trim().toLowerCase();

    const result = artworks.filter((artwork) => {
      const matchesSearch =
        !query ||
        artwork.title.toLowerCase().includes(query) ||
        (artwork.artist ?? '').toLowerCase().includes(query) ||
        artwork.category.toLowerCase().includes(query);

      const matchesCategory =
        selectedCategory === 'All' ||
        (selectedCategory === 'More'
          ? !categories
              .filter((category) => category !== 'All' && category !== 'More')
              .some(
                (category) =>
                  category.toLowerCase() === artwork.category.toLowerCase(),
              )
          : artwork.category.toLowerCase() ===
            selectedCategory.toLowerCase());

      return matchesSearch && matchesCategory;
    });

    switch (sortOption) {
      case 'price-low':
        return result.sort((a, b) => a.price - b.price);
      case 'price-high':
        return result.sort((a, b) => b.price - a.price);
      case 'title':
        return result.sort((a, b) => a.title.localeCompare(b.title));
      default:
        return result;
    }
  }, [artworks, search, selectedCategory, sortOption]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.page}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topLine}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go to home"
              onPress={() => router.navigate('/home')}
              style={styles.brandButton}
            >
              <Text style={styles.brand}>artist-wrld.</Text>
            </Pressable>
            <View style={styles.topBadge}>
              <View style={styles.badgeDot} />
              <Text style={styles.badgeText}>THE COLLECTION</Text>
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>ART, WITH A STORY</Text>
            <Text style={styles.heading}>
              Find art that{'\n'}
              <Text style={styles.headingAccent}>moves you.</Text>
            </Text>
            <Text style={styles.intro}>
              Explore original works from independent African artists. Every
              piece has a story; find the one that speaks to you.
            </Text>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={20} color="#858176" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search artwork, artist, category..."
              placeholderTextColor="#A09B91"
              style={styles.searchInput}
              returnKeyType="search"
              accessibilityLabel="Search artwork"
            />
            {search.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setSearch('')}
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={19} color="#858176" />
              </Pressable>
            )}
          </View>

          <View style={styles.sectionHeadingRow}>
            <View>
              <Text style={styles.sectionEyebrow}>MADE TO BE DISCOVERED</Text>
              <Text style={styles.sectionTitle}>Explore the art</Text>
            </View>
            <Text style={styles.resultCount}>
              {loading ? '\u2026' : `${filteredArtworks.length} works`}
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryList}
          >
            {categories.map((category) => {
              const active = selectedCategory === category;

              return (
                <Pressable
                  key={category}
                  onPress={() => setSelectedCategory(category)}
                  style={[
                    styles.categoryChip,
                    active && styles.categoryChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      active && styles.categoryTextActive,
                    ]}
                  >
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.sortRow}>
            <Text style={styles.sortLabel}>SORT BY</Text>
            <View style={styles.sortButtons}>
              {(
                [
                  ['featured', 'Featured'],
                  ['price-low', 'Price \u2191'],
                  ['price-high', 'Price \u2193'],
                ] as const
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  onPress={() => setSortOption(value)}
                  style={[
                    styles.sortButton,
                    sortOption === value && styles.sortButtonActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.sortButtonText,
                      sortOption === value && styles.sortButtonTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {loading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator size="large" color="#BD6D4E" />
              <Text style={styles.stateTitle}>Gathering beautiful things</Text>
              <Text style={styles.stateText}>
                The latest artwork is on its way.
              </Text>
            </View>
          ) : error ? (
            <View style={styles.stateBox}>
              <View style={styles.stateIcon}>
                <Ionicons
                  name="cloud-offline-outline"
                  size={27}
                  color="#BD6D4E"
                />
              </View>
              <Text style={styles.stateTitle}>The gallery is taking a break</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable
                onPress={() => {
                  setLoading(true);
                  setError('');
                  void loadArtworks();
                }}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Try again</Text>
              </Pressable>
            </View>
          ) : filteredArtworks.length === 0 ? (
            <View style={styles.stateBox}>
              <View style={styles.stateIcon}>
                <Ionicons
                  name="images-outline"
                  size={27}
                  color="#BD6D4E"
                />
              </View>
              <Text style={styles.stateTitle}>Nothing here just yet</Text>
              <Text style={styles.stateText}>
                {artworks.length === 0
                  ? 'Published artwork will appear here when artists share their work.'
                  : 'Try another search or category to discover more art.'}
              </Text>
              {(search || selectedCategory !== 'All') && (
                <Pressable
                  onPress={() => {
                    setSearch('');
                    setSelectedCategory('All');
                  }}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.artworkGrid}>
              {filteredArtworks.map((artwork) => (
                <Pressable
                  key={artwork.id}
                  style={styles.artworkCard}
                  onPress={() =>
                    router.navigate(
                      `/artworks/${encodeURIComponent(artwork.id)}` as never,
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`View ${artwork.title} by ${artwork.artist ?? 'artist'}`}
                >
                  <View style={styles.artworkImageWrap}>
                    {artwork.image ? (
                      <Image
                        source={{ uri: artwork.image }}
                        style={styles.artworkImage}
                        contentFit="cover"
                        transition={180}
                      />
                    ) : (
                      <View style={styles.imagePlaceholder}>
                        <Ionicons
                          name="image-outline"
                          size={30}
                          color="#B8AFA2"
                        />
                        <Text style={styles.placeholderText}>Original art</Text>
                      </View>
                    )}
                    <View style={styles.imageCategory}>
                      <Text style={styles.imageCategoryText}>
                        {artwork.category}
                      </Text>
                    </View>
                    <View style={styles.viewArtworkIcon}>
                      <Ionicons
                        name="arrow-up-outline"
                        size={16}
                        color="#292821"
                      />
                    </View>
                  </View>

                  <View style={styles.artworkInfo}>
                    <Text style={styles.artworkTitle} numberOfLines={2}>
                      {artwork.title}
                    </Text>
                    <Text style={styles.artistName} numberOfLines={1}>
                      By {artwork.artist || 'Independent artist'}
                    </Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.artworkPrice}>
                        {formatPrice(artwork.price)}
                      </Text>
                      <Ionicons
                        name="arrow-forward"
                        size={15}
                        color="#BD6D4E"
                      />
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.communityCard}>
            <Text style={styles.communityEyebrow}>ART WITH MEANING</Text>
            <Text style={styles.communityTitle}>
              A little more beauty,{'\n'}
              <Text style={styles.headingAccent}>a lot more connection.</Text>
            </Text>
            <Text style={styles.communityText}>
              Discover the people and stories behind the work. Support
              independent creativity, one original piece at a time.
            </Text>
            <Pressable
              onPress={() => router.navigate('/artists' as never)}
              style={styles.communityButton}
            >
              <Text style={styles.communityButtonText}>Meet our artists</Text>
              <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
            </Pressable>
          </View>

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
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 24,
  },
  topLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 29,
  },
  brandButton: {
    paddingVertical: 4,
  },
  brand: {
    color: '#292821',
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -1.1,
  },
  topBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E9E2D8',
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#BD6D4E',
  },
  badgeText: {
    color: '#716E65',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  hero: {
    marginBottom: 25,
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 12,
  },
  heading: {
    color: '#292821',
    fontSize: 42,
    lineHeight: 47,
    fontWeight: '700',
    letterSpacing: -1.8,
  },
  headingAccent: {
    color: '#BD6D4E',
    fontStyle: 'italic',
  },
  intro: {
    marginTop: 14,
    color: '#716E65',
    fontSize: 14,
    lineHeight: 22,
    maxWidth: 360,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 51,
    paddingHorizontal: 15,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E9E6DE',
    marginBottom: 30,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    color: '#292821',
    fontSize: 12,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 17,
  },
  sectionEyebrow: {
    color: '#A09A8F',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  sectionTitle: {
    color: '#292821',
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  resultCount: {
    color: '#858176',
    fontSize: 11,
    paddingBottom: 4,
  },
  categoryList: {
    gap: 8,
    paddingBottom: 18,
  },
  categoryChip: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 24,
    backgroundColor: '#F0EEE8',
    borderWidth: 1,
    borderColor: '#F0EEE8',
  },
  categoryChipActive: {
    backgroundColor: '#BD6D4E',
    borderColor: '#BD6D4E',
  },
  categoryText: {
    color: '#716E65',
    fontSize: 11,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sortLabel: {
    color: '#A09A8F',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  sortButtons: {
    flexDirection: 'row',
    gap: 5,
  },
  sortButton: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#F0EEE8',
  },
  sortButtonActive: {
    backgroundColor: '#F8EDE7',
  },
  sortButtonText: {
    color: '#716E65',
    fontSize: 10,
    fontWeight: '500',
  },
  sortButtonTextActive: {
    color: '#BD6D4E',
    fontWeight: '700',
  },
  artworkGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 18,
  },
  artworkCard: {
    width: '48.2%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#EEEAE2',
  },
  artworkImageWrap: {
    height: 165,
    position: 'relative',
    backgroundColor: '#F0EEE8',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F0EEE8',
  },
  placeholderText: {
    color: '#A09A8F',
    fontSize: 10,
  },
  imageCategory: {
    position: 'absolute',
    left: 8,
    top: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  imageCategoryText: {
    color: '#716E65',
    fontSize: 9,
    fontWeight: '600',
  },
  viewArtworkIcon: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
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
    lineHeight: 17,
    fontWeight: '700',
  },
  artistName: {
    marginTop: 4,
    color: '#858176',
    fontSize: 10,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#F0EEE8',
  },
  artworkPrice: {
    color: '#BD6D4E',
    fontSize: 12,
    fontWeight: '700',
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 45,
    marginTop: 3,
    marginBottom: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#EEEAE2',
  },
  stateIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F8EDE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  stateTitle: {
    marginTop: 12,
    color: '#292821',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    marginTop: 7,
    color: '#858176',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 17,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
    backgroundColor: '#BD6D4E',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  communityCard: {
    marginTop: 34,
    padding: 22,
    borderRadius: 19,
    backgroundColor: '#F0EEE8',
  },
  communityEyebrow: {
    color: '#BD6D4E',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 11,
  },
  communityTitle: {
    color: '#292821',
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  communityText: {
    color: '#716E65',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 12,
  },
  communityButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 25,
    backgroundColor: '#292821',
  },
  communityButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 12,
  },
  footerBrand: {
    color: '#292821',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  footerText: {
    marginTop: 7,
    color: '#858176',
    fontSize: 10,
    textAlign: 'center',
  },
});
