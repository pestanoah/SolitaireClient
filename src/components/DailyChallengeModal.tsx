import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  calculateDailyStreak,
  DailyChallengeHistory,
  extractDailyDate,
  formatDateKey,
  getMonthCalendarData,
  isDateCompleted,
  isFutureDate,
  parseDateKey,
} from '../engine/daily';
import { getDailyChallengeSeed } from '../engine/deck';
import {
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  modalStyles,
  spacing,
} from '../theme';
import { Icon } from './Icon';

export interface DailyChallengeModalProps {
  visible: boolean;
  dailyHistory: DailyChallengeHistory;
  currentSeed?: string;
  onClose: () => void;
  onPlayChallenge: (dateStr: string, seed: string) => void;
  referenceDate?: Date;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const SHORT_WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatElapsed(totalSecs: number): string {
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function formatSelectedDateLabel(date: Date, isToday: boolean, referenceDate: Date): string {
  const weekday = SHORT_WEEKDAY_NAMES[date.getDay()];
  const month = SHORT_MONTH_NAMES[date.getMonth()];
  const day = date.getDate();
  const yearSuffix =
    date.getFullYear() !== referenceDate.getFullYear() ? `, ${date.getFullYear()}` : '';
  return `${weekday}, ${month} ${day}${yearSuffix}${isToday ? ' (Today)' : ''}`;
}

export const DailyChallengeModal: React.FC<DailyChallengeModalProps> = ({
  visible,
  dailyHistory,
  currentSeed,
  onClose,
  onPlayChallenge,
  referenceDate = new Date(),
}) => {
  const todayKey = useMemo(() => formatDateKey(referenceDate), [referenceDate]);

  // Initial selected date defaults to current active challenge date or today
  const initialTargetKey = useMemo(() => {
    const seedDate = currentSeed ? extractDailyDate(currentSeed) : null;
    return seedDate || todayKey;
  }, [currentSeed, todayKey]);

  const [selectedDate, setSelectedDate] = useState<string>(initialTargetKey);

  // Month and Year view for calendar navigation
  const initialDate = parseDateKey(selectedDate || initialTargetKey);
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());

  // Automatically focus on the active challenge date whenever the modal becomes visible
  useEffect(() => {
    if (visible) {
      const activeDateKey = (currentSeed ? extractDailyDate(currentSeed) : null) || todayKey;
      setSelectedDate(activeDateKey);
      const activeDateObj = parseDateKey(activeDateKey);
      setViewYear(activeDateObj.getFullYear());
      setViewMonth(activeDateObj.getMonth());
    }
  }, [visible, currentSeed, todayKey]);

  const streakInfo = useMemo(
    () => calculateDailyStreak(dailyHistory, referenceDate),
    [dailyHistory, referenceDate]
  );

  const calendarData = useMemo(
    () => getMonthCalendarData(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  if (!visible) return null;

  const isNextMonthDisabled =
    viewYear > referenceDate.getFullYear() ||
    (viewYear === referenceDate.getFullYear() && viewMonth >= referenceDate.getMonth());

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (isNextMonthDisabled) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleJumpToToday = () => {
    const today = parseDateKey(todayKey);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayKey);
  };

  const selectedRecord = dailyHistory[selectedDate];
  const isSelectedCompleted = isDateCompleted(selectedDate, dailyHistory);
  const isSelectedFuture = isFutureDate(selectedDate, referenceDate);
  const isSelectedToday = selectedDate === todayKey;
  const selectedDateObj = parseDateKey(selectedDate);
  const selectedDateLabel = formatSelectedDateLabel(
    selectedDateObj,
    isSelectedToday,
    referenceDate
  );

  const handleStartSelectedChallenge = () => {
    if (isSelectedFuture) return;
    const seed = getDailyChallengeSeed(selectedDateObj);
    onPlayChallenge(selectedDate, seed);
    onClose();
  };

  // Build padded 7-column calendar rows
  const calendarCells: Array<{ day: number | null; dateKey: string | null }> = [];
  for (let i = 0; i < calendarData.firstDayOfWeek; i++) {
    calendarCells.push({ day: null, dateKey: null });
  }
  for (let d = 1; d <= calendarData.daysInMonth; d++) {
    const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarCells.push({ day: d, dateKey });
  }
  while (calendarCells.length % 7 !== 0) {
    calendarCells.push({ day: null, dateKey: null });
  }

  const calendarWeeks: Array<Array<{ day: number | null; dateKey: string | null }>> = [];
  for (let i = 0; i < calendarCells.length; i += 7) {
    calendarWeeks.push(calendarCells.slice(i, i + 7));
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={modalStyles.backdropMedium}>
        <Pressable
          style={modalStyles.backdropPressable}
          onPress={onClose}
          accessibilityLabel="Close daily challenge modal"
          accessibilityRole="button"
        />

        <View style={[modalStyles.cardBase, modalStyles.cardDark, styles.modalCard]}>
          <ScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTextGroup}>
                <Text style={styles.title}>Daily Challenges</Text>
                <Text style={styles.headerSubtitle}>
                  Complete daily deals to build your streak
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onClose}
                style={styles.closeIconBtn}
                accessibilityLabel="Close daily challenges"
                accessibilityRole="button"
              >
                <Icon name="close" size={20} color={colors.white} />
              </TouchableOpacity>
            </View>

            {/* Streak & Completion Summary Strip */}
            <View style={styles.streakBanner}>
              <View style={styles.streakItem}>
                <Text style={[styles.streakValue, styles.streakValueCurrent]}>
                  {streakInfo.currentStreak}
                </Text>
                <Text style={styles.streakLabel}>Streak</Text>
              </View>

              <View style={styles.streakDivider} />

              <View style={styles.streakItem}>
                <Text style={styles.streakValue}>{streakInfo.longestStreak}</Text>
                <Text style={styles.streakLabel}>Best</Text>
              </View>

              <View style={styles.streakDivider} />

              <View style={styles.streakItem}>
                <Text style={[styles.streakValue, styles.streakValueWon]}>
                  {streakInfo.totalCompleted}
                </Text>
                <Text style={styles.streakLabel}>Won</Text>
              </View>
            </View>

            {/* Calendar Section */}
            <View style={styles.calendarSection}>
              {/* Month Navigation */}
              <View style={styles.monthNavRow}>
                <Text style={styles.monthNavTitle} numberOfLines={1}>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </Text>

                <View style={styles.monthNavActions}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleJumpToToday}
                    style={styles.todayBtn}
                    accessibilityLabel="Jump to today"
                    accessibilityRole="button"
                  >
                    <Text style={styles.todayBtnText}>Today</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handlePrevMonth}
                    style={styles.navArrowBtn}
                    accessibilityLabel="Previous month"
                    accessibilityRole="button"
                  >
                    <Icon name="chevron_left" size={20} color={colors.white} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={isNextMonthDisabled ? 1 : 0.7}
                    onPress={handleNextMonth}
                    disabled={isNextMonthDisabled}
                    style={[
                      styles.navArrowBtn,
                      isNextMonthDisabled && styles.navArrowBtnDisabled,
                    ]}
                    accessibilityLabel="Next month"
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isNextMonthDisabled }}
                  >
                    <Icon
                      name="chevron_right"
                      size={20}
                      color={
                        isNextMonthDisabled ? 'rgba(148, 163, 184, 0.35)' : colors.white
                      }
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Weekday Headers */}
              <View style={styles.weekdaysRow}>
                {WEEKDAY_HEADERS.map((weekday) => (
                  <Text key={weekday} style={styles.weekdayText}>
                    {weekday}
                  </Text>
                ))}
              </View>

              {/* Calendar Grid */}
              <View style={styles.calendarGrid}>
                {calendarWeeks.map((week, weekIdx) => (
                  <View key={`week-${weekIdx}`} style={styles.calendarWeekRow}>
                    {week.map((cell, cellIdx) => {
                      if (cell.day === null || cell.dateKey === null) {
                        return (
                          <View
                            key={`empty-${weekIdx}-${cellIdx}`}
                            style={styles.emptyDayCell}
                          />
                        );
                      }

                      const cellKey = cell.dateKey;
                      const isCompleted = isDateCompleted(cellKey, dailyHistory);
                      const isSelected = cellKey === selectedDate;
                      const isToday = cellKey === todayKey;
                      const isFuture = isFutureDate(cellKey, referenceDate);

                      return (
                        <TouchableOpacity
                          key={cellKey}
                          activeOpacity={isFuture ? 1 : 0.7}
                          disabled={isFuture}
                          onPress={() => setSelectedDate(cellKey)}
                          style={[
                            styles.dayCell,
                            isCompleted && !isToday && styles.dayCellCompleted,
                            isToday && styles.dayCellToday,
                            isSelected && !isToday && styles.dayCellSelected,
                            isSelected && !isToday && !isCompleted && styles.dayCellSelectedUncompleted,
                            isFuture && styles.dayCellFuture,
                          ]}
                          accessibilityLabel={`${MONTH_NAMES[viewMonth]} ${cell.day}, ${viewYear}. ${
                            isFuture
                              ? 'Upcoming.'
                              : isCompleted
                                ? 'Completed.'
                                : 'Not played.'
                          }${isToday ? ' Today.' : ''}${isSelected ? ' Selected.' : ''}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected, disabled: isFuture }}
                        >
                          <Text
                            style={[
                              styles.dayNumberText,
                              isCompleted && !isToday && styles.dayNumberCompleted,
                              isFuture && styles.dayNumberFuture,
                            ]}
                          >
                            {cell.day}
                          </Text>
                          {!isFuture && isCompleted && (
                            <View style={[styles.dayDot, styles.dayDotCompleted]} />
                          )}
                          {!isFuture && !isCompleted && isToday && (
                            <View style={[styles.dayDot, styles.dayDotToday]} />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
              </View>

              {/* Compact Legend */}
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.dayDotCompleted]} />
                  <Text style={styles.legendText}>Completed</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.dayDotToday]} />
                  <Text style={styles.legendText}>Today</Text>
                </View>
              </View>
            </View>

            {/* Flattened Selected Day Action Footer */}
            <View style={styles.footer}>
              <View style={styles.selectedSummaryRow}>
                <View style={styles.selectedDateGroup}>
                  <Text style={styles.selectedDateLabel}>{selectedDateLabel}</Text>
                  <Text style={styles.selectedSeedLabel}>#{selectedDate}</Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    isSelectedCompleted && styles.statusPillCompleted,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      isSelectedCompleted && styles.statusPillTextCompleted,
                    ]}
                  >
                    {isSelectedCompleted ? 'Completed' : 'Not Played'}
                  </Text>
                </View>
              </View>

              {isSelectedCompleted && selectedRecord && (
                <View style={styles.completedStatsRow}>
                  <View style={styles.completedStatItem}>
                    <Text style={styles.completedStatValue}>{selectedRecord.score}</Text>
                    <Text style={styles.completedStatLabel}>Score</Text>
                  </View>
                  <View style={styles.completedStatDivider} />
                  <View style={styles.completedStatItem}>
                    <Text style={styles.completedStatValue}>{selectedRecord.moves}</Text>
                    <Text style={styles.completedStatLabel}>Moves</Text>
                  </View>
                  <View style={styles.completedStatDivider} />
                  <View style={styles.completedStatItem}>
                    <Text style={styles.completedStatValue}>
                      {formatElapsed(selectedRecord.elapsedSeconds)}
                    </Text>
                    <Text style={styles.completedStatLabel}>Time</Text>
                  </View>
                </View>
              )}

              <Pressable
                disabled={isSelectedFuture}
                onPress={handleStartSelectedChallenge}
                style={({ pressed }) => [
                  styles.playChallengeBtn,
                  pressed && !isSelectedFuture && styles.playChallengeBtnPressed,
                  isSelectedFuture && styles.playChallengeBtnDisabled,
                ]}
                accessibilityLabel={
                  isSelectedCompleted ? 'Replay daily challenge' : 'Play daily challenge'
                }
                accessibilityRole="button"
                accessibilityState={{ disabled: isSelectedFuture }}
              >
                <Icon name="play_arrow" size={20} color={colors.white} />
                <Text style={styles.playChallengeLabel}>
                  {isSelectedCompleted ? 'Replay Challenge' : 'Play Daily Challenge'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalCard: {
    maxWidth: 366,
    maxHeight: '92%',
    padding: spacing.xxl,
    borderRadius: borderRadius.modal,
    alignItems: 'stretch',
  },
  scrollView: {
    width: '100%',
  },
  scrollContent: {
    alignItems: 'stretch',
    gap: spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  headerTextGroup: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontFamily: fontFamily.title,
    color: colors.white,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    lineHeight: 30,
  },
  headerSubtitle: {
    fontFamily: fontFamily.caption,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
  },
  closeIconBtn: {
    minWidth: spacing.touchTarget,
    minHeight: spacing.touchTarget,
    borderRadius: borderRadius.full,
    backgroundColor: colors.overlay.whiteFillLight,
    borderWidth: 1,
    borderColor: colors.slate[700],
    justifyContent: 'center',
    alignItems: 'center',
  },
  streakBanner: {
    flexDirection: 'row',
    backgroundColor: colors.overlay.panelDark,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  streakItem: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  streakValue: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
    lineHeight: 22,
  },
  streakValueCurrent: {
    color: colors.hint.targetBorder,
  },
  streakValueWon: {
    color: colors.felt.accent,
  },
  streakLabel: {
    fontFamily: fontFamily.caption,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.wide,
    lineHeight: 12,
  },
  streakDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.slate[700],
  },
  calendarSection: {
    gap: spacing.md,
  },
  monthNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  monthNavTitle: {
    fontFamily: fontFamily.heading,
    color: colors.white,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    flexShrink: 1,
  },
  monthNavActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  todayBtn: {
    minHeight: spacing.touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayBtnText: {
    fontFamily: fontFamily.label,
    color: colors.hint.targetBorder,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  navArrowBtn: {
    minWidth: spacing.touchTarget,
    minHeight: spacing.touchTarget,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navArrowBtnDisabled: {
    opacity: 0.5,
  },
  weekdaysRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.caption,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
  },
  calendarGrid: {
    gap: spacing.xs,
  },
  calendarWeekRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  emptyDayCell: {
    flex: 1,
    minHeight: spacing.touchTarget,
  },
  dayCell: {
    flex: 1,
    minHeight: spacing.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.transparent,
    gap: spacing.xs,
  },
  dayCellCompleted: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.4)',
  },
  dayCellToday: {
    backgroundColor: colors.hint.targetBg,
    borderWidth: 2,
    borderColor: colors.hint.targetBorder,
  },
  dayCellSelected: {
    borderWidth: 2,
    borderColor: colors.card.selectedBorder,
  },
  dayCellSelectedUncompleted: {
    backgroundColor: colors.overlay.whiteFillLight,
  },
  dayCellFuture: {
    borderColor: colors.transparent,
  },
  dayNumberText: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
    lineHeight: 14,
  },
  dayNumberCompleted: {
    color: colors.felt.accent,
  },
  dayNumberFuture: {
    color: 'rgba(148, 163, 184, 0.4)',
  },
  dayDot: {
    width: 6,
    height: 6,
    borderRadius: borderRadius.full,
  },
  dayDotCompleted: {
    backgroundColor: colors.action.successBorder,
  },
  dayDotToday: {
    backgroundColor: colors.hint.targetBorder,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl,
    paddingTop: spacing.xs,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
  },
  legendText: {
    fontFamily: fontFamily.caption,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
  },
  footer: {
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.slate[700],
    gap: spacing.xl,
  },
  selectedSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  selectedDateGroup: {
    flex: 1,
    gap: spacing.xs,
  },
  selectedDateLabel: {
    fontFamily: fontFamily.body,
    color: colors.white,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    lineHeight: 18,
  },
  selectedSeedLabel: {
    fontFamily: fontFamily.mono,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  statusPill: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: colors.overlay.panelDark,
    borderWidth: 1,
    borderColor: colors.slate[700],
  },
  statusPillCompleted: {
    borderColor: 'rgba(52, 211, 153, 0.4)',
  },
  statusPillText: {
    fontFamily: fontFamily.caption,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
  },
  statusPillTextCompleted: {
    color: colors.felt.accent,
  },
  completedStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.overlay.panelDark,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.sm,
  },
  completedStatItem: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
  },
  completedStatValue: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  completedStatLabel: {
    fontFamily: fontFamily.caption,
    color: colors.slate[400],
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.wide,
  },
  completedStatDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.slate[700],
  },
  playChallengeBtn: {
    width: '100%',
    minHeight: spacing.touchTarget,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.action.primaryHover,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  playChallengeBtnPressed: {
    backgroundColor: colors.action.primary,
  },
  playChallengeBtnDisabled: {
    opacity: 0.4,
  },
  playChallengeLabel: {
    fontFamily: fontFamily.label,
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
