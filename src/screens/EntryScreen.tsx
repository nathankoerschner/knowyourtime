import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { useAuth } from "../auth/AuthContext";
import { db } from "../firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { colors, typography, spacing, borderRadius, shadows } from "../theme";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AppStackParamList } from "../types";
import TagSelector from "../components/TagSelector";

type Props = NativeStackScreenProps<AppStackParamList, "Entry">;

export default function EntryScreen({ navigation }: Props) {
    const { user } = useAuth();
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [description, setDescription] = useState("");
    const [notes, setNotes] = useState("");
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async () => {
        if (!user) {
            Alert.alert("Error", "You must be logged in to create an entry");
            return;
        }

        if (!db) {
            Alert.alert("Error", "Database not initialized");
            return;
        }

        if (!startTime || !endTime || !description) {
            Alert.alert(
                "Error",
                "Please fill in start time, end time, and description",
            );
            return;
        }

        // Validate time format (HH:MM)
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
            Alert.alert(
                "Error",
                "Please use HH:MM format for times (e.g., 09:00, 17:30)",
            );
            return;
        }

        try {
            setLoading(true);

            // Get today's date in local timezone
            const today = new Date();
            const year = today.getFullYear();
            const month = String(today.getMonth() + 1).padStart(2, "0");
            const day = String(today.getDate()).padStart(2, "0");

            // Parse the time strings and combine with today's date
            // Using local timezone explicitly
            const startDateStr = `${year}-${month}-${day}T${startTime}:00`;
            const endDateStr = `${year}-${month}-${day}T${endTime}:00`;

            const startDate = new Date(startDateStr);
            const endDate = new Date(endDateStr);

            // Validate dates are valid
            if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
                Alert.alert("Error", "Invalid date/time. Please check your input.");
                setLoading(false);
                return;
            }

            // Validate that end time is after start time
            if (endDate <= startDate) {
                Alert.alert("Error", "End time must be after start time");
                setLoading(false);
                return;
            }

            // Convert to Timestamps
            const startTimestamp = Timestamp.fromDate(startDate);
            const endTimestamp = Timestamp.fromDate(endDate);

            // Prepare the data (no userId needed, it's in the collection path)
            const entryData = {
                startTime: startTimestamp,
                endTime: endTimestamp,
                description,
                notes: notes || "",
                tags: selectedTags,
                createdAt: Timestamp.now(),
            };

            // Save to Firestore
            const collectionRef = collection(db, "users", user.uid, "timeEntries");
            await addDoc(collectionRef, entryData);

            // Clear form first
            setStartTime("");
            setEndTime("");
            setDescription("");
            setNotes("");
            setSelectedTags([]);

            // Show success message
            Alert.alert("Success", "Time entry saved successfully");
        } catch (error: any) {
            console.error("Error saving time entry:", error);

            let errorMessage = "Failed to save time entry";
            if (error?.code === "permission-denied") {
                errorMessage = "Permission denied. Please check your Firestore security rules.";
            } else if (error?.code === "unavailable") {
                errorMessage = "Firestore is unavailable. Please check your internet connection.";
            } else if (error?.message) {
                errorMessage = `Error: ${error.message}`;
            }

            Alert.alert("Error", errorMessage);
        } finally {
            // Always reset loading state
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.keyboardAvoid}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        >
            <ScrollView style={styles.container}>
                <View style={styles.form}>
                {/* Camera Button */}
                <TouchableOpacity
                    style={styles.cameraButton}
                    onPress={() => navigation.navigate("CameraEntry")}
                    activeOpacity={0.8}
                >
                    <Text style={styles.cameraButtonIcon}>📷</Text>
                    <View style={styles.cameraButtonContent}>
                        <Text style={styles.cameraButtonTitle}>Scan Schedule</Text>
                        <Text style={styles.cameraButtonSubtitle}>
                            Extract multiple entries from a photo
                        </Text>
                    </View>
                    <Text style={styles.cameraButtonArrow}>›</Text>
                </TouchableOpacity>

                <View style={styles.divider}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>OR ENTER MANUALLY</Text>
                    <View style={styles.dividerLine} />
                </View>

                <Text style={styles.label}>Start Time (HH:MM)</Text>
                <TextInput
                    style={styles.input}
                    value={startTime}
                    onChangeText={setStartTime}
                    placeholder="09:00"
                    keyboardType="default"
                />

                <Text style={styles.label}>End Time (HH:MM)</Text>
                <TextInput
                    style={styles.input}
                    value={endTime}
                    onChangeText={setEndTime}
                    placeholder="17:00"
                    keyboardType="default"
                />

                <Text style={styles.hint}>
                    Times are saved for today's date. Use 24-hour format (e.g., 09:00,
                    17:30).
                </Text>

                <Text style={styles.label}>Description</Text>
                <TextInput
                    style={styles.input}
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Work on project"
                    multiline
                />

                <Text style={styles.label}>Notes (optional)</Text>
                <TextInput
                    style={[styles.input, styles.notesInput]}
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Additional notes..."
                    multiline
                    numberOfLines={4}
                />

                {user && (
                    <TagSelector
                        selectedTags={selectedTags}
                        onTagsChange={setSelectedTags}
                        userId={user.uid}
                    />
                )}

                <TouchableOpacity
                    style={[styles.button, loading && styles.buttonDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                    activeOpacity={0.8}
                >
                    <Text style={styles.buttonText}>
                        {loading ? "Saving..." : "Save Entry"}
                    </Text>
                </TouchableOpacity>
            </View>
        </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    keyboardAvoid: {
        flex: 1,
    },
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    form: {
        padding: spacing.lg,
        gap: spacing.lg,
    },
    label: {
        ...typography.bodySmall,
        fontWeight: "600",
        color: colors.text,
        marginBottom: spacing.xs,
    },
    input: {
        backgroundColor: colors.background,
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: borderRadius.md,
        padding: spacing.md,
        ...typography.body,
        color: colors.text,
    },
    notesInput: {
        height: 120,
        textAlignVertical: "top",
    },
    hint: {
        ...typography.caption,
        color: colors.textSecondary,
        fontStyle: "italic",
        marginTop: spacing.xs,
    },
    cameraButton: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.md,
        flexDirection: "row",
        alignItems: "center",
        marginBottom: spacing.lg,
        borderWidth: 2,
        borderColor: colors.primary,
        ...shadows.md,
    },
    cameraButtonIcon: {
        fontSize: 32,
        marginRight: spacing.md,
    },
    cameraButtonContent: {
        flex: 1,
    },
    cameraButtonTitle: {
        ...typography.body,
        color: colors.text,
        fontWeight: "600",
        marginBottom: spacing.xs / 2,
    },
    cameraButtonSubtitle: {
        ...typography.caption,
        color: colors.textSecondary,
    },
    cameraButtonArrow: {
        fontSize: 32,
        color: colors.primary,
        fontWeight: "300",
    },
    divider: {
        flexDirection: "row",
        alignItems: "center",
        marginVertical: spacing.lg,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: colors.border,
    },
    dividerText: {
        ...typography.caption,
        color: colors.textLight,
        marginHorizontal: spacing.sm,
        fontWeight: "600",
    },
    button: {
        backgroundColor: colors.primary,
        borderRadius: borderRadius.md,
        padding: spacing.md,
        alignItems: "center",
        justifyContent: "center",
        marginTop: spacing.sm,
        ...shadows.md,
    },
    buttonText: {
        color: colors.textInverted,
        ...typography.button,
    },
    buttonDisabled: {
        backgroundColor: colors.borderDark,
    },
});
