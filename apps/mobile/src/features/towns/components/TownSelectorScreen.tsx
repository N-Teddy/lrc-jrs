import { useTranslation } from '@jrs/client-core';
import type { IAuthUser, ITown } from '@jrs/shared';
import {
  ArrowRight,
  CaretLeft,
  CaretRight,
  Check,
  Globe,
  MapPin,
  SignOut,
  UsersThree,
} from 'phosphor-react-native';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../../theme/colors';
import { useTownSelector } from '../hooks/use-town-selector';
import { CameroonSvgMap } from './CameroonSvgMap';

interface TownSelectorScreenProps {
  user: IAuthUser;
  onTownSelected: (town: ITown) => void;
}

const RADIUS_SM = 8;
const CAROUSEL_GAP = 12;

interface TownStatCardProps {
  town: ITown;
  width: number;
  isSelected: boolean;
  isFrench: boolean;
  onSelect: (town: ITown) => void;
}

const TownStatCard = React.memo(
  ({ town, width, isSelected, isFrench, onSelect }: TownStatCardProps) => (
    <TouchableOpacity
      style={[styles.townCard, { width }, isSelected && styles.townCardActive]}
      onPress={() => onSelect(town)}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={`${town.name}, ${town.activePcCount} ${
        isFrench ? 'PC actifs' : 'active PCs'
      }`}
      accessibilityState={{ selected: isSelected }}
    >
      <View style={styles.townCardTopRow}>
        <View style={[styles.townIcon, isSelected && styles.townIconActive]}>
          <MapPin
            size={20}
            weight={isSelected ? 'fill' : 'bold'}
            color={isSelected ? colors.onPrimary : colors.primary}
          />
        </View>
        <View style={styles.townIdentity}>
          <Text style={styles.townName} numberOfLines={1}>
            {town.name}
          </Text>
          <Text style={styles.townCode}>{town.code}</Text>
        </View>
        {isSelected && (
          <View style={styles.selectedBadge}>
            <Check size={14} color={colors.onPrimary} weight="bold" />
            <Text style={styles.selectedBadgeText}>
              {isFrench ? 'Choisie' : 'Selected'}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.statRow}>
        <View style={styles.statIcon}>
          <UsersThree size={18} color={colors.secondary} weight="bold" />
        </View>
        <View style={styles.statCopy}>
          <Text style={styles.statValue}>{town.activePcCount}</Text>
          <Text style={styles.statLabel}>
            {isFrench ? 'PC actifs' : 'Active PCs'}
          </Text>
        </View>
        <Text style={styles.cardActionLabel} numberOfLines={1}>
          {isSelected
            ? isFrench
              ? 'Pr\u00eate \u00e0 entrer'
              : 'Ready to enter'
            : isFrench
              ? 'Voir la ville'
              : 'View town'}
        </Text>
      </View>
    </TouchableOpacity>
  ),
);

TownStatCard.displayName = 'TownStatCard';

export const TownSelectorScreen: React.FC<TownSelectorScreenProps> = ({
  user,
  onTownSelected,
}) => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const { width: screenWidth } = useWindowDimensions();
  const carouselRef = useRef<FlatList<ITown>>(null);

  const {
    signOut,
    availableTowns,
    selectedTown,
    isEntering,
    handleSelectTown,
    handleConfirmAndEnter,
  } = useTownSelector({ user, onTownSelected });

  const townCardWidth = Math.min(Math.max(screenWidth - 72, 232), 292);
  const selectedTownIndex = useMemo(
    () =>
      Math.max(
        availableTowns.findIndex((town) => town.id === selectedTown?.id),
        0,
      ),
    [availableTowns, selectedTown?.id],
  );

  useEffect(() => {
    if (!selectedTown || availableTowns.length < 2) return;

    carouselRef.current?.scrollToIndex({
      index: selectedTownIndex,
      animated: true,
      viewPosition: 0,
    });
  }, [availableTowns.length, selectedTown, selectedTownIndex]);

  const toggleLanguage = () => {
    const nextLang = isFrench ? 'en' : 'fr';
    i18n.changeLanguage(nextLang);
  };

  const handleTownPress = (town: ITown) => {
    if (selectedTown?.id === town.id) {
      // Direct click on selected town enters immediately
      handleConfirmAndEnter(town);
    } else {
      handleSelectTown(town);
    }
  };

  const selectTownAtIndex = useCallback(
    (index: number) => {
      const town = availableTowns[index];
      if (!town) return;
      handleSelectTown(town);
    },
    [availableTowns, handleSelectTown],
  );

  const handleCarouselScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const nextIndex = Math.max(
      0,
      Math.round(
        event.nativeEvent.contentOffset.x / (townCardWidth + CAROUSEL_GAP),
      ),
    );
    selectTownAtIndex(Math.min(nextIndex, availableTowns.length - 1));
  };

  const renderTownCard = useCallback(
    ({ item: town }: { item: ITown }) => (
      <TownStatCard
        town={town}
        width={townCardWidth}
        isSelected={selectedTown?.id === town.id}
        isFrench={isFrench}
        onSelect={handleSelectTown}
      />
    ),
    [handleSelectTown, isFrench, selectedTown?.id, townCardWidth],
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Minimal Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user.fullName
                ?.split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase() || 'U'}
            </Text>
          </View>
          <View>
            <Text style={styles.userName} numberOfLines={1}>
              {user.fullName}
            </Text>
            <Text style={styles.roleText}>{user.role}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={toggleLanguage}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={
              isFrench ? 'Passer en anglais' : 'Switch to French'
            }
          >
            <Globe size={16} color={colors.textSecondary} weight="bold" />
            <Text style={styles.headerBtnText}>{isFrench ? 'FR' : 'EN'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerBtn, styles.signOutBtn]}
            onPress={() => signOut()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={isFrench ? 'Se d\u00e9connecter' : 'Sign out'}
          >
            <SignOut size={16} color={colors.error} weight="bold" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Screen Title */}
      <View style={styles.titleSection}>
        <Text style={styles.screenTitle}>
          {isFrench ? 'Choisir votre ville' : 'Select your town'}
        </Text>
        <Text style={styles.screenSubtitle}>
          {isFrench
            ? 'Touchez une ville sur la carte pour entrer'
            : 'Tap a regional hub on the map to enter'}
        </Text>
      </View>

      {/* Town Stats Carousel */}
      <View style={styles.carouselSection}>
        <View style={styles.carouselHeader}>
          <View>
            <Text style={styles.carouselEyebrow}>
              {isFrench ? 'VILLES DISPONIBLES' : 'AVAILABLE TOWNS'}
            </Text>
            <Text style={styles.carouselHint}>
              {isFrench
                ? 'Balayez pour parcourir les villes'
                : 'Swipe to browse regional hubs'}
            </Text>
          </View>

          <View style={styles.carouselControls}>
            <Text style={styles.carouselCount}>
              {availableTowns.length > 0 ? selectedTownIndex + 1 : 0}/
              {availableTowns.length}
            </Text>
            <TouchableOpacity
              style={[
                styles.carouselButton,
                selectedTownIndex === 0 && styles.carouselButtonDisabled,
              ]}
              onPress={() => selectTownAtIndex(selectedTownIndex - 1)}
              disabled={selectedTownIndex === 0}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={
                isFrench ? 'Ville pr\u00e9c\u00e9dente' : 'Previous town'
              }
              accessibilityState={{ disabled: selectedTownIndex === 0 }}
            >
              <CaretLeft size={17} color={colors.text} weight="bold" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.carouselButton,
                selectedTownIndex >= availableTowns.length - 1 &&
                  styles.carouselButtonDisabled,
              ]}
              onPress={() => selectTownAtIndex(selectedTownIndex + 1)}
              disabled={selectedTownIndex >= availableTowns.length - 1}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={isFrench ? 'Ville suivante' : 'Next town'}
              accessibilityState={{
                disabled: selectedTownIndex >= availableTowns.length - 1,
              }}
            >
              <CaretRight size={17} color={colors.text} weight="bold" />
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          ref={carouselRef}
          data={availableTowns}
          horizontal
          keyExtractor={(town) => town.id}
          showsHorizontalScrollIndicator={false}
          snapToInterval={townCardWidth + CAROUSEL_GAP}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          onMomentumScrollEnd={handleCarouselScrollEnd}
          contentContainerStyle={styles.carouselContent}
          ItemSeparatorComponent={() => <View style={styles.carouselGap} />}
          getItemLayout={(_, index) => ({
            length: townCardWidth + CAROUSEL_GAP,
            offset: (townCardWidth + CAROUSEL_GAP) * index,
            index,
          })}
          onScrollToIndexFailed={({ index }) => {
            carouselRef.current?.scrollToOffset({
              offset: index * (townCardWidth + CAROUSEL_GAP),
              animated: true,
            });
          }}
          renderItem={renderTownCard}
        />
      </View>

      {/* Map View */}
      <View style={styles.mapContainer}>
        <CameroonSvgMap
          availableTowns={availableTowns}
          selectedTown={selectedTown}
          onSelectTown={handleTownPress}
        />
      </View>

      {/* Minimal Bottom Action Dock */}
      <View style={styles.bottomDock}>
        <TouchableOpacity
          style={[
            styles.enterButton,
            !selectedTown && styles.enterButtonDisabled,
          ]}
          onPress={() => handleConfirmAndEnter()}
          disabled={!selectedTown || isEntering}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={
            selectedTown
              ? `${isFrench ? 'Entrer \u00e0' : 'Enter'} ${selectedTown.name}`
              : isFrench
                ? 'S\u00e9lectionnez une ville'
                : 'Select a town'
          }
          accessibilityState={{ disabled: !selectedTown || isEntering }}
        >
          {isEntering ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Text style={styles.enterButtonText}>
                {selectedTown
                  ? `${isFrench ? 'Entrer à' : 'Enter'} ${selectedTown.name}`
                  : isFrench
                    ? 'Sélectionnez une ville'
                    : 'Select a town'}
              </Text>
              <ArrowRight size={18} color="#FFFFFF" weight="bold" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF8F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: RADIUS_SM,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  userName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    maxWidth: 160,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: RADIUS_SM,
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  headerBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.text,
  },
  signOutBtn: {
    borderColor: 'rgba(186, 26, 26, 0.2)',
    backgroundColor: '#FFF5F4',
  },
  titleSection: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.4,
  },
  screenSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  carouselSection: {
    paddingTop: 12,
    paddingBottom: 6,
  },
  carouselHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  carouselEyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  carouselHint: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  carouselControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  carouselCount: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    marginRight: 2,
  },
  carouselButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: RADIUS_SM,
  },
  carouselButtonDisabled: {
    opacity: 0.35,
  },
  carouselContent: {
    paddingHorizontal: 18,
  },
  carouselGap: {
    width: CAROUSEL_GAP,
  },
  townCard: {
    minHeight: 126,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: RADIUS_SM,
    padding: 14,
    justifyContent: 'space-between',
  },
  townCardActive: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primaryLight,
  },
  townCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  townIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_SM,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  townIconActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  townIdentity: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  townName: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text,
  },
  townCode: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 2,
  },
  selectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    minHeight: 28,
    borderRadius: RADIUS_SM,
    backgroundColor: colors.primary,
  },
  selectedBadgeText: {
    color: colors.onPrimary,
    fontSize: 9,
    fontWeight: '900',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  statIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_SM,
    backgroundColor: colors.successLight,
  },
  statCopy: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    marginLeft: 8,
  },
  statValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  cardActionLabel: {
    flexShrink: 1,
    color: colors.primary,
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 'auto',
  },
  mapContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  bottomDock: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 8,
  },
  enterButton: {
    backgroundColor: colors.primary,
    borderRadius: RADIUS_SM,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  enterButtonDisabled: {
    opacity: 0.5,
  },
  enterButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
