import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { db } from "../firebase";
import { doc, updateDoc, Timestamp } from "firebase/firestore";
import { colors, typography, spacing, borderRadius } from "../theme";
import TagSelector from "./TagSelector";

interface TimeEntry {
  id: string;
  startTime: Timestamp;
  endTime: Timestamp;
  description: string;
  notes: string;
  tags: string[];
  createdAt: Timestamp;
}

interface Props {
  visible: boolean;
  entry: TimeEntry | null;
  userId: string;
  onClose: () => void;
  onSave: () => void;
}

export default function EditEntryModal({ visible, entry, userId, onClose, onSave }: Props) {
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (entry) {
      // Pre-populate form with entry data
      const start = entry.startTime.toDate();
      const end = entry.endTime.toDate();

      const formatTime = (date: Date) => {
        const hours = String(date.getHours()).padStart(2, "0");
        const minutes = String(date.getMinutes()).padStart(2, "0");
        return `${hours}:${minutes}`;
      };

      setStartTime(formatTime(start));
      setEndTime(formatTime(end));
      setDescription(entry.description);
      setNotes(entry.notes || "");
      setSelectedTags(entry.tags || []);
    }
  }, [entry]);

  const handleSave = async () => {
    if (!entry || !userId) return;

    // Validation
    if (!startTime || !endTime || !description) {
      Alert.alert("Error", "Please fill in start time, end time, and description");
      return;
    }

    // Validate time format
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
      Alert.alert("Error", "Please use HH:MM format for times (e.g., 09:30)");
      return;
    }

    try {
      setLoading(true);

      // Get the original date from the entry
      const originalDate = entry.startTime.toDate();
      const year = originalDate.getFullYear();
      const month = String(originalDate.getMonth() + 1).padStart(2, "0");
      const day = String(originalDate.getDate()).padStart(2, "0");

      // Parse times
      const [startHour, startMin] = startTime.split(":").map(Number);
      const [endHour, endMin] = endTime.split(":").map(Number);

      // Create date strings
      const startDateStr = `${year}-${month}-${day}T${String(startHour).padStart(2, "0")}:${String(startMin).padStart(2, "0")}:00`;
      const endDateStr = `${year}-${month}-${day}T${String(endHour).padStart(2, "0")}:${String(endMin).padStart(2, "0")}:00`;

      const startDate = new Date(startDateStr);
      const endDate = new Date(endDateStr);

      // Validate dates
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        Alert.alert("Error", "Invalid time format");
        return;
      }

      if (endDate <= startDate) {
        Alert.alert("Error", "End time must be after start time");
        return;
      }

      // Update entry in Firestore
      const entryRef = doc(db, "users", userId, "timeEntries", entry.id);
      await updateDoc(entryRef, {
        startTime: Timestamp.fromDate(startDate),
        endTime: Timestamp.fromDate(endDate),
        description,
        notes,
        tags: selectedTags,
      });

      Alert.alert("Success", "Entry updated successfully");
      onSave();
    } catch (error: any) {
      console.error("Error updating entry:", error);
      Alert.alert("Error", "Failed to update entry");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.header}>
              <Text style={styles.title}>Edit Entry</Text>
              <TouchableOpacity onPress={handleClose} disabled={loading}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form}>
              <View style={styles.timeRow}>
                <View style={styles.timeField}>
                  <Text style={styles.label}>Start Time</Text>
                  <TextInput
                    style={styles.input}
                    value={startTime}
                    onChangeText={setStartTime}
                    placeholder="09:00"
                    placeholderTextColor={colors.textLight}
                    keyboardType="numbers-and-punctuation"
                    editable={!loading}
                  />
                </View>

                <View style={styles.timeField}>
                  <Text style={styles.label}>End Time</Text>
                  <TextInput
                    style={styles.input}
                    value={endTime}
                    onChangeText={setEndTime}
                    placeholder="17:00"
                    placeholderTextColor={colors.textLight}
                    keyboardType="numbers-and-punctuation"
                    editable={!loading}
                  />
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  style={[styles.input, styles.multilineInput]}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Work on project"
                  placeholderTextColor={colors.textLight}
                  multiline
                  editable={!loading}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Notes (optional)</Text>
                <TextInput
                  style={[styles.input, styles.multilineInput]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Additional notes..."
                  placeholderTextColor={colors.textLight}
                  multiline
                  numberOfLines={3}
                  editable={!loading}
                />
              </View>

              <TagSelector
                selectedTags={selectedTags}
                onTagsChange={setSelectedTags}
                userId={userId}
              />
            </ScrollView>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={handleClose}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.saveButton, loading && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.saveButtonText}>
                  {loading ? "Saving..." : "Save"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: "90%",
    maxHeight: "90%",
  },
  modalContent: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.lg,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  title: {
    ...typography.h3,
    color: colors.text,
  },
  closeButton: {
    ...typography.h3,
    color: colors.textSecondary,
    padding: spacing.xs,
  },
  form: {
    padding: spacing.lg,
    maxHeight: 500,
  },
  timeRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  timeField: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...typography.body,
    color: colors.text,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  buttonRow: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  button: {
    flex: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  cancelButtonText: {
    ...typography.button,
    color: colors.text,
  },
  saveButton: {
    backgroundColor: colors.primary,
  },
  saveButtonText: {
    ...typography.button,
    color: colors.textInverted,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
