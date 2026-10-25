import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import BottomNavigation from '../../components/bottom-navigation';
import { authenticatedFetch } from '../../lib/auth';

type RecordItem = Record<string, unknown>;

type SectionConfig = {
  title: string;
  subtitle: string;
  endpoint?: string;
  unavailableMessage?: string;
};

const sections: Record<string, SectionConfig> = {
  'artwork-management': {
    title: 'Artwork Management',
    subtitle: 'Review artwork submitted across Artist-Wrld.',
    endpoint: '/api/artworks',
  },
  'orders-sales': {
    title: 'Orders & Sales',
    subtitle: 'Order records and sales information.',
    unavailableMessage:
      'The backend does not currently expose an orders or sales endpoint. No order data has been changed.',
  },
  'artist-verification': {
    title: 'Artist Verification',
    subtitle: 'Review artist applications and verification status.',
    endpoint: '/api/admin/artist-applications?status=PENDING',
  },
  'delivery-management': {
    title: 'Delivery Management',
    subtitle: 'Review delivery records available to administrators.',
    unavailableMessage:
      'Delivery tracking is not connected to the backend yet. No delivery data has been changed.',
  },
  report: {
    title: 'Report',
    subtitle: 'View the available administrative security report.',
    endpoint: '/api/admin/security-report',
  },
  'user-activity': {
    title: 'User Activity',
    subtitle: 'Review recorded user activity.',
    endpoint: '/api/admin/user-activity?page=1&limit=100',
  },
  'deleted-users': {
    title: 'Deleted Users Audit Trail',
    subtitle: 'Review available deleted-user audit records.',
    endpoint: '/api/admin/deleted-users?page=1&limit=100',
  },
  messages: {
    title: 'Messages',
    subtitle: 'Administrative messaging.',
    unavailableMessage:
      'A messaging endpoint has not been implemented in the backend yet. This screen is ready for the messaging feature to be connected.',
  },
  'configuration-settings': {
    title: 'Configuration Settings',
    subtitle: 'Administrative application configuration.',
    unavailableMessage:
      'A dedicated administrative configuration endpoint has not been connected yet. This screen will not change settings until that endpoint is available.',
  },
  'backup-restore': {
    title: 'Backup & Restore',
    subtitle: 'Administrative backup and recovery.',
    unavailableMessage:
      'The administrative backup and restore API is not connected yet. A secure server-side implementation is required for a complete backup and a non-destructive restore that preserves existing records.',
  },
};

function readableLabel(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (typeof value === 'object') {
    if (Array.isArray(value)) {
      return value.length ? `${value.length} items` : 'None';
    }

    return JSON.stringify(value);
  }

  return String(value);
}

function findRecords(data: unknown): RecordItem[] {
  if (Array.isArray(data)) {
    return data.filter(
      (item): item is RecordItem =>
        typeof item === 'object' && item !== null && !Array.isArray(item),
    );
  }

  if (!data || typeof data !== 'object') {
    return [];
  }

  const object = data as Record<string, unknown>;

  const preferredKeys = [
    'artworks',
    'applications',
    'deliveries',
    'activity',
    'activities',
    'deletedUsers',
    'users',
    'records',
    'results',
    'report',
  ];

  for (const key of preferredKeys) {
    const value = object[key];

    if (Array.isArray(value)) {
      return value.filter(
        (item): item is RecordItem =>
          typeof item === 'object' &&
          item !== null &&
          !Array.isArray(item),
      );
    }
  }

  for (const value of Object.values(object)) {
    if (Array.isArray(value)) {
      return value.filter(
        (item): item is RecordItem =>
          typeof item === 'object' &&
          item !== null &&
          !Array.isArray(item),
      );
    }
  }

  return [object];
}

function formatDateTime(value: unknown): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    return '—';
  }

  return new Date(value).toLocaleString();
}

function safeEntries(record: RecordItem): [string, unknown][] {
  const excluded = /password|passwordhash|salt|pepper|secret|token|credential/i;

  return Object.entries(record).filter(
    ([key, value]) =>
      !excluded.test(key) &&
      value !== undefined &&
      typeof value !== 'function',
  );
}

