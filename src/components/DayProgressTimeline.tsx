import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Timestamp } from "firebase/firestore";
import { colors, typography, spacing, borderRadius } from "../theme";

interface TimeEntry {
  id: string;
  startTime: Timestamp;
  endTime: Timestamp;
  description: string;
  notes: string;
}

interface Props {
  entries: TimeEntry[];
  dayStartTime: string; // HH:MM format
  dayEndTime: string; // HH:MM format
  currentTime: Date;
}

export default function DayProgressTimeline({
  entries,
  dayStartTime,
  dayEndTime,
  currentTime,
}: Props) {
  // Parse day start and end times
  const [startHour, startMin] = dayStartTime.split(':').map(Number);
  const [endHour, endMin] = dayEndTime.split(':').map(Number);

  // Convert to minutes since midnight
  const dayStartMinutes = startHour * 60 + startMin;
  const dayEndMinutes = endHour * 60 + endMin;
  const dayDurationMinutes = dayEndMinutes - dayStartMinutes;

  // Get current time in minutes since midnight
  const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();

  // Calculate current time position as percentage
  const currentPosition = Math.max(
    0,
    Math.min(
      100,
      ((currentMinutes - dayStartMinutes) / dayDurationMinutes) * 100
    )
  );

  // Filter and process entries within day hours
  const processedEntries = entries
    .map((entry) => {
      const start = entry.startTime.toDate();
      const end = entry.endTime.toDate();

      const startMinutes = start.getHours() * 60 + start.getMinutes();
      const endMinutes = end.getHours() * 60 + end.getMinutes();

      // Calculate overlap with day hours
      const clampedStart = Math.max(startMinutes, dayStartMinutes);
      const clampedEnd = Math.min(endMinutes, dayEndMinutes);

      // Skip if entry is completely outside day hours
      if (clampedEnd <= clampedStart || clampedStart >= dayEndMinutes || clampedEnd <= dayStartMinutes) {
        return null;
      }

      const leftPosition = ((clampedStart - dayStartMinutes) / dayDurationMinutes) * 100;
      const width = ((clampedEnd - clampedStart) / dayDurationMinutes) * 100;

      return {
        ...entry,
        leftPosition,
        width,
        durationMinutes: clampedEnd - clampedStart,
      };
    })
    .filter((entry) => entry !== null);

  // Calculate total tracked hours
  const totalMinutes = processedEntries.reduce(
    (sum, entry) => sum + (entry?.durationMinutes || 0),
    0
  );
  const totalHours = totalMinutes / 60;
  const percentageTracked = (totalMinutes / dayDurationMinutes) * 100;

  // Format time for display
  const formatTime = (time: string) => {
    const [hour, min] = time.split(':').map(Number);
    const period = hour >= 12 ? 'pm' : 'am';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}${period}`;
  };

  // Color palette for segments (cycling through primary shades)
  const segmentColors = [
    colors.primary,
    colors.primaryLight,
    colors.primaryDark,
    colors.accent,
  ];

  return (
    <View style={styles.container}>
      {/* Stats Row */}
      <View style={styles.statsRow}>
        <Text style={styles.statsText}>
          {totalHours.toFixed(1)} hrs tracked
        </Text>
        <Text style={styles.statsSeparator}>•</Text>
        <Text style={styles.statsText}>
          {Math.round(percentageTracked)}% of day
        </Text>
      </View>

      {/* Timeline Container */}
      <View style={styles.timelineContainer}>
        {/* Timeline Track */}
        <View style={styles.timelineTrack}>
          {/* Entry Segments */}
          {processedEntries.map((entry, index) => (
            <View
              key={entry?.id || index}
              style={[
                styles.segment,
                {
                  left: `${entry?.leftPosition}%`,
                  width: `${entry?.width}%`,
                  backgroundColor: segmentColors[index % segmentColors.length],
                },
              ]}
            />
          ))}

          {/* Current Time Indicator */}
          {currentMinutes >= dayStartMinutes && currentMinutes <= dayEndMinutes && (
            <View
              style={[
                styles.currentTimeIndicator,
                { left: `${currentPosition}%` },
              ]}
            >
              <View style={styles.currentTimeDot} />
              <View style={styles.currentTimeLine} />
            </View>
          )}
        </View>

        {/* Time Labels */}
        <View style={styles.timeLabels}>
          <Text style={styles.timeLabel}>{formatTime(dayStartTime)}</Text>
          <Text style={styles.timeLabel}>{formatTime(dayEndTime)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  statsText: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: "600",
  },
  statsSeparator: {
    ...typography.bodySmall,
    color: colors.textLight,
    marginHorizontal: spacing.xs,
  },
  timelineContainer: {
    width: "100%",
  },
  timelineTrack: {
    width: "100%",
    height: 32,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  segment: {
    position: "absolute",
    top: 0,
    bottom: 0,
    borderRadius: borderRadius.sm,
    opacity: 0.8,
  },
  currentTimeIndicator: {
    position: "absolute",
    top: -4,
    bottom: -4,
    width: 2,
    alignItems: "center",
  },
  currentTimeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    position: "absolute",
    top: -2,
    zIndex: 2,
  },
  currentTimeLine: {
    width: 2,
    height: "100%",
    backgroundColor: colors.accent,
    opacity: 0.8,
  },
  timeLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  timeLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: "600",
  },
});
