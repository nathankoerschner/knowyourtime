import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { colors, typography, spacing, borderRadius } from "../theme";

interface DateRangePickerProps {
  startDate: Date;
  endDate: Date;
  onStartDateChange: (date: Date) => void;
  onEndDateChange: (date: Date) => void;
}

export default function DateRangePicker({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}: DateRangePickerProps) {
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const handleStartDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowStartPicker(Platform.OS === "ios");
    if (selectedDate) {
      onStartDateChange(selectedDate);
    }
  };

  const handleEndDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowEndPicker(Platform.OS === "ios");
    if (selectedDate) {
      onEndDateChange(selectedDate);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.dateField}>
        <Text style={styles.label}>Start Date</Text>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowStartPicker(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.dateText}>{formatDate(startDate)}</Text>
        </TouchableOpacity>

        {showStartPicker && (
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={handleStartDateChange}
            maximumDate={endDate}
          />
        )}
      </View>

      <View style={styles.dateField}>
        <Text style={styles.label}>End Date</Text>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowEndPicker(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.dateText}>{formatDate(endDate)}</Text>
        </TouchableOpacity>

        {showEndPicker && (
          <DateTimePicker
            value={endDate}
            mode="date"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={handleEndDateChange}
            minimumDate={startDate}
          />
        )}
      </View>

      {/* Quick select buttons */}
      <View style={styles.quickSelectContainer}>
        <Text style={styles.quickSelectLabel}>Quick Select:</Text>
        <View style={styles.quickSelectButtons}>
          <TouchableOpacity
            style={styles.quickSelectButton}
            onPress={() => {
              const today = new Date();
              onStartDateChange(today);
              onEndDateChange(today);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.quickSelectButtonText}>Today</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickSelectButton}
            onPress={() => {
              const today = new Date();
              const weekAgo = new Date(today);
              weekAgo.setDate(weekAgo.getDate() - 7);
              onStartDateChange(weekAgo);
              onEndDateChange(today);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.quickSelectButtonText}>Last 7 Days</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickSelectButton}
            onPress={() => {
              const today = new Date();
              const monthAgo = new Date(today);
              monthAgo.setMonth(monthAgo.getMonth() - 1);
              onStartDateChange(monthAgo);
              onEndDateChange(today);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.quickSelectButtonText}>Last 30 Days</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickSelectButton}
            onPress={() => {
              const today = new Date();
              const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
              onStartDateChange(firstDay);
              onEndDateChange(today);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.quickSelectButtonText}>This Month</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  dateField: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  dateButton: {
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  dateText: {
    ...typography.body,
    color: colors.text,
  },
  quickSelectContainer: {
    marginTop: spacing.sm,
  },
  quickSelectLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  quickSelectButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  quickSelectButton: {
    backgroundColor: colors.primaryLighter,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  quickSelectButtonText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: "600",
  },
});
