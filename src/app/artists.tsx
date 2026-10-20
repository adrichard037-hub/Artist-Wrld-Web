import { useEffect, useMemo, useState } from 'react';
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

const artistBackgrounds = [
  '#E8D8C3',
  '#D5E0C7',
  '#C9DCE8',
  '#E5D2D8',
  '#D8D5EA',
];

type Artist = {
  id: string;
  slug: string;
  name: string;
  bio: string;
  location: string;
  specialty: string;
  artworkCount: number;
  image: string | null;
  initials: string;
  background: string;
};

function mapArtist(item: any, index: number): Artist {
  const name = String(item.name ?? 'Independent artist');

  return {
    id: String(item.id),
    slug: String(item.slug ?? item.id),
    name,
    bio: String(item.bio ?? ''),
    location: String(item.location ?? ''),
    specialty: String(item.specialty ?? 'Contemporary art'),
    artworkCount: Number(item.artworkCount) || 0,
    image:
      typeof item.image === 'string' && item.image.trim()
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
}

export default function ArtistsScreen() {
  const router = useRouter();
  const [artists, setArtists] = useState<Artist[]>([]);
  const [search, setSearch] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadArtists() {
      try {
        setIsLoading(true);
        setErrorMessage('');

        const response = await fetch(`${API_BASE_URL}/api/artists/public`);

        if (!response.ok) {
          throw new Error('We could not load the artist directory.');
        }

        const data = await response.json();

        if (!Array.isArray(data.artists)) {
          throw new Error('The server returned an unexpected artist listing.');
        }

        if (isMounted) {
          setArtists(data.artists.map(mapArtist));
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Unable to connect to Artist-Wrld.',
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadArtists();

    return () => {
      isMounted = false;
    };
  }, []);

  const specialties = useMemo(() => {
    const values = new Set<string>();

    artists.forEach((artist) => {
      artist.specialty
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
        .forEach((value) => values.add(value));
    });

    return ['All', ...Array.from(values).sort()];
  }, [artists]);

  const filteredArtists = useMemo(() => {
    const query = search.trim().toLowerCase();

    return artists.filter((artist) => {
      const matchesSearch =
        !query ||
        artist.name.toLowerCase().includes(query) ||
        artist.specialty.toLowerCase().includes(query) ||
        artist.location.toLowerCase().includes(query) ||
        artist.bio.toLowerCase().includes(query);

      const matchesSpecialty =
        selectedSpecialty === 'All' ||
        artist.specialty
          .split(',')
          .map((value) => value.trim().toLowerCase())
          .includes(selectedSpecialty.toLowerCase());

      return matchesSearch && matchesSpecialty;
    });
  }, [artists, search, selectedSpecialty]);

  const openArtist = (slug: string) => {
    router.navigate(`/artists/${encodeURIComponent(slug)}` as never);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.page}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.navigate('/' as never)}
              style={styles.brandButton}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <Text style={styles.brand}>artist-wrld.</Text>
            </Pressable>

            <View style={styles.directoryTag}>
              <View style={styles.tagDot} />
              <Text style={styles.directoryTagText}>THE COMMUNITY</Text>
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>MEET THE CREATORS</Text>
            <Text style={styles.heading}>
              The people{'\n'}behind the{' '}
              <Text style={styles.headingAccent}>art.</Text>
            </Text>
            <Text style={styles.intro}>
              Discover independent artists, explore their creative worlds, and
              find the stories behind the work.
            </Text>

            <View style={styles.artistCountRow}>
              <Ionicons name="people-outline" size={17} color="#BD6D4E" />
              <Text style={styles.artistCount}>
                {artists.length} {artists.length === 1 ? 'artist' : 'artists'}{' '}
                in our directory
              </Text>
            </View>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={19} color="#858176" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search artists, styles, locations..."
              placeholderTextColor="#969187"
              style={styles.searchInput}
              returnKeyType="search"
              accessibilityLabel="Search artists"
            />
            {search.length > 0 && (
              <Pressable
                onPress={() => setSearch('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={19} color="#858176" />
              </Pressable>
            )}
          </View>

          {specialties.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {specialties.map((specialty) => {
                const active = selectedSpecialty === specialty;

                return (
                  <Pressable
                    key={specialty}
                    onPress={() => setSelectedSpecialty(specialty)}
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
                      {specialty}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>CREATIVE MINDS</Text>
              <Text style={styles.sectionTitle}>Meet our artists</Text>
            </View>
            {!isLoading && (
              <Text style={styles.resultsCount}>
                {filteredArtists.length} found
              </Text>
            )}
          </View>

          {isLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#BD6D4E" />
              <Text style={styles.stateTitle}>Finding our artists...</Text>
              <Text style={styles.stateText}>
                Bringing creative stories together.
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
              <Text style={styles.stateTitle}>Artists are unavailable</Text>
              <Text style={styles.stateText}>{errorMessage}</Text>
              <Pressable
                onPress={() => {
                  setIsLoading(true);
                  setErrorMessage('');
                  fetch(`${API_BASE_URL}/api/artists/public`)
                    .then(async (response) => {
                      if (!response.ok) {
                        throw new Error('Unable to load artists. Please try again.');
                      }
                      return response.json();
                    })
                    .then((data) => {
                      if (!Array.isArray(data.artists)) {
                        throw new Error('Unexpected artist listing received.');
                      }
                      setArtists(data.artists.map(mapArtist));
                    })
                    .catch((error) => {
                      setErrorMessage(
                        error instanceof Error
                          ? error.message
                          : 'Unable to connect to Artist-Wrld.',
                      );
                    })
                    .finally(() => setIsLoading(false));
                }}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Try again</Text>
              </Pressable>
            </View>
          ) : filteredArtists.length === 0 ? (
            <View style={styles.stateCard}>
              <View style={styles.stateIcon}>
                <Ionicons
                  name="search-outline"
                  size={27}
                  color="#BD6D4E"
                />
              </View>
              <Text style={styles.stateTitle}>No artists found</Text>
              <Text style={styles.stateText}>
                Try another name, location, or creative specialty.
              </Text>
              <Pressable
                onPress={() => {
                  setSearch('');
                  setSelectedSpecialty('All');
                }}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Clear filters</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.artistGrid}>
              {filteredArtists.map((artist) => (
                <Pressable
                  key={artist.id}
                  style={styles.artistCard}
                  onPress={() => openArtist(artist.slug)}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${artist.name}'s profile`}
                >
                  <View
                    style={[
                      styles.artistImageWrap,
                      { backgroundColor: artist.background },
                    ]}
                  >
                    {artist.image ? (
                      <Image
                        source={{ uri: artist.image }}
                        style={styles.artistImage}
                        contentFit="cover"
                        transition={180}
                      />
                    ) : (
                      <View style={styles.initialsWrap}>
                        <Text style={styles.initials}>{artist.initials}</Text>
                        <Ionicons
                          name="color-palette-outline"
                          size={19}
                          color="#8D6D5C"
                          style={styles.paletteIcon}
                        />
                      </View>
                    )}

                    <View style={styles.artistImageBadge}>
                      <Ionicons
                        name="arrow-up-outline"
                        size={15}
                        color="#292821"
                      />
                    </View>
                  </View>

                  <View style={styles.artistInfo}>
                    <Text style={styles.artistName} numberOfLines={2}>
                      {artist.name}
                    </Text>

                    <Text style={styles.artistSpecialty} numberOfLines={2}>
                      {artist.specialty}
                    </Text>

                    {artist.location.length > 0 && (
                      <View style={styles.locationRow}>
                        <Ionicons
                          name="location-outline"
                          size={13}
                          color="#858176"
                        />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {artist.location}
                        </Text>
                      </View>
                    )}

                    <View style={styles.artistCardFooter}>
                      <Text style={styles.artworkCount}>
                        {artist.artworkCount}{' '}
                        {artist.artworkCount === 1 ? 'artwork' : 'artworks'}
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

          <View style={styles.inviteCard}>
            <View style={styles.inviteIcon}>
              <Ionicons
                name="color-palette-outline"
                size={24}
                color="#BD6D4E"
              />
            </View>
            <Text style={styles.inviteEyebrow}>YOUR STORY MATTERS</Text>
            <Text style={styles.inviteTitle}>
              Make room for{'\n'}your creativity.
            </Text>
            <Text style={styles.inviteText}>
              Artist-Wrld is a place for artists to share their work and
              connect with people who appreciate it.
            </Text>
            <Pressable
              onPress={() => router.navigate('/register' as never)}
              style={styles.inviteButton}
            >
              <Text style={styles.inviteButtonText}>Join our community</Text>
              <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerBrand}>artist-wrld.</Text>
            <Text style={styles.footerText}>
              Art, culture & connection.
            </Text>
            <Text style={styles.copyright}>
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
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 31,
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
  directoryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E9E3D9',
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  tagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#BD6D4E',
  },
  directoryTagText: {
    color: '#716E65',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  hero: {
    marginBottom: 24,
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 12,
  },
  heading: {
    color: '#292821',
    fontSize: 43,
    lineHeight: 47,
    fontWeight: '800',
    letterSpacing: -1.9,
  },
  headingAccent: {
    color: '#BD6D4E',
    fontStyle: 'italic',
  },
  intro: {
    color: '#716E65',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 14,
    maxWidth: 330,
  },
  artistCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 17,
  },
  artistCount: {
    color: '#716E65',
    fontSize: 12,
    fontWeight: '600',
  },
  searchBox: {
    minHeight: 51,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E9E6DE',
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    marginBottom: 15,
  },
  searchInput: {
    flex: 1,
    color: '#292821',
    fontSize: 12,
    paddingVertical: 12,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 23,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: '#E9E6DE',
    backgroundColor: '#FFFFFF',
    borderRadius: 25,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  filterChipActive: {
    backgroundColor: '#F8EDE7',
    borderColor: '#E8CBBE',
  },
  filterText: {
    color: '#716E65',
    fontSize: 11,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#BD6D4E',
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 5,
    marginBottom: 17,
  },
  sectionEyebrow: {
    color: '#BD6D4E',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.7,
    marginBottom: 6,
  },
  sectionTitle: {
    color: '#292821',
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  resultsCount: {
    color: '#858176',
    fontSize: 11,
    marginBottom: 5,
  },
  artistGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 17,
  },
  artistCard: {
    width: '48.2%',
    overflow: 'hidden',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E9E6DE',
    backgroundColor: '#FFFFFF',
  },
  artistImageWrap: {
    height: 154,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  artistImage: {
    width: '100%',
    height: '100%',
  },
  initialsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  initials: {
    color: '#655344',
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  paletteIcon: {
    position: 'absolute',
    right: 12,
    bottom: 11,
  },
  artistImageBadge: {
    position: 'absolute',
    right: 9,
    top: 9,
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistInfo: {
    paddingHorizontal: 11,
    paddingTop: 12,
    paddingBottom: 11,
  },
  artistName: {
    color: '#292821',
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '800',
    minHeight: 35,
  },
  artistSpecialty: {
    color: '#BD6D4E',
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '700',
    marginTop: 4,
    minHeight: 30,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 7,
  },
  locationText: {
    flex: 1,
    color: '#858176',
    fontSize: 10,
  },
  artistCardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F0EEE8',
    marginTop: 11,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  artworkCount: {
    color: '#716E65',
    fontSize: 10,
    fontWeight: '600',
  },
  stateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E6DE',
    borderRadius: 18,
    paddingHorizontal: 22,
    paddingVertical: 32,
    marginBottom: 24,
  },
  stateIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F8EDE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  stateTitle: {
    color: '#292821',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 12,
  },
  stateText: {
    color: '#716E65',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 7,
  },
  retryButton: {
    backgroundColor: '#F8EDE7',
    borderRadius: 25,
    paddingHorizontal: 19,
    paddingVertical: 11,
    marginTop: 17,
  },
  retryButtonText: {
    color: '#BD6D4E',
    fontSize: 12,
    fontWeight: '800',
  },
  inviteCard: {
    marginTop: 31,
    padding: 22,
    borderRadius: 21,
    backgroundColor: '#F1E9DE',
  },
  inviteIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginBottom: 17,
  },
  inviteEyebrow: {
    color: '#BD6D4E',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  inviteTitle: {
    color: '#292821',
    fontSize: 29,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.9,
    marginTop: 8,
  },
  inviteText: {
    color: '#716E65',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 10,
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#BD6D4E',
    borderRadius: 28,
    paddingHorizontal: 17,
    paddingVertical: 12,
    marginTop: 19,
  },
  inviteButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 31,
    paddingBottom: 8,
  },
  footerBrand: {
    color: '#292821',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  footerText: {
    color: '#716E65',
    fontSize: 11,
    marginTop: 5,
  },
  copyright: {
    color: '#858176',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 17,
  },
});
