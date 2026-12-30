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
  fontSize,
  fontWeight,
  modalStyles,
  spacing,
} from '../theme';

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
              <Text style={styles.closeIcon}>✕</Text>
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
                >
                  <Text
                    style={[
                      styles.segmentTitle,
                      settings.drawCount === 1 && styles.segmentTitleActive,
                    ]}
                  >
                    Draw 1
                  </Text>
                  <Text
                    style={[
                      styles.segmentSubtitle,
                      settings.drawCount === 1 && styles.segmentSubtitleActive,
                    ]}
                  >
                    Turn 1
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
                >
                  <Text
                    style={[
                      styles.segmentTitle,
                      settings.drawCount === 3 && styles.segmentTitleActive,
                    ]}
                  >
                    Draw 3
                  </Text>
                  <Text
                    style={[
                      styles.segmentSubtitle,
                      settings.drawCount === 3 && styles.segmentSubtitleActive,
                    ]}
                  >
                    Turn 3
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

            {(onOpenSeedModal || onOpenDailyModal) && (
              <>
                <View style={styles.divider} />
                <View style={styles.settingBlock}>
                  <View style={styles.settingHeader}>
                    <Text style={styles.settingTitle}>Daily Challenge & Seeds</Text>
                    <Text style={styles.settingDescription}>
                      {dailyStreak !== undefined && dailyStreak > 0
                        ? `${dailyStreak} day streak! `
                        : ''}
                      {isDailyChallenge(currentSeed)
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
                        style={styles.dailyChallengeBtn}
                        accessibilityLabel="Play today's daily challenge"
                        accessibilityRole="button"
                      >
                        <Text style={styles.dailyChallengeBtnText}>Daily Challenge</Text>
                      </TouchableOpacity>
                    )}

                    {onOpenDailyModal && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose();
                          onOpenDailyModal();
                        }}
                        style={styles.calendarModalBtn}
                        accessibilityLabel="View daily challenges calendar and history"
                        accessibilityRole="button"
                      >
                        <Text style={styles.calendarModalBtnText}>Calendar</Text>
                      </TouchableOpacity>
                    )}

                    {onOpenSeedModal && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose();
                          onOpenSeedModal();
                        }}
                        style={[styles.seedModalBtn, onPlayDailyChallenge ? { flex: 1 } : null]}
                        accessibilityLabel="Manage seed and challenge"
                        accessibilityRole="button"
                      >
                        <Text style={styles.seedModalBtnText}>Custom Seed</Text>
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
                  <Text style={styles.rewardsBtnText}>
                    {points !== undefined
                      ? `Themes & Rewards Shop (🪙 ${points})`
                      : 'Themes & Rewards Shop'}
                  </Text>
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
                        style={styles.exportBtn}
                        accessibilityLabel="Export save data"
                        accessibilityRole="button"
                      >
                        <Text style={styles.exportBtnText}>Export Save</Text>
                      </TouchableOpacity>
                    )}

                    {onImportSave && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={onImportSave}
                        style={styles.importBtn}
                        accessibilityLabel="Import save data"
                        accessibilityRole="button"
                      >
                        <Text style={styles.importBtnText}>Import Save</Text>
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
  closeIcon: {
    color: colors.slate[400],
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  scrollContent: {
    width: '100%',
    marginBottom: spacing.lg,
  },
  content: {
    width: '100%',
    paddingBottom: spacing.xs,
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
    backgroundColor: colors.slate[800],
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.slate[700],
  },
  segmentBtnActive: {
    backgroundColor: colors.felt.surface,
    borderColor: colors.action.successBorder,
  },
  segmentTitle: {
    color: colors.slate[300],
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  segmentTitleActive: {
    color: colors.white,
    fontWeight: fontWeight.heavy,
  },
  segmentSubtitle: {
    color: colors.slate[400],
    fontSize: fontSize.subtext,
    fontWeight: fontWeight.medium,
    marginTop: 2,
  },
  segmentSubtitleActive: {
    color: colors.felt.textMuted,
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
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    width: '100%',
    alignItems: 'center',
  },
  doneText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  newGameBtn: {
    backgroundColor: colors.felt.surface,
    borderWidth: 1,
    borderColor: colors.action.successBorder,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newGameBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  seedModalBtn: {
    backgroundColor: colors.slate[800],
    borderWidth: 1,
    borderColor: colors.felt.surface,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seedModalBtnText: {
    color: colors.felt.accent,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  seedButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  dailyChallengeBtn: {
    flex: 1,
    backgroundColor: colors.felt.surface,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyChallengeBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  calendarModalBtn: {
    backgroundColor: colors.slate[800],
    borderWidth: 1,
    borderColor: colors.action.info,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarModalBtnText: {
    color: colors.action.info,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  rewardsBtn: {
    backgroundColor: colors.slate[800],
    borderWidth: 1,
    borderColor: colors.hint.sourceBorder,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  rewardsBtnText: {
    color: colors.hint.sourceBorder,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  saveButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  exportBtn: {
    flex: 1,
    backgroundColor: colors.slate[800],
    borderWidth: 1,
    borderColor: colors.action.successBorder,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportBtnText: {
    color: colors.felt.accent,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  importBtn: {
    flex: 1,
    backgroundColor: colors.slate[800],
    borderWidth: 1,
    borderColor: colors.action.info,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtnText: {
    color: colors.action.info,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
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
