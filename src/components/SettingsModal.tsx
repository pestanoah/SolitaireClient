import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getDailyChallengeSeed, isDailyChallenge } from '../engine/deck';
import { UserSettings } from '../engine/types';
import {
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  fontWeight,
  modalStyles,
  spacing,
} from '../theme';
import { Icon } from './Icon';

export interface SaveStatusFeedback {
  type: 'success' | 'error';
  message: string;
}

export interface SettingsModalProps {
  visible: boolean;
  settings: UserSettings;
  currentSeed?: string;
  dailyStreak?: number;
  points?: number;
  saveStatus?: SaveStatusFeedback | null;
  onClose: () => void;
  onChangeDrawCount: (drawCount: 1 | 3) => void;
  onToggleSound: (enabled: boolean) => void;
  onToggleAutoMove: (enabled: boolean) => void;
  onToggleRightHanded: (enabled: boolean) => void;
  onToggleWinningDeals?: (enabled: boolean) => void;
  onOpenSeedModal?: () => void;
  onPlayDailyChallenge?: () => void;
  onOpenDailyModal?: () => void;
  onOpenRewardsModal?: () => void;
  onNewGame?: () => void;
  onExportSave?: () => void;
  onImportSave?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  currentSeed,
  dailyStreak,
  points,
  saveStatus,
  onClose,
  onChangeDrawCount,
  onToggleSound,
  onToggleAutoMove,
  onToggleRightHanded,
  onToggleWinningDeals,
  onOpenSeedModal,
  onPlayDailyChallenge,
  onOpenDailyModal,
  onOpenRewardsModal,
  onNewGame,
  onExportSave,
  onImportSave,
}) => {
  const isSoundOn = settings.soundEnabled !== false;
  const isDailyActive = isDailyChallenge(currentSeed);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={modalStyles.backdropMedium}>
        <Pressable
          style={modalStyles.backdropPressable}
          onPress={onClose}
          accessibilityLabel="Close settings modal"
          accessibilityRole="button"
        />
        <View style={[modalStyles.cardBase, modalStyles.cardDark, styles.card]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Settings</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              style={styles.closeIconBtn}
              accessibilityLabel="Close settings"
              accessibilityRole="button"
            >
              <Icon name="close" size={16} color={colors.slate[400]} />
            </TouchableOpacity>
          </View>

          {/* Settings Options */}
          <ScrollView
            style={styles.scrollContent}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {onNewGame && (
              <>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    onClose();
                    onNewGame();
                  }}
                  style={styles.newGameBtn}
                  accessibilityLabel="Deal new game"
                  accessibilityRole="button"
                >
                  <Icon name="refresh" size={16} color={colors.white} />
                  <Text style={styles.newGameBtnText}>New Game</Text>
                </TouchableOpacity>
                <View style={styles.divider} />
              </>
            )}

            {/* 1. Draw Mode */}
            <View style={styles.settingBlock}>
              <View style={styles.settingHeader}>
                <Text style={styles.settingTitle}>Draw Mode</Text>
                <Text style={styles.settingDescription}>
                  Cards flipped from the stock pile at a time
                </Text>
              </View>

              <View style={styles.segmentedContainer}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => onChangeDrawCount(1)}
                  style={[
                    styles.segmentBtn,
                    settings.drawCount === 1 && styles.segmentBtnActive,
                  ]}
                  accessibilityLabel="Draw 1 card"
                  accessibilityRole="button"
                  accessibilityState={{ selected: settings.drawCount === 1 }}
                >
                  <Text
                    style={[
                      styles.segmentTitle,
                      settings.drawCount === 1 && styles.segmentTitleActive,
                    ]}
                  >
                    Draw 1
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => onChangeDrawCount(3)}
                  style={[
                    styles.segmentBtn,
                    settings.drawCount === 3 && styles.segmentBtnActive,
                  ]}
                  accessibilityLabel="Draw 3 cards"
                  accessibilityRole="button"
                  accessibilityState={{ selected: settings.drawCount === 3 }}
                >
                  <Text
                    style={[
                      styles.segmentTitle,
                      settings.drawCount === 3 && styles.segmentTitleActive,
                    ]}
                  >
                    Draw 3
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.divider} />

            {/* 2. Sound Effects */}
            <View style={styles.settingRow}>
              <View style={styles.settingRowText}>
                <Text style={styles.settingTitle}>Sound Effects</Text>
                <Text style={styles.settingDescription}>
                  Audio feedback for card moves and deals
                </Text>
              </View>
              <Switch
                value={isSoundOn}
                onValueChange={onToggleSound}
                trackColor={{
                  false: colors.slate[700],
                  true: colors.action.success,
                }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.slate[700]}
                accessibilityLabel="Toggle sound effects"
              />
            </View>

            <View style={styles.divider} />

            {/* 3. Tap to Move */}
            <View style={styles.settingRow}>
              <View style={styles.settingRowText}>
                <Text style={styles.settingTitle}>Tap to Move</Text>
                <Text style={styles.settingDescription}>
                  Automatically send cards to best pile on tap
                </Text>
              </View>
              <Switch
                value={settings.autoMoveOnTap}
                onValueChange={onToggleAutoMove}
                trackColor={{
                  false: colors.slate[700],
                  true: colors.action.success,
                }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.slate[700]}
                accessibilityLabel="Toggle tap to move"
              />
            </View>

            <View style={styles.divider} />

            {/* 4. Right-Handed Mode */}
            <View style={styles.settingRow}>
              <View style={styles.settingRowText}>
                <Text style={styles.settingTitle}>Right-Handed Mode</Text>
                <Text style={styles.settingDescription}>
                  Invert board layout for easier right-hand reach
                </Text>
              </View>
              <Switch
                value={settings.rightHanded === true}
                onValueChange={onToggleRightHanded}
                trackColor={{
                  false: colors.slate[700],
                  true: colors.action.success,
                }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.slate[700]}
                accessibilityLabel="Toggle right-handed mode"
              />
            </View>

            <View style={styles.divider} />

            {/* 5. Winnable Deals Only */}
            <View style={styles.settingRow}>
              <View style={styles.settingRowText}>
                <Text style={styles.settingTitle}>Winnable Deals Only</Text>
                <Text style={styles.settingDescription}>
                  Every deal is mathematically guaranteed to be beatable
                </Text>
              </View>
              <Switch
                value={settings.winningDealsOnly !== false}
                onValueChange={onToggleWinningDeals}
                trackColor={{
                  false: colors.slate[700],
                  true: colors.action.success,
                }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.slate[700]}
                accessibilityLabel="Toggle winnable deals only"
              />
            </View>

            {(onPlayDailyChallenge || onOpenSeedModal || onOpenDailyModal) && (
              <>
                <View style={styles.divider} />
                <View style={styles.settingBlock}>
                  <View style={styles.settingHeader}>
                    <Text style={styles.settingTitle}>Daily Challenge & Seeds</Text>
                    <Text style={styles.settingDescription}>
                      {dailyStreak !== undefined && dailyStreak > 0
                        ? `${dailyStreak} day streak! `
                        : ''}
                      {isDailyActive
                        ? `Playing Daily Challenge: #${currentSeed}`
                        : currentSeed
                        ? `Active deck seed: #${currentSeed}`
                        : `Today's seed: ${getDailyChallengeSeed()}`}
                    </Text>
                  </View>
                  <View style={styles.seedButtonsRow}>
                    {onPlayDailyChallenge && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose();
                          onPlayDailyChallenge();
                        }}
                        style={[
                          styles.seedActionBtn,
                          isDailyActive && styles.seedActionBtnActive,
                        ]}
                        accessibilityLabel="Play today's daily challenge"
                        accessibilityRole="button"
                        accessibilityState={{ selected: isDailyActive }}
                      >
                        <Text
                          style={[
                            styles.seedActionBtnText,
                            isDailyActive && styles.seedActionBtnTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          Daily
                        </Text>
                      </TouchableOpacity>
                    )}

                    {onOpenDailyModal && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose();
                          onOpenDailyModal();
                        }}
                        style={styles.seedActionBtn}
                        accessibilityLabel="View daily challenges calendar and history"
                        accessibilityRole="button"
                      >
                        <Text style={styles.seedActionBtnText} numberOfLines={1}>
                          Calendar
                        </Text>
                      </TouchableOpacity>
                    )}

                    {onOpenSeedModal && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose();
                          onOpenSeedModal();
                        }}
                        style={styles.seedActionBtn}
                        accessibilityLabel="Manage seed and challenge"
                        accessibilityRole="button"
                      >
                        <Text style={styles.seedActionBtnText} numberOfLines={1}>
                          Seed
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </>
            )}

            {onOpenRewardsModal && (
              <>
                <View style={styles.divider} />
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    onClose();
                    onOpenRewardsModal();
                  }}
                  style={styles.rewardsBtn}
                  accessibilityLabel="Open themes and rewards shop"
                  accessibilityRole="button"
                >
                  <View style={styles.rewardsLeft}>
                    <Icon name="palette" size={18} color={colors.hint.sourceBorder} />
                    <Text style={styles.rewardsBtnText} numberOfLines={1}>
                      Themes & Rewards Shop
                    </Text>
                  </View>
                  {points !== undefined && (
                    <View style={styles.rewardsPointsPill}>
                      <Icon name="toll" size={14} color={colors.hint.sourceBorder} />
                      <Text style={styles.rewardsPointsText} numberOfLines={1}>
                        {points}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </>
            )}

            {(onExportSave || onImportSave) && (
              <>
                <View style={styles.divider} />
                <View style={styles.settingBlock}>
                  <View style={styles.settingHeader}>
                    <Text style={styles.settingTitle}>Save Data</Text>
                    <Text style={styles.settingDescription}>
                      Export all saved data to a file or import a backup
                    </Text>
                  </View>
                  <View style={styles.saveButtonsRow}>
                    {onExportSave && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={onExportSave}
                        style={styles.saveActionBtn}
                        accessibilityLabel="Export save data"
                        accessibilityRole="button"
                      >
                        <Icon name="download" size={16} color={colors.white} />
                        <Text style={styles.saveActionBtnText} numberOfLines={1}>
                          Export
                        </Text>
                      </TouchableOpacity>
                    )}

                    {onImportSave && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={onImportSave}
                        style={styles.saveActionBtn}
                        accessibilityLabel="Import save data"
                        accessibilityRole="button"
                      >
                        <Icon name="upload" size={16} color={colors.white} />
                        <Text style={styles.saveActionBtnText} numberOfLines={1}>
                          Import
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {saveStatus && (
                    <View
                      style={[
                        styles.saveStatusBox,
                        saveStatus.type === 'success'
                          ? styles.saveStatusSuccess
                          : styles.saveStatusError,
                      ]}
                    >
                      <Text
                        style={[
                          styles.saveStatusText,
                          saveStatus.type === 'success'
                            ? styles.saveStatusTextSuccess
                            : styles.saveStatusTextError,
                        ]}
                      >
                        {saveStatus.message}
                      </Text>
                    </View>
                  )}
                </View>
              </>
            )}
          </ScrollView>

          {/* Done Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onClose}
            style={styles.doneBtn}
            accessibilityLabel="Done"
            accessibilityRole="button"
          >
            <Text style={styles.doneText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  card: {
    maxWidth: 380,
    maxHeight: '90%',
    alignItems: 'stretch',
    padding: spacing.xxl,
    borderRadius: borderRadius.modalLg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
    width: '100%',
  },
  title: {
    color: colors.white,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.heavy,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    backgroundColor: colors.slate[800],
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    width: '100%',
    marginBottom: spacing.xxl,
  },
  content: {
    width: '100%',
    paddingBottom: spacing.xl,
  },
  settingBlock: {
    width: '100%',
  },
  settingHeader: {
    marginBottom: spacing.md,
  },
  settingTitle: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  settingDescription: {
    color: colors.slate[400],
    fontSize: fontSize.sm,
    marginTop: spacing.xxs,
  },
  segmentedContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    width: '100%',
  },
  segmentBtn: {
    flex: 1,
    minHeight: spacing.touchTarget,
    backgroundColor: colors.slate[900],
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.slate[700],
  },
  segmentBtnActive: {
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    borderColor: colors.felt.accent,
  },
  segmentTitle: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  segmentTitleActive: {
    color: colors.white,
    fontWeight: fontWeight.heavy,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    gap: spacing.md,
  },
  settingRowText: {
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.slate[800],
    marginVertical: spacing.lg,
    width: '100%',
  },
  doneBtn: {
    backgroundColor: colors.action.primary,
    minHeight: spacing.touchTarget,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  newGameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: colors.overlay.borderWhiteLight,
    minHeight: spacing.touchTarget,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    width: '100%',
  },
  newGameBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  seedButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  seedActionBtn: {
    flex: 1,
    minHeight: spacing.touchTarget,
    backgroundColor: colors.slate[900],
    borderWidth: 1.5,
    borderColor: colors.slate[700],
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seedActionBtnActive: {
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    borderColor: colors.felt.accent,
  },
  seedActionBtnText: {
    color: colors.white,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  seedActionBtnTextActive: {
    color: colors.white,
    fontWeight: fontWeight.heavy,
  },
  rewardsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.slate[900],
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    minHeight: spacing.touchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.lg,
    width: '100%',
  },
  rewardsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  rewardsBtnText: {
    color: colors.white,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    flexShrink: 1,
  },
  rewardsPointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.overlay.panelDark,
    borderWidth: 1,
    borderColor: colors.slate[700],
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    flexShrink: 0,
  },
  rewardsPointsText: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  saveButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  saveActionBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: spacing.touchTarget,
    backgroundColor: colors.slate[900],
    borderWidth: 1,
    borderColor: colors.slate[700],
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveActionBtnText: {
    color: colors.white,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  saveStatusBox: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  saveStatusSuccess: {
    backgroundColor: colors.overlay.panelDark,
    borderColor: colors.action.successBorder,
  },
  saveStatusError: {
    backgroundColor: colors.overlay.panelDark,
    borderColor: colors.action.destructiveBorder,
  },
  saveStatusText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    textAlign: 'center',
  },
  saveStatusTextSuccess: {
    color: colors.felt.accent,
  },
  saveStatusTextError: {
    color: colors.action.destructiveText,
  },
});
