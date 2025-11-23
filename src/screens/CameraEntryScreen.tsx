import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "../auth/AuthContext";
import { db } from "../firebase";
import { collection, addDoc, Timestamp, doc, getDoc } from "firebase/firestore";
import { colors, typography, spacing, borderRadius, shadows } from "../theme";
import { analyzeSchedulePhoto, ExtractedEvent } from "../openai";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { AppStackParamList } from "../types";
import TagSelector from "../components/TagSelector";

type Props = NativeStackScreenProps<AppStackParamList, "CameraEntry">;

interface EditableEvent extends ExtractedEvent {
  id: string;
  selected: boolean;
}

export default function CameraEntryScreen({ navigation, route }: Props) {
  const { user } = useAuth();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [events, setEvents] = useState<EditableEvent[]>([]);
  const [saving, setSaving] = useState(false);
  const [userTags, setUserTags] = useState<string[]>([]);
  const [cameraLaunched, setCameraLaunched] = useState(false);

  useEffect(() => {
    loadUserTags();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      // If photo data is passed via navigation params, auto-analyze it
      if (route.params?.imageUri && route.params?.base64Image) {
        setImageUri(route.params.imageUri);
        analyzeImage(route.params.base64Image);
      } else if (!cameraLaunched && !imageUri) {
        // No photo provided and camera hasn't been launched yet, open camera
        setCameraLaunched(true);
        setTimeout(() => {
          openCamera();
        }, 100);
      }
    }, [route.params, cameraLaunched, imageUri])
  );

  const openCamera = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0] && result.assets[0].base64) {
        setImageUri(result.assets[0].uri);
        await analyzeImage(result.assets[0].base64);
      } else {
        // User cancelled, go back
        navigation.goBack();
      }
    } catch (error) {
      console.error("Error opening camera:", error);
      Alert.alert("Error", "Failed to open camera");
      navigation.goBack();
    }
  };

  const loadUserTags = async () => {
    if (!user) return;

    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists() && userDoc.data().tags) {
        setUserTags(userDoc.data().tags as string[]);
      }
    } catch (error) {
      console.error("Error loading user tags:", error);
    }
  };


  const analyzeImage = async (base64Image: string) => {
    try {
      setAnalyzing(true);
      const result = await analyzeSchedulePhoto(base64Image, userTags);

      if (result.success && result.events.length > 0) {
        const editableEvents: EditableEvent[] = result.events.map(
          (event, index) => ({
            ...event,
            id: `event-${index}`,
            selected: true,
          }),
        );
        setEvents(editableEvents);
      } else {
        Alert.alert(
          "No Events Found",
          result.error || "Could not extract events from the image",
        );
      }
    } catch (error) {
      console.error("Error analyzing image:", error);
      Alert.alert("Error", "Failed to analyze image");
    } finally {
      setAnalyzing(false);
    }
  };

  const updateEvent = (id: string, field: keyof ExtractedEvent, value: any) => {
    setEvents((prev) =>
      prev.map((event) =>
        event.id === id ? { ...event, [field]: value } : event,
      ),
    );
  };

  const toggleEventSelection = (id: string) => {
    setEvents((prev) =>
      prev.map((event) =>
        event.id === id ? { ...event, selected: !event.selected } : event,
      ),
    );
  };

  const saveEvents = async () => {
    if (!user) {
      Alert.alert("Error", "You must be logged in to save entries");
      return;
    }

    const selectedEvents = events.filter((event) => event.selected);

    if (selectedEvents.length === 0) {
      Alert.alert(
        "No Events Selected",
        "Please select at least one event to save",
      );
      return;
    }

    try {
      setSaving(true);

      // Get today's date
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, "0");
      const day = String(today.getDate()).padStart(2, "0");

      let savedCount = 0;

      for (const event of selectedEvents) {
        // Validate time format
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (
          !timeRegex.test(event.startTime) ||
          !timeRegex.test(event.endTime)
        ) {
          console.warn(`Invalid time format for event: ${event.title}`);
          continue;
        }

        // Create date strings
        const startDateStr = `${year}-${month}-${day}T${event.startTime}:00`;
        const endDateStr = `${year}-${month}-${day}T${event.endTime}:00`;

        const startDate = new Date(startDateStr);
        const endDate = new Date(endDateStr);

        // Validate dates
        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          console.warn(`Invalid dates for event: ${event.title}`);
          continue;
        }

        if (endDate <= startDate) {
          console.warn(`End time before start time for event: ${event.title}`);
          continue;
        }

        // Create entry data
        const entryData = {
          startTime: Timestamp.fromDate(startDate),
          endTime: Timestamp.fromDate(endDate),
          description: event.title,
          notes: event.description,
          tags: event.tags,
          createdAt: Timestamp.now(),
        };

        // Save to Firestore
        const collectionRef = collection(db, "users", user.uid, "timeEntries");
        await addDoc(collectionRef, entryData);
        savedCount++;
      }

      if (savedCount > 0) {
        Alert.alert(
          "Success",
          `${savedCount} time ${savedCount === 1 ? "entry" : "entries"} saved successfully`,
          [
            {
              text: "OK",
              onPress: () => navigation.goBack(),
            },
          ],
        );
      } else {
        Alert.alert("Error", "No valid entries could be saved");
      }
    } catch (error) {
      console.error("Error saving events:", error);
      Alert.alert("Error", "Failed to save time entries");
    } finally {
      setSaving(false);
    }
  };

  const renderEvent = (event: EditableEvent, index: number) => (
    <View key={event.id} style={styles.eventCard}>
      <View style={styles.eventHeader}>
        <TouchableOpacity
          style={styles.checkbox}
          onPress={() => toggleEventSelection(event.id)}
        >
          <View
            style={[
              styles.checkboxBox,
              event.selected && styles.checkboxBoxSelected,
            ]}
          >
            {event.selected && <Text style={styles.checkmark}>✓</Text>}
          </View>
        </TouchableOpacity>
        <Text style={styles.eventNumber}>Event {index + 1}</Text>
      </View>

      <View style={styles.eventField}>
        <Text style={styles.fieldLabel}>Title</Text>
        <TextInput
          style={styles.fieldInput}
          value={event.title}
          onChangeText={(text) => updateEvent(event.id, "title", text)}
          placeholder="Event title"
          placeholderTextColor={colors.textLight}
        />
      </View>

      <View style={styles.eventField}>
        <Text style={styles.fieldLabel}>Description</Text>
        <TextInput
          style={[styles.fieldInput, styles.multilineInput]}
          value={event.description}
          onChangeText={(text) => updateEvent(event.id, "description", text)}
          placeholder="Event description"
          placeholderTextColor={colors.textLight}
          multiline
          numberOfLines={3}
        />
      </View>

      <View style={styles.timeRow}>
        <View style={styles.timeField}>
          <Text style={styles.fieldLabel}>Start Time</Text>
          <TextInput
            style={styles.fieldInput}
            value={event.startTime}
            onChangeText={(text) => updateEvent(event.id, "startTime", text)}
            placeholder="09:00"
            placeholderTextColor={colors.textLight}
          />
        </View>
        <View style={styles.timeField}>
          <Text style={styles.fieldLabel}>End Time</Text>
          <TextInput
            style={styles.fieldInput}
            value={event.endTime}
            onChangeText={(text) => updateEvent(event.id, "endTime", text)}
            placeholder="10:00"
            placeholderTextColor={colors.textLight}
          />
        </View>
      </View>

      {user && (
        <TagSelector
          selectedTags={event.tags}
          onTagsChange={(newTags) => updateEvent(event.id, "tags", newTags)}
          userId={user.uid}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView style={styles.scrollView}>
          <View style={styles.content}>
            {analyzing ? (
              <View style={styles.analyzingContainer}>
                <Image source={{ uri: imageUri }} style={styles.previewImage} />
                <View style={styles.analyzingOverlay}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.analyzingText}>
                    Transcribing your logs...
                  </Text>
                </View>
              </View>
            ) : events.length > 0 ? (
              <>
                <View style={styles.resultsHeader}>
                  <Image
                    source={{ uri: imageUri }}
                    style={styles.thumbnailImage}
                  />
                  <View style={styles.resultsHeaderText}>
                    <Text style={styles.resultsTitle}>
                      {events.length} Events Found
                    </Text>
                    <Text style={styles.resultsSubtitle}>
                      Review and edit before saving
                    </Text>
                  </View>
                </View>

                {events.map((event, index) => renderEvent(event, index))}

                <TouchableOpacity
                  style={[styles.saveButton, saving && styles.buttonDisabled]}
                  onPress={saveEvents}
                  disabled={saving}
                  activeOpacity={0.8}
                >
                  <Text style={styles.saveButtonText}>
                    {saving ? "Saving..." : "Save Selected Events"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.retakeButton}
                  onPress={() => {
                    setImageUri(null);
                    setEvents([]);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.retakeButtonText}>
                    Take Another Photo
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  analyzingContainer: {
    position: "relative",
    width: "100%",
    aspectRatio: 3 / 4,
  },
  previewImage: {
    width: "100%",
    height: "100%",
    borderRadius: borderRadius.lg,
    resizeMode: "cover",
    backgroundColor: colors.surfaceDark,
  },
  analyzingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
    borderRadius: borderRadius.lg,
    justifyContent: "center",
    alignItems: "center",
  },
  analyzingText: {
    ...typography.body,
    color: colors.textInverted,
    marginTop: spacing.md,
  },
  resultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  thumbnailImage: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.md,
    resizeMode: "cover",
    backgroundColor: colors.surfaceDark,
  },
  resultsHeaderText: {
    flex: 1,
    marginLeft: spacing.md,
  },
  resultsTitle: {
    ...typography.h4,
    color: colors.text,
    marginBottom: spacing.xs / 2,
  },
  resultsSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  eventCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  eventHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  checkbox: {
    marginRight: spacing.sm,
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxBoxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: colors.textInverted,
    fontSize: 16,
    fontWeight: "600",
  },
  eventNumber: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  eventField: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  fieldInput: {
    backgroundColor: colors.background,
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
  timeRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  timeField: {
    flex: 1,
  },
  saveButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.md,
    ...shadows.md,
  },
  buttonDisabled: {
    backgroundColor: colors.borderDark,
  },
  saveButtonText: {
    ...typography.button,
    color: colors.textInverted,
  },
  retakeButton: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  retakeButtonText: {
    ...typography.button,
    color: colors.text,
  },
});