export default function AdminSectionScreen() {
  const params = useLocalSearchParams<{ section?: string | string[] }>();
  const router = useRouter();

  const sectionKey = Array.isArray(params.section)
    ? params.section[0]
    : params.section ?? '';

  const config = sections[sectionKey];

  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(Boolean(config?.endpoint));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [artworkStatus, setArtworkStatus] = useState('All');

  const requestId = useRef(0);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [activityRole, setActivityRole] = useState('All');
  const [artistNames, setArtistNames] = useState<Record<string, string>>({});

  useEffect(() => {
    return () => {
      requestId.current += 1;
    };
  }, []);

  useEffect(() => {
    if (sectionKey !== 'artwork-management') return;
    let active = true;

    authenticatedFetch('/api/admin/users')
      .then((response) => response.json())
      .then((result) => {
        if (!active || !Array.isArray(result.users)) return;
        setArtistNames(
          Object.fromEntries(
            result.users.map((user: { id: string; fullName: string }) => [user.id, user.fullName]),
          ),
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [sectionKey]);

  const loadData = useCallback(
    async (isRefresh = false) => {
      const id = ++requestId.current;
      setError('');
      if (!config?.endpoint) {
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      }

      try {
        const response = await authenticatedFetch(config.endpoint);
        const result = await response.json().catch(() => ({}));
        if (id !== requestId.current) return;

        if (!response.ok) {
          throw new Error(
            typeof result?.message === 'string'
              ? result.message
              : `Request failed (${response.status}).`,
          );
        }

        setData(result);
      } catch (caught) {
        if (id !== requestId.current) return;
        setError(
          caught instanceof Error
            ? caught.message
            : 'Unable to load this section.',
        );
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [config],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData]);

  const retryLoadData = useCallback(() => {
    setLoading(true);
    setError('');
    void loadData();
  }, [loadData]);

  const decideApplication = (record: RecordItem, status: 'APPROVED' | 'REJECTED') => {
    const applicationId = String(record.id ?? '');
    if (!applicationId) return;

    const name = displayValue(record.fullName);
    const action = status === 'APPROVED' ? 'Approve' : 'Reject';

    Alert.alert(action + ' application?', action + ' the artist application for ' + name + '?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: status === 'REJECTED' ? 'destructive' : 'default',
        onPress: async () => {
          setProcessingId(applicationId);
          try {
            const response = await authenticatedFetch(
              '/api/admin/artist-applications/' + encodeURIComponent(applicationId) + '/decision',
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status }),
              },
            );
            const body = await response.json().catch(() => ({}));

            if (!response.ok) {
              throw new Error(
                typeof body?.message === 'string'
                  ? body.message
                  : 'Request failed (' + response.status + ').',
              );
            }

            await loadData();
          } catch (caught) {
            Alert.alert(
              'Unable to save decision',
              caught instanceof Error ? caught.message : 'Please try again.',
            );
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const records = useMemo(() => findRecords(data), [data]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();

    return records.filter((record) => {
      if (sectionKey === 'artwork-management' && artworkStatus !== 'All') {
        if (String(record.status ?? '').toLowerCase() !== artworkStatus.toLowerCase()) {
          return false;
        }
      }

      if (sectionKey === 'user-activity' && activityRole !== 'All') {
        if (String(record.role ?? '').toUpperCase() !== activityRole) {
          return false;
        }
      }

      if (!term) {
        return true;
      }

      return safeEntries(record).some(([key, value]) =>
        `${key} ${displayValue(value)}`.toLowerCase().includes(term),
      );
    });
  }, [records, search, sectionKey, artworkStatus, activityRole]);

  if (!config) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={42} color="#BD6D4E" />
          <Text style={styles.stateTitle}>Section not found</Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </Pressable>
        </View>
        <BottomNavigation />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadData(true)}
            tintColor="#BD6D4E"
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#BD6D4E" />
          <Text style={styles.backText}>Back to Admin Menu</Text>
        </Pressable>

        <View style={styles.headingRow}>
          <View style={styles.headingIcon}>
            <Ionicons name="grid-outline" size={25} color="#BD6D4E" />
          </View>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>ARTIST-WRLD ADMIN</Text>
            <Text style={styles.title}>{config.title}</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>{config.subtitle}</Text>

        {config.endpoint && !loading && !error && (
          <View style={styles.summaryCard}>
            <View>
              <Text style={styles.summaryNumber}>{records.length}</Text>
              <Text style={styles.summaryLabel}>
                {records.length === 1 ? 'Record available' : 'Records available'}
              </Text>
            </View>

            <Pressable
              style={styles.refreshButton}
              onPress={() => void loadData(true)}
              accessibilityRole="button"
              accessibilityLabel="Refresh records"
            >
              <Ionicons name="refresh-outline" size={19} color="#BD6D4E" />
              <Text style={styles.refreshText}>Refresh</Text>
            </Pressable>
          </View>
        )}

        {config.endpoint && records.length > 0 && (
          <TextInput
            style={styles.searchInput}
            placeholder={`Search ${config.title.toLowerCase()}...`}
            placeholderTextColor="#999087"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            accessibilityLabel={`Search ${config.title}`}
          />
        )}

        {sectionKey === 'user-activity' && !loading && !error && (
          <View style={styles.artworkFilters}>
            {['All', 'ADMIN', 'ARTIST', 'BUYER', 'DELIVERY_MAN'].map((role) => (
              <Pressable
                key={role}
                accessibilityRole="button"
                onPress={() => setActivityRole(role)}
                style={[styles.artworkFilter, activityRole === role && styles.artworkFilterSelected]}
              >
                <Text
                  style={[
                    styles.artworkFilterText,
                    activityRole === role && styles.artworkFilterTextSelected,
                  ]}
                >
                  {role === 'All' ? 'All' : readableLabel(role)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {sectionKey === 'artwork-management' && !loading && !error && (
          <View style={styles.artworkFilters}>
            {['All', 'Draft', 'Published'].map((status) => {
              const selected = artworkStatus === status;
              const count =
                status === 'All'
                  ? records.length
                  : records.filter(
                      (record) =>
                        String(record.status ?? '').toLowerCase() ===
                        status.toLowerCase(),
                    ).length;

              return (
                <Pressable
                  key={status}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setArtworkStatus(status)}
                  style={[
                    styles.artworkFilter,
                    selected && styles.artworkFilterSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.artworkFilterText,
                      selected && styles.artworkFilterTextSelected,
                    ]}
                  >
                    {status} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {loading && (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#BD6D4E" />
            <Text style={styles.stateText}>Loading records...</Text>
          </View>
        )}

        {!!error && (
          <View style={styles.noticeCard}>
            <Ionicons name="alert-circle-outline" size={25} color="#BD6D4E" />
            <Text style={styles.noticeTitle}>Unable to load records</Text>
            <Text style={styles.noticeText}>{error}</Text>
            <Pressable
              style={styles.primaryButton}
              onPress={retryLoadData}
            >
              <Text style={styles.primaryButtonText}>Try Again</Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && !config.endpoint && (
          <View style={styles.noticeCard}>
            <Ionicons
              name={
                sectionKey === 'backup-restore'
                  ? 'cloud-download-outline'
                  : 'information-circle-outline'
              }
              size={34}
              color="#BD6D4E"
            />
            <Text style={styles.noticeTitle}>Feature connection required</Text>
            <Text style={styles.noticeText}>
              {config.unavailableMessage}
            </Text>
          </View>
        )}

        {!loading &&
          !error &&
          !!config.endpoint &&
          filteredRecords.length === 0 && (
            <View style={styles.emptyCard}>
              <Ionicons
                name="file-tray-outline"
                size={34}
                color="#BD6D4E"
              />
              <Text style={styles.emptyTitle}>
                {records.length === 0 ? 'No records available' : 'No matches found'}
              </Text>
              <Text style={styles.emptyText}>
                {records.length === 0
                  ? 'The backend returned no records for this section.'
                  : 'Try a different search term.'}
              </Text>
            </View>
          )}

        {!loading &&
          !error &&
          filteredRecords.map((record, index) => {
            const entries = safeEntries(record);
            const titleKey = [
              'title',
              'fullName',
              'name',
              'username',
              'email',
              'id',
            ].find((key) => record[key] !== undefined);

            const recordTitle = titleKey
              ? displayValue(record[titleKey])
              : `Record ${index + 1}`;

            const recordId = String(record.id ?? record.applicationId ?? index);

            if (sectionKey === 'artwork-management') {
              const imageUri =
                typeof record.image === 'string' && record.image.trim()
                  ? record.image
                  : null;
              const artistName =
                typeof record.artist === 'string'
                  ? record.artist
                  : typeof record.artistName === 'string'
                    ? record.artistName
                    : null;
              const artistId =
                typeof record.artistId === 'string' ? record.artistId : null;
              const resolvedArtistName =
                artistName ?? (artistId ? artistNames[artistId] ?? null : null);
              const status = String(record.status ?? 'Unknown');
              const description =
                typeof record.description === 'string'
                  ? record.description.trim()
                  : '';

              let formattedPrice = 'Price unavailable';
              if (
                typeof record.price === 'number' &&
                Number.isFinite(record.price)
              ) {
                formattedPrice = `GH₵ ${record.price.toLocaleString('en-GH', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`;
              } else if (
                typeof record.price === 'string' &&
                record.price.trim() &&
                Number.isFinite(Number(record.price))
              ) {
                formattedPrice = `GH₵ ${Number(record.price).toLocaleString('en-GH', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`;
              }

              const category =
                typeof record.category === 'string' && record.category.trim()
                  ? record.category
                  : 'Uncategorised';

              const createdAt =
                typeof record.createdAt === 'string'
                  ? record.createdAt
                  : null;
              const createdDate =
                createdAt && !Number.isNaN(Date.parse(createdAt))
                  ? new Date(createdAt).toLocaleDateString()
                  : null;

              return (
                <View key={recordId} style={styles.artworkCard}>
                  {imageUri ? (
                    <Image
                      source={{ uri: imageUri }}
                      style={styles.artworkImage}
                      resizeMode="cover"
                      accessibilityLabel={`Image of ${recordTitle}`}
                    />
                  ) : (
                    <View style={styles.artworkImagePlaceholder}>
                      <Ionicons
                        name="image-outline"
                        size={38}
                        color="#BD6D4E"
                      />
                      <Text style={styles.artworkPlaceholderText}>
                        No artwork image
                      </Text>
                    </View>
                  )}

                  <View style={styles.artworkCardBody}>
                    <View style={styles.artworkTitleRow}>
                      <Text style={styles.artworkTitle}>
                        {recordTitle}
                      </Text>
                      <View
                        style={[
                          styles.artworkStatusBadge,
                          status.toLowerCase() === 'published'
                            ? styles.publishedBadge
                            : status.toLowerCase() === 'draft'
                              ? styles.draftBadge
                              : styles.otherStatusBadge,
                        ]}
                      >
                        <Text
                          style={[
                            styles.artworkStatusText,
                            status.toLowerCase() === 'published'
                              ? styles.publishedStatusText
                              : status.toLowerCase() === 'draft'
                                ? styles.draftStatusText
                                : styles.otherStatusText,
                          ]}
                        >
                          {status}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.artworkPrice}>{formattedPrice}</Text>

                    <View style={styles.artworkCategoryRow}>
                      <Ionicons
                        name="pricetag-outline"
                        size={14}
                        color="#77716A"
                      />
                      <Text style={styles.artworkCategory}>{category}</Text>
                    </View>

                    {(resolvedArtistName || artistId) && (
                      <View style={styles.artworkMetaBlock}>
                        <Text style={styles.detailLabel}>ARTIST</Text>
                        <Text style={styles.artworkMetaValue}>
                          {resolvedArtistName ?? `Artist ID: ${artistId}`}
                        </Text>
                      </View>
                    )}

                    {description.length > 0 && (
                      <View style={styles.artworkDescriptionBlock}>
                        <Text style={styles.detailLabel}>DESCRIPTION</Text>
                        <Text style={styles.artworkDescription}>
                          {description}
                        </Text>
                      </View>
                    )}

                    {createdDate && (
                      <View style={styles.artworkDateRow}>
                        <Ionicons
                          name="calendar-outline"
                          size={14}
                          color="#8A8178"
                        />
                        <Text style={styles.artworkDate}>
                          Added {createdDate}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            }

            if (sectionKey === 'artist-verification') {
              const canApprove =
                record.isActive === true && record.registrationComplete === true;
              const busy = processingId === recordId;
              const locked = processingId !== null;

              return (
                <View key={recordId} style={styles.recordCard}>
                  <View style={styles.recordHeading}>
                    <View style={styles.recordIcon}>
                      <Ionicons name="person-outline" size={19} color="#BD6D4E" />
                    </View>
                    <Text style={styles.recordTitle} numberOfLines={2}>
                      {recordTitle}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Contact</Text>
                    <Text style={styles.detailValue}>
                      @{displayValue(record.username)} · {displayValue(record.email)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Location</Text>
                    <Text style={styles.detailValue}>{displayValue(record.location)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Bio</Text>
                    <Text style={styles.detailValue}>{displayValue(record.bio)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Registration</Text>
                    <Text style={styles.detailValue}>
                      {!record.isActive
                        ? 'Inactive'
                        : !record.registrationComplete
                          ? 'Incomplete'
                          : 'Complete'}
                    </Text>
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      style={[styles.approveButton, (!canApprove || locked) && styles.buttonDisabled]}
                      disabled={!canApprove || locked}
                      onPress={() => decideApplication(record, 'APPROVED')}
                    >
                      <Text style={styles.approveText}>{busy ? 'Processing...' : 'Approve'}</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.rejectButton, locked && styles.buttonDisabled]}
                      disabled={locked}
                      onPress={() => decideApplication(record, 'REJECTED')}
                    >
                      <Text style={styles.rejectText}>Reject</Text>
                    </Pressable>
                  </View>
                </View>
              );
            }

            if (sectionKey === 'user-activity' || sectionKey === 'deleted-users') {
              const isActivity = sectionKey === 'user-activity';
              const headline = isActivity
                ? readableLabel(String(record.action ?? 'Activity'))
                : 'Deleted ' + displayValue(record.username);
              const when = formatDateTime(isActivity ? record.createdAt : record.deletedAt);
              const note = isActivity ? record.details : record.reason;

              return (
                <View key={recordId} style={styles.recordCard}>
                  <Text style={styles.recordTitle}>{headline}</Text>
                  <Text style={styles.artworkDate}>{when}</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{isActivity ? 'User' : 'Deleted by'}</Text>
                    <Text style={styles.detailValue}>
                      {isActivity
                        ? '@' + displayValue(record.username) + ' (' + readableLabel(String(record.role ?? '')) + ')'
                        : displayValue(record.deletedBy)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{isActivity ? 'Details' : 'Reason'}</Text>
                    <Text style={styles.detailValue}>{displayValue(note)}</Text>
                  </View>
                </View>
              );
            }

            return (
              <View key={recordId} style={styles.recordCard}>
                <View style={styles.recordHeading}>
                  <View style={styles.recordIcon}>
                    <Ionicons
                      name="document-text-outline"
                      size={19}
                      color="#BD6D4E"
                    />
                  </View>
                  <Text style={styles.recordTitle} numberOfLines={2}>
                    {recordTitle}
                  </Text>
                </View>

                {entries
                  .filter(([key]) => key !== titleKey)
                  .map(([key, value]) => (
                    <View key={key} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>
                        {readableLabel(key)}
                      </Text>
                      <Text style={styles.detailValue}>
                        {displayValue(value)}
                      </Text>
                    </View>
                  ))}
              </View>
            );
          })}
      </ScrollView>

      <BottomNavigation />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  approveButton: {
    flex: 1,
    backgroundColor: '#BD6D4E',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  approveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  rejectButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D9534F',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  rejectText: {
    color: '#D9534F',
    fontSize: 13,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 32,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingRight: 12,
    marginBottom: 20,
  },
  backText: {
    color: '#BD6D4E',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 7,
  },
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
  eyebrow: {
    color: '#BD6D4E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginBottom: 4,
  },
  title: {
    color: '#302A26',
    fontSize: 23,
    fontWeight: '700',
  },
  subtitle: {
    color: '#77716A',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 14,
    marginBottom: 20,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEE5DE',
    padding: 18,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryNumber: {
    color: '#302A26',
    fontSize: 27,
    fontWeight: '700',
  },
  summaryLabel: {
    color: '#77716A',
    fontSize: 12,
    marginTop: 3,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 11,
    backgroundColor: '#F8EEE8',
    borderRadius: 10,
  },
  refreshText: {
    color: '#BD6D4E',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 5,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E8DED6',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 14,
    color: '#302A26',
    marginBottom: 15,
  },
  artworkFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    gap: 8,
  },
  artworkFilter: {
    borderWidth: 1,
    borderColor: '#E8DED6',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
  },
  artworkFilterSelected: {
    backgroundColor: '#BD6D4E',
    borderColor: '#BD6D4E',
  },
  artworkFilterText: {
    color: '#62584F',
    fontSize: 12,
    fontWeight: '600',
  },
  artworkFilterTextSelected: {
    color: '#FFFFFF',
  },
  artworkCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEE5DE',
    overflow: 'hidden',
    marginBottom: 16,
  },
  artworkImage: {
    width: '100%',
    height: 210,
    backgroundColor: '#F3E6DE',
  },
  artworkImagePlaceholder: {
    width: '100%',
    height: 150,
    backgroundColor: '#F8EEE8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkPlaceholderText: {
    color: '#8A8178',
    fontSize: 12,
    marginTop: 8,
  },
  artworkCardBody: {
    padding: 16,
  },
  artworkTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  artworkTitle: {
    flex: 1,
    color: '#302A26',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23,
  },
  artworkPrice: {
    color: '#BD6D4E',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  artworkStatusBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  publishedBadge: {
    backgroundColor: '#E4F3E8',
  },
  draftBadge: {
    backgroundColor: '#FFF0D8',
  },
  otherStatusBadge: {
    backgroundColor: '#F1ECE7',
  },
  artworkStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  publishedStatusText: {
    color: '#267342',
  },
  draftStatusText: {
    color: '#8B5A12',
  },
  otherStatusText: {
    color: '#62584F',
  },
  artworkCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 6,
  },
  artworkCategory: {
    color: '#77716A',
    fontSize: 12,
    fontWeight: '600',
  },
  artworkMetaBlock: {
    borderTopWidth: 1,
    borderTopColor: '#F1ECE7',
    paddingTop: 11,
    marginTop: 3,
  },
  artworkMetaValue: {
    color: '#49413A',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  artworkDescriptionBlock: {
    borderTopWidth: 1,
    borderTopColor: '#F1ECE7',
    paddingTop: 11,
    marginTop: 11,
  },
  artworkDescription: {
    color: '#62584F',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  artworkDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 13,
  },
  artworkDate: {
    color: '#8A8178',
    fontSize: 11,
  },
  recordCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#EEE5DE',
    padding: 16,
    marginBottom: 12,
  },
  recordHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  recordIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: '#F8EEE8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  recordTitle: {
    flex: 1,
    color: '#302A26',
    fontSize: 15,
    fontWeight: '700',
  },
  detailRow: {
    borderTopWidth: 1,
    borderTopColor: '#F1ECE7',
    paddingVertical: 9,
  },
  detailLabel: {
    color: '#8A8178',
    fontSize: 11,
    marginBottom: 4,
  },
  detailValue: {
    color: '#49413A',
    fontSize: 13,
    lineHeight: 19,
  },
  stateCard: {
    alignItems: 'center',
    padding: 30,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
  },
  stateText: {
    color: '#77716A',
    fontSize: 13,
    marginTop: 12,
  },
  noticeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEE5DE',
    alignItems: 'center',
    padding: 24,
    marginTop: 6,
  },
  noticeTitle: {
    color: '#302A26',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 13,
    marginBottom: 8,
  },
  noticeText: {
    color: '#77716A',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: '#BD6D4E',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 17,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    alignItems: 'center',
    padding: 28,
  },
  emptyTitle: {
    color: '#302A26',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyText: {
    color: '#77716A',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 7,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  stateTitle: {
    color: '#302A26',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
});
