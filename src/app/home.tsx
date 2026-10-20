import { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import ProfileIsland from '@/components/profile-island';

const categories = [
  {
    name: 'Paintings',
    number: '01 / CANVAS',
    image: 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Photography',
    number: '02 / PERSPECTIVE',
    image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Abstract',
    number: '03 / EXPRESSION',
    image: 'https://images.unsplash.com/photo-1549490349-8643362247b5?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'Sculpture',
    number: '04 / FORM',
    image: 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=700&q=80',
  },
  {
    name: 'More',
    number: '05 / DISCOVER',
    image: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=700&q=80',
  },
];

type Artwork = {
  id: string;
  title: string;
  artist: string;
  category: string;
  price: number;
  image: string;
};

type ArtistProfile = {
  id: string;
  name: string;
  specialty: string;
  location: string;
  artworkCount: number;
  image: string | null;
  initials: string;
  background: string;
};

const normalizeCategory = (category: string) => {
  const value = category.trim().toLowerCase();

  if (value === 'painting' || value === 'paintings') return 'Paintings';
  if (value === 'photography') return 'Photography';
  if (value === 'abstract') return 'Abstract';
  if (value === 'sculpture') return 'Sculpture';

  return category;
};

const artistBackgrounds = ['#E8D8C3', '#D5E0C7', '#C9DCE8', '#E5D2D8', '#D8D5EA'];


const formatPrice = (price: number) =>
  `GH\u20B5 ${price.toLocaleString('en-GH')}`;

type NavSection = 'home' | 'about' | 'gallery' | 'artists';

const navigationItems = [
  { key: 'home', label: 'Home', icon: 'home-outline' },
  { key: 'about', label: 'About', icon: 'information-circle-outline' },
  { key: 'gallery', label: 'Gallery', icon: 'images-outline' },
  { key: 'artists', label: 'Artists', icon: 'people-outline' },
] as const;

export default function HomeScreen() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [artistProfiles, setArtistProfiles] = useState<ArtistProfile[]>([]);
  const [isLoadingHomeData, setIsLoadingHomeData] = useState(true);
  const [homeDataError, setHomeDataError] = useState('');
  const activeSection: NavSection = 'home';
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [sectionOffsets, setSectionOffsets] = useState<Record<NavSection, number>>({
    home: 0,
    about: 0,
    gallery: 0,
    artists: 0,
  });
  const pageScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    let isMounted = true;
    const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL || 'http://10.194.137.177:4000';

    async function loadHomepageData() {
      try {
        setIsLoadingHomeData(true);
        setHomeDataError('');

        const [artworkResponse, artistResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/api/artworks/public`),
          fetch(`${apiBaseUrl}/api/artists/public`),
        ]);

        if (!artworkResponse.ok || !artistResponse.ok) {
          throw new Error('The server could not load the artwork and artist listings.');
        }

        const artworkData = await artworkResponse.json();
        const artistData = await artistResponse.json();

        if (!Array.isArray(artworkData.artworks) || !Array.isArray(artistData.artists)) {
          throw new Error('The server returned an unexpected homepage response.');
        }

        if (!isMounted) return;

        setArtworks(
          artworkData.artworks.map((item: any) => ({
            id: String(item.id),
            title: String(item.title ?? 'Untitled artwork'),
            artist: String(item.artist ?? 'Independent artist'),
            category: normalizeCategory(String(item.category ?? 'More')),
            price: Number(item.price) || 0,
            image: typeof item.image === 'string' && item.image.length > 0
              ? item.image
              : categories.find((category) => category.name === normalizeCategory(String(item.category ?? 'More')))?.image
                ?? categories[categories.length - 1].image,
          }))
        );

        setArtistProfiles(
          artistData.artists.map((item: any, index: number) => {
            const name = String(item.name ?? 'Independent artist');

            return {
              id: String(item.id),
              name,
              specialty: String(item.specialty ?? 'Contemporary art'),
              location: String(item.location ?? ''),
              artworkCount: Number(item.artworkCount) || 0,
              image: typeof item.image === 'string' && item.image.length > 0
                ? item.image
                : null,
              initials: name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part: string) => part[0])
                .join('')
                .toUpperCase(),
              background: artistBackgrounds[index % artistBackgrounds.length],
            };
          })
        );
      } catch (error) {
        if (isMounted) {
          setHomeDataError(
            error instanceof Error
              ? error.message
              : 'Unable to connect to the Artist-Wrld server.'
          );
        }
      } finally {
        if (isMounted) setIsLoadingHomeData(false);
      }
    }

    loadHomepageData();

    return () => {
      isMounted = false;
    };
  }, []);

  const recordSectionOffset = (section: NavSection, y: number) => {
    setSectionOffsets((current) => ({ ...current, [section]: y }));
  };

  const router = useRouter();

  const navigateToSection = (section: NavSection) => {
    const routes: Record<NavSection, '/' | '/about' | '/artworks' | '/artists'> = {
      home: '/',
      about: '/about',
      gallery: '/artworks',
      artists: '/artists',
    };

    router.navigate(routes[section] as never);
  };
  const categoryCarouselRef = useRef<ScrollView>(null);
  const artworkCarouselRef = useRef<ScrollView>(null);
  const artistCarouselRef = useRef<ScrollView>(null);
  const categoryIndexRef = useRef(0);
  const artworkIndexRef = useRef(0);
  const artistIndexRef = useRef(0);
  const categoryCardWidth = 268;
  const artworkCardWidth = 268;
  const artistCardWidth = 300;

  const filteredArtworks = useMemo(() => {
    const query = search.trim().toLowerCase();

    return artworks.filter((artwork) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        normalizeCategory(artwork.category).trim().toLowerCase() ===
          normalizeCategory(selectedCategory).trim().toLowerCase();

      const matchesSearch =
        !query ||
        artwork.title.toLowerCase().includes(query) ||
        artwork.artist.toLowerCase().includes(query) ||
        artwork.category.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [artworks, search, selectedCategory]);

  useEffect(() => {
    categoryIndexRef.current = 0;
    categoryCarouselRef.current?.scrollTo({ x: 0, animated: false });

    const timer = setInterval(() => {
      categoryIndexRef.current =
        (categoryIndexRef.current + 1) % categories.length;

      categoryCarouselRef.current?.scrollTo({
        x: categoryIndexRef.current * (categoryCardWidth + 12),
        animated: true,
      });
    }, 3500);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    artworkIndexRef.current = 0;
    artworkCarouselRef.current?.scrollTo({ x: 0, animated: false });

    if (filteredArtworks.length < 2) {
      return;
    }

    const timer = setInterval(() => {
      artworkIndexRef.current =
        (artworkIndexRef.current + 1) % filteredArtworks.length;

      artworkCarouselRef.current?.scrollTo({
        x: artworkIndexRef.current * (artworkCardWidth + 12),
        animated: true,
      });
    }, 3500);

    return () => clearInterval(timer);
  }, [filteredArtworks, artworkCardWidth]);

  useEffect(() => {
    if (artistProfiles.length < 2) {
      return;
    }

    const timer = setInterval(() => {
      artistIndexRef.current =
        (artistIndexRef.current + 1) % artistProfiles.length;

      artistCarouselRef.current?.scrollTo({
        x: artistIndexRef.current * (artistCardWidth + 12),
        animated: true,
      });
    }, 4200);

    return () => clearInterval(timer);
  }, [artistProfiles.length, artistCardWidth]);

  function toggleFavorite(id: string) {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((favorite) => favorite !== id)
        : [...current, id],
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        ref={pageScrollRef}

        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.announcement}>
          <Text style={styles.announcementText}>
            DISCOVER ORIGINAL ART. SUPPORT INDEPENDENT ARTISTS.
          </Text>
        </View>

        <View style={styles.header}>
          <View style={styles.brandGroup}>
            <Text style={styles.brand}>
              artist-wrld<Text style={styles.brandDot}>.</Text>
            </Text>
            <Text style={styles.brandCaption}>ART. CULTURE. CONNECTION.</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>A CREATIVE HOME FOR ART LOVERS</Text>

          <Text style={styles.heroTitle}>
            Art that{' '}
            <Text style={styles.heroItalic}>moves</Text>
            {'\nyou.'}
          </Text>

          <Text style={styles.heroDescription}>
            Discover original artworks, meet extraordinary artists, and bring
            creativity into your world.
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              style={styles.primaryButton}
              onPress={() => router.navigate('/artworks' as never)}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>Explore the gallery</Text>
            </Pressable>

            <Pressable
              style={styles.secondaryButton}
              onPress={() => router.navigate('/artists' as never)}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryButtonText}>Meet Our Artist</Text>
            </Pressable>
          </View>

          <View style={styles.heroNote}>
            
            <Text style={styles.heroNoteText}>
              A creative home for artists and art lovers.
            </Text>
          </View>


          <Text style={styles.heroSideLabel}>CREATIVITY WITHOUT BORDERS</Text>
        </View>

        <View style={styles.trustStrip} nativeID="about" onLayout={(event) => recordSectionOffset("about", event.nativeEvent.layout.y)}>
          {[
            ['Discover', 'Unique original artworks'],
            ['Connect', 'Meet creative minds'],
            ['Support', 'Independent artists'],
            ['Collect', 'Pieces that inspire you'],
          ].map(([title, description]) => (
            <View style={styles.trustItem} key={title}>
              <Text style={styles.trustTitle}>{title}</Text>
              <Text style={styles.trustDescription}>{description}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Text style={styles.eyebrow}>FIND YOUR INSPIRATION</Text>
            <Text style={styles.sectionTitle}>Explore by category</Text>
            <Text style={styles.sectionDescription}>
              There is a story waiting in every form of art.
            </Text>
          </View>

          <ScrollView
            ref={categoryCarouselRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryCarousel}
            onScrollBeginDrag={() => {
              categoryIndexRef.current = Math.round(
                categoryIndexRef.current
              );
            }}
          >
            {categories.map((category) => (
              <Pressable
                key={category.name}
                style={styles.categoryCard}
                onPress={() => {
                  setSelectedCategory(category.name === 'More' ? 'All' : category.name);
                  setSearch('');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Explore ${category.name}`}
              >
                <Image
                  source={{ uri: category.image }}
                  style={styles.categoryImage}
                  contentFit="cover"
                  transition={200}
                />
                <View style={styles.categoryOverlay}>
                  <Text style={styles.categoryNumber}>{category.number}</Text>
                  <Text style={styles.categoryTitle}>
                    {category.name}
                  </Text>
                  <Text style={styles.categoryLink}>Explore collection</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section} nativeID="artworks" onLayout={(event) => recordSectionOffset("gallery", event.nativeEvent.layout.y)}>
          <View style={styles.sectionHeading}>
            <Text style={styles.eyebrow}>HANDPICKED FOR YOU</Text>
            <Text style={styles.sectionTitle}>
              Art worth discovering<Text style={styles.headingDot}>.</Text>
            </Text>
            <Text style={styles.sectionDescription}>
              Original works by independent artists.
            </Text>
          </View>

          <View style={styles.searchBox}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search art, artists, or styles"
              placeholderTextColor="#827D73"
              style={styles.searchInput}
              accessibilityLabel="Search artwork and artists"
              returnKeyType="search"
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')}>
                <Text style={styles.clearSearch}>Clear</Text>
              </Pressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryFilters}
          >
            {['All', ...categories.map((category) => category.name)].map(
              (category) => {
                const active = selectedCategory === category;

                return (
                  <Pressable
                    key={category}
                    onPress={() => setSelectedCategory(category)}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        active && styles.filterTextActive,
                      ]}
                    >
                      {category}
                    </Text>
                  </Pressable>
                );
              },
            )}
          </ScrollView>

          <View style={styles.resultsHeading}>
            <Text style={styles.resultsLabel}>SELECTED ARTWORK</Text>
            <Text style={styles.resultCount}>
              {filteredArtworks.length} works
            </Text>
          </View>

                    <ScrollView
            ref={artworkCarouselRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.artworkCarousel}
            onScrollBeginDrag={() => {
              artworkIndexRef.current = Math.round(
                (artworkIndexRef.current * (artworkCardWidth + 12)) /
                  (artworkCardWidth + 12),
              );
            }}
          >
            {filteredArtworks.map((artwork) => {
              const isFavorite = favorites.includes(artwork.id);

              return (
                <View key={artwork.id} style={styles.artworkCard}>
                  <View style={styles.artworkImageWrap}>
                    <Pressable
                    onPress={() => router.navigate(`/artworks/${encodeURIComponent(artwork.id)}` as never)}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${artwork.title}`}
                  >
                    <Image
                      source={{ uri: artwork.image }}
                      style={styles.artworkImage}
                      contentFit="cover"
                      transition={200}
                    />
                  </Pressable>

                    <Pressable
                      onPress={() => toggleFavorite(artwork.id)}
                      style={styles.favoriteButton}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isFavorite
                          ? 'Remove from favorites'
                          : 'Add to favorites'
                      }
                      accessibilityState={{ selected: isFavorite }}
                    >
                      <Text
                        style={[
                          styles.favoriteIcon,
                          isFavorite && styles.favoriteSelected,
                        ]}
                      >
                        {isFavorite ? '\u2665' : '\u2661'}
                      </Text>
                    </Pressable>

                    <View style={styles.artworkCategoryBadge}>
                      <Text style={styles.artworkCategoryText}>
                        {artwork.category}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.artworkDetails}>
                    <Pressable
                      onPress={() => router.navigate(`/artworks/${encodeURIComponent(artwork.id)}` as never)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.artworkTitle} numberOfLines={2}>
                        {artwork.title}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        const profile = artistProfiles.find(
                          (item) => item.name.toLowerCase() === artwork.artist.toLowerCase(),
                        );
                        if (profile) {
                          router.navigate(`/artists/${encodeURIComponent(profile.id)}` as never);
                        } else {
                          router.navigate('/artists' as never);
                        }
                      }}
                      accessibilityRole="button"
                    >
                      <Text style={styles.artistName}>By {artwork.artist}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => router.navigate(`/artworks/${encodeURIComponent(artwork.id)}` as never)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.artworkPrice}>
                        {formatPrice(artwork.price)}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {filteredArtworks.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {isLoadingHomeData
                  ? 'Loading artwork...'
                  : homeDataError
                    ? 'Unable to load artwork'
                    : 'No artwork found'}
              </Text>
              <Text style={styles.sectionDescription}>
                {isLoadingHomeData
                  ? 'Connecting to Artist-Wrld...'
                  : homeDataError
                    ? homeDataError
                    : 'Try another search or choose a different category.'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.section} nativeID="artists" onLayout={(event) => recordSectionOffset("artists", event.nativeEvent.layout.y)}>
          <View style={styles.sectionHeading}>
            <Text style={styles.eyebrow}>THE PEOPLE BEHIND THE ART</Text>
            <Text style={styles.sectionTitle}>Meet our artists</Text>
            <Text style={styles.sectionDescription}>
              Discover the creative minds and stories behind original works.
            </Text>
          </View>

                    <ScrollView
            ref={artistCarouselRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.artistCarousel}
          >
            {artistProfiles.map((artist) => (
              <Pressable
                style={styles.artistCard}
                key={artist.id}
                onPress={() => router.navigate(`/artists/${encodeURIComponent(artist.id)}` as never)}
                accessibilityRole="button"
                accessibilityLabel={`View ${artist.name}'s profile`}
              >
                <View
                  style={[
                    styles.artistPortrait,
                    { backgroundColor: artist.background },
                  ]}
                >
                  {artist.image ? (
                  <Image
                    source={{ uri: artist.image }}
                    style={styles.artistPortraitImage}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={styles.artistInitials}>{artist.initials}</Text>
                )}
                </View>
                <View style={styles.artistDetails}>
                  <Text style={styles.artistSpecialty}>
                    INDEPENDENT ARTIST
                  </Text>
                  <Text style={styles.artistCardName}>{artist.name}</Text>
                  <Text style={styles.artistBio}>{artist.specialty}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
                    
        </View>

        <View style={styles.joinBanner}>
          <Text style={styles.joinEyebrow}>YOUR NEXT CHAPTER STARTS HERE</Text>
          <Text style={styles.joinTitle}>
            Make room for something extraordinary.
          </Text>
          <Text style={styles.joinDescription}>
            Find the art you love. Share your creativity. Become part of a
            community that celebrates original work.
          </Text>
          <Pressable
            style={styles.joinButton}
            onPress={() => router.navigate('/artists' as never)}
            accessibilityRole="button"
          >
            <Text style={styles.joinButtonText}>Join the community</Text>
          </Pressable>
        </View>


      </ScrollView>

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
                  onPress={() => navigateToSection(item.key)}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  screen: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  announcement: {
    marginHorizontal: -18,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#292821',
    alignItems: 'center',
  },
  announcementText: {
    color: '#FFFDF9',
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 1,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 22,
  },
  brandGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  brand: {
    color: '#292821',
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -1.3,
  },
  brandDot: {
    color: '#BD6D4E',
  },
  brandCaption: {
    color: '#706C64',
    fontSize: 7,
    fontWeight: '700',
    letterSpacing: 0.8,
    flexShrink: 1,
    textAlign: 'right',
    marginBottom: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EEE7DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#173D2B',
    fontSize: 17,
    fontWeight: '700',
  },
  hero: {
    backgroundColor: '#F2EFE7',
    marginHorizontal: -18,
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 24,
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.7,
    lineHeight: 16,
    marginBottom: 10,
  },
  heroTitle: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 53,
    lineHeight: 59,
    letterSpacing: -2,
  },
  heroItalic: {
    color: '#BD6D4E',
    fontStyle: 'italic',
  },
  heroDescription: {
    color: '#625E55',
    fontSize: 14,
    lineHeight: 23,
    marginTop: 15,
    maxWidth: 340,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    marginTop: 22,
    width: '100%',
  },
  primaryButton: {
    backgroundColor: '#292821',
    borderRadius: 999,
    minHeight: 49,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  primaryButtonText: {
    color: '#FFFDF9',
    fontSize: 12,
    fontWeight: '600',
  },
  secondaryButton: {
    borderColor: '#C9C0B2',
    borderWidth: 1,
    borderRadius: 999,
    minHeight: 46,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  secondaryButtonText: {
    color: '#292821',
    fontSize: 12,
    fontWeight: '600',
  },
  heroNote: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 19,
    marginBottom: 21,
  },
  stars: {
    color: '#B88646',
    fontSize: 13,
    letterSpacing: 1,
  },
  heroNoteText: {
    color: '#706C64',
    fontSize: 10,
  },
  heroImageWrap: {
    position: 'relative',
    marginBottom: 15,
  },
  heroImage: {
    width: '100%',
    height: 285,
    borderRadius: 3,
    backgroundColor: '#E8D8C3',
  },
  floatingCard: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    gap: 8,
  },
  floatingMark: {
    width: 38,
    height: 38,
    backgroundColor: '#F2EFE7',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingMarkText: {
    color: '#BD6D4E',
    fontSize: 25,
  },
  floatingCopy: {
    flex: 1,
  },
  floatingTitle: {
    color: '#292821',
    fontSize: 12,
    fontWeight: '700',
  },
  floatingSubtitle: {
    color: '#706C64',
    fontSize: 10,
    marginTop: 4,
  },
  heroSideLabel: {
    color: '#706C64',
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 2,
    textAlign: 'right',
  },
  trustStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#FFFDF9',
    marginHorizontal: -18,
    paddingHorizontal: 18,
    paddingVertical: 19,
    borderBottomWidth: 1,
    borderBottomColor: '#E9E2D8',
    justifyContent: 'space-between',
  },
  trustItem: {
    width: '50%',
    paddingVertical: 10,
    paddingRight: 9,
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  trustTitle: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium_Italic',
    fontSize: 19,
    textAlign: 'center',
  },
  trustDescription: {
    color: '#706C64',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 4,
    textAlign: 'center',
  },
  section: {
    marginTop: 37,
  },
  sectionHeading: {
    marginBottom: 19,
  },
  sectionTitle: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: -0.7,
  },
  headingDot: {
    color: '#BD6D4E',
  },
  sectionDescription: {
    color: '#706C64',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 6,
  },
  categoryCarousel: {
    paddingRight: 18,
    gap: 12,
  },
  categoryCard: {
    width: 268,
    height: 220,
    backgroundColor: '#E8D8C3',
    overflow: 'hidden',
    position: 'relative',
  },
  categoryImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  categoryOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20, 19, 16, 0.30)',
    justifyContent: 'flex-end',
    padding: 11,
  },
  categoryNumber: {
    color: '#FFFDF9',
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 1,
  },
  categoryTitle: {
    color: '#FFFDF9',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 19,
    lineHeight: 25,
    marginTop: 6,
  },
  categoryLink: {
    color: '#FFFDF9',
    fontSize: 9,
    marginTop: 7,
  },
  searchBox: {
    minHeight: 49,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#E9E2D8',
    backgroundColor: '#FFFDF9',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 13,
  },
  searchInput: {
    flex: 1,
    color: '#292821',
    fontSize: 12,
    paddingVertical: 12,
  },
  clearSearch: {
    color: '#BD6D4E',
    fontSize: 11,
    fontWeight: '600',
    paddingLeft: 8,
  },
  categoryFilters: {
    gap: 8,
    paddingBottom: 22,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E9E2D8',
    backgroundColor: '#FFFDF9',
  },
  filterChipActive: {
    backgroundColor: '#292821',
    borderColor: '#292821',
  },
  filterText: {
    color: '#706C64',
    fontSize: 11,
    fontWeight: '500',
  },
  filterTextActive: {
    color: '#FFFDF9',
  },
  resultsHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  resultsLabel: {
    color: '#706C64',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  resultCount: {
    color: '#706C64',
    fontSize: 10,
  },
  artworkCarousel: {
    gap: 12,
    paddingRight: 18,
  },
  artworkGrid: {
    flexDirection: 'row',
  },
  artworkCard: {
    width: 268,
    overflow: 'hidden',
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E9E2D8',
  },
  artworkImageWrap: {
    height: 175,
    position: 'relative',
    backgroundColor: '#EEE7DC',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  favoriteButton: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 33,
    height: 33,
    borderRadius: 17,
    backgroundColor: '#FFFDF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteIcon: {
    color: '#292821',
    fontSize: 22,
  },
  favoriteSelected: {
    color: '#BD514F',
  },
  artworkCategoryBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  artworkCategoryText: {
    color: '#292821',
    fontSize: 8,
    fontWeight: '600',
  },
  artworkDetails: {
    padding: 10,
  },
  artworkTitle: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  artistName: {
    color: '#706C64',
    fontSize: 10,
    marginTop: 5,
  },
  artworkPrice: {
    color: '#292821',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  emptyTitle: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 21,
    marginBottom: 6,
  },
  artistCarousel: {
    gap: 12,
    paddingRight: 18,
  },
  artistList: {
    gap: 12,
  },
  artistCard: {
    width: 300,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E9E2D8',
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  artistPortrait: {
    width: 70,
    height: 78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistPortraitImage: {
    width: '100%',
    height: '100%',
  },
  artistInitials: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 23,
  },
  artistDetails: {
    flex: 1,
  },
  artistSpecialty: {
    color: '#BD6D4E',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
  },
  artistCardName: {
    color: '#292821',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 17,
    marginTop: 6,
  },
  artistBio: {
    color: '#706C64',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  sampleNote: {
    color: '#827D73',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 12,
  },
  joinBanner: {
    backgroundColor: '#C76C4C',
    marginHorizontal: -18,
    marginTop: 38,
    paddingHorizontal: 23,
    paddingVertical: 32,
    alignItems: 'center',
  },
  joinEyebrow: {
    color: '#FFF3E9',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.7,
    lineHeight: 16,
    textAlign: 'center',
    marginBottom: 12,
  },
  joinTitle: {
    color: '#FFFDF9',
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 34,
    lineHeight: 42,
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  joinDescription: {
    color: '#FFF3E9',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 13,
    textAlign: 'center',
    maxWidth: 340,
  },
  joinButton: {
    alignSelf: 'center',
    backgroundColor: '#292821',
    paddingHorizontal: 17,
    minHeight: 46,
    justifyContent: 'center',
    marginTop: 20,
    borderRadius: 999,
  },
  joinButtonText: {
    color: '#FFFDF9',
    fontSize: 11,
    fontWeight: '600',
  },
  footer: {
    backgroundColor: '#292821',
    marginHorizontal: -18,
    paddingHorizontal: 22,
    paddingTop: 29,
    paddingBottom: 25,
  },
  footerBrand: {
    color: '#FFFDF9',
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -1,
  },
  footerDescription: {
    color: '#D2CBBF',
    fontSize: 11,
    lineHeight: 19,
    marginTop: 10,
    maxWidth: 300,
  },
  footerDivider: {
    height: 1,
    backgroundColor: '#514E44',
    marginTop: 23,
    marginBottom: 17,
  },
  footerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    alignSelf: 'stretch',
    gap: 12,
    marginTop: 9,
  },
  footerCaption: {
    color: '#D2CBBF',
    fontSize: 7,
    fontWeight: '600',
    letterSpacing: 1.2,
    flexShrink: 1,
    textAlign: 'left',
  },
  footerCopyright: {
    color: '#BDB6AA',
    fontSize: 8,
    flex: 1,
    flexShrink: 1,
    marginTop: 0,
    textAlign: 'right',
  },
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










