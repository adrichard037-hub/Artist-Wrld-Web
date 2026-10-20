import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomNavigation from '@/components/bottom-navigation';

const values = [
  {
    icon: 'color-palette-outline' as const,
    title: 'Champion artists',
    description:
      'Give independent artists a place to share their work and reach people who appreciate it.',
  },
  {
    icon: 'heart-outline' as const,
    title: 'Celebrate expression',
    description:
      'Make room for different perspectives, creative voices, and the stories behind every artwork.',
  },
  {
    icon: 'people-outline' as const,
    title: 'Build connections',
    description:
      'Bring artists and art lovers together through creativity, culture, and shared inspiration.',
  },
];

export default function AboutScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.eyebrowRow}>
          <View style={styles.eyebrowLine} />
          <Text style={styles.eyebrow}>OUR STORY · OUR PURPOSE</Text>
        </View>

        <Text style={styles.heroTitle}>
          Art brings us{'\n'}
          <Text style={styles.heroItalic}>together.</Text>
        </Text>

        <Text style={styles.heroDescription}>
          A creative home where independent artists share their work,
          collectors discover meaningful art, and creativity finds its audience.
        </Text>

        <View style={styles.heroAccent}>
          <View style={styles.accentDot} />
          <Text style={styles.accentText}>A home for creativity and connection</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionEyebrow}>WHY ARTIST-WRLD</Text>
          <Text style={styles.sectionTitle}>More than a gallery.</Text>
          <Text style={styles.bodyText}>
            Artist-Wrld is a space built around the people and stories behind
            art. We bring independent artists and art lovers together through
            creativity, culture, and expression.
          </Text>
          <Text style={styles.bodyText}>
            From paintings and photography to abstract pieces and sculpture,
            every work offers a different perspective and an opportunity to
            connect with something meaningful.
          </Text>

          <View style={styles.categoryRow}>
            {['Paintings', 'Photography', 'Abstract', 'Sculpture'].map(
              (category) => (
                <View key={category} style={styles.categoryChip}>
                  <Text style={styles.categoryText}>{category}</Text>
                </View>
              ),
            )}
          </View>
        </View>

        <View style={styles.valuesSection}>
          <Text style={styles.sectionEyebrow}>WHAT MATTERS TO US</Text>
          <Text style={styles.sectionTitle}>Creativity with purpose.</Text>

          {values.map((value, index) => (
            <View key={value.title} style={styles.valueCard}>
              <View style={styles.valueIcon}>
                <Ionicons name={value.icon} size={22} color="#BD6D4E" />
              </View>
              <View style={styles.valueCopy}>
                <Text style={styles.valueNumber}>
                  {String(index + 1).padStart(2, '0')}
                </Text>
                <Text style={styles.valueTitle}>{value.title}</Text>
                <Text style={styles.valueDescription}>
                  {value.description}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.communitySection}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1200&q=85',
            }}
            style={styles.communityImage}
            contentFit="cover"
            transition={250}
            accessibilityLabel="Colourful artwork in an art gallery"
          />

          <View style={styles.communityCopy}>
            <Text style={styles.sectionEyebrow}>OUR CREATIVE COMMUNITY</Text>
            <Text style={styles.communityTitle}>
              Every artist has a story. Every artwork has a feeling.
            </Text>
            <Text style={styles.bodyText}>
              Discover the people behind the work, explore new perspectives,
              and find pieces that speak to you.
            </Text>

            <Pressable
              style={styles.textLink}
              onPress={() => router.navigate('/artists' as never)}
              accessibilityRole="button"
            >
              <Text style={styles.textLinkLabel}>Meet our artists</Text>
              <Ionicons name="arrow-forward" size={17} color="#BD6D4E" />
            </Pressable>

            <Pressable
              style={styles.textLink}
              onPress={() => router.navigate('/artworks' as never)}
              accessibilityRole="button"
            >
              <Text style={styles.textLinkLabel}>Explore the gallery</Text>
              <Ionicons name="arrow-forward" size={17} color="#BD6D4E" />
            </Pressable>
          </View>
        </View>

        <View style={styles.ctaCard}>
          <View style={styles.ctaDecoration}>
            <Ionicons name="sparkles-outline" size={25} color="#BD6D4E" />
          </View>
          <Text style={styles.ctaTitle}>Creativity deserves a community.</Text>
          <Text style={styles.ctaDescription}>
            Find your place in a growing world of artists, collectors, and
            people who love art.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.navigate('/register' as never)}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Join Artist-Wrld</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 23,
    paddingTop: 23,
    paddingBottom: 25,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 20,
  },
  eyebrowLine: {
    width: 25,
    height: 1,
    backgroundColor: '#BD6D4E',
  },
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.7,
  },
  heroTitle: {
    color: '#292821',
    fontSize: 43,
    lineHeight: 49,
    fontWeight: '600',
    letterSpacing: -1.8,
  },
  heroItalic: {
    color: '#BD6D4E',
    fontStyle: 'italic',
    fontWeight: '500',
  },
  heroDescription: {
    marginTop: 17,
    color: '#716E65',
    fontSize: 14,
    lineHeight: 23,
  },
  heroAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 22,
    marginBottom: 39,
  },
  accentDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#BD6D4E',
  },
  accentText: {
    color: '#858176',
    fontSize: 11,
  },
  section: {
    marginBottom: 40,
  },
  sectionEyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  sectionTitle: {
    color: '#292821',
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '600',
    letterSpacing: -0.8,
    marginBottom: 14,
  },
  bodyText: {
    color: '#716E65',
    fontSize: 13,
    lineHeight: 22,
    marginBottom: 13,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 7,
  },
  categoryChip: {
    backgroundColor: '#F1EEE7',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  categoryText: {
    color: '#625F56',
    fontSize: 10,
    fontWeight: '500',
  },
  valuesSection: {
    marginBottom: 39,
  },
  valueCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEEAE2',
    borderRadius: 17,
    padding: 16,
    marginTop: 11,
  },
  valueIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#F8EDE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueCopy: {
    flex: 1,
  },
  valueNumber: {
    color: '#BD6D4E',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  valueTitle: {
    color: '#292821',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
  },
  valueDescription: {
    color: '#716E65',
    fontSize: 12,
    lineHeight: 19,
  },
  communitySection: {
    marginBottom: 35,
  },
  communityImage: {
    width: '100%',
    height: 215,
    borderRadius: 19,
    backgroundColor: '#E9E3D8',
    marginBottom: 23,
  },
  communityCopy: {
    paddingHorizontal: 2,
  },
  communityTitle: {
    color: '#292821',
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: -0.6,
    marginBottom: 12,
  },
  textLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 9,
    paddingVertical: 9,
  },
  textLinkLabel: {
    color: '#BD6D4E',
    fontSize: 13,
    fontWeight: '600',
  },
  ctaCard: {
    backgroundColor: '#F2EDE4',
    borderRadius: 21,
    paddingHorizontal: 21,
    paddingVertical: 24,
    marginBottom: 31,
  },
  ctaDecoration: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
  },
  ctaTitle: {
    color: '#292821',
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '600',
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  ctaDescription: {
    color: '#716E65',
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 19,
  },
  primaryButton: {
    minHeight: 49,
    borderRadius: 13,
    backgroundColor: '#BD6D4E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 17,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E9E6DE',
    paddingTop: 22,
    gap: 8,
  },
  footerBrand: {
    color: '#292821',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  footerText: {
    color: '#858176',
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 16,
  },
});