import React, { useState, useEffect } from "react";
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
  ActivityIndicator,
} from "react-native";
import {
  signOut,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
} from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, updateDoc } from "firebase/firestore";
import { useAuth } from "../auth/AuthContext";
import { colors, typography, spacing, borderRadius } from "../theme";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AppStackParamList } from "../types";
import CalendarExportModal from "../components/CalendarExportModal";

type Props = NativeStackScreenProps<AppStackParamList, "Settings">;

export default function SettingsScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [tagsLoading, setTagsLoading] = useState(true);

  // Change Password state
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  // Tags state
  const [tags, setTags] = useState<string[]>(["", "", "", "", "", "", "", "", "", ""]);
  const [originalTags, setOriginalTags] = useState<string[]>([]);

  // Day configuration state
  const [dayStartTime, setDayStartTime] = useState("09:00");
  const [dayEndTime, setDayEndTime] = useState("17:00");

  // Calendar export state
  const [showExportModal, setShowExportModal] = useState(false);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    if (!user) return;

    try {
      setTagsLoading(true);
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();

        // Load tags
        if (data.tags) {
          const userTags = data.tags as string[];
          const paddedTags = [...userTags];
          while (paddedTags.length < 10) {
            paddedTags.push("");
          }
          setTags(paddedTags.slice(0, 10));
          setOriginalTags(userTags); // Store original non-empty tags
        }

        // Load day configuration
        if (data.dayStartTime) setDayStartTime(data.dayStartTime);
        if (data.dayEndTime) setDayEndTime(data.dayEndTime);
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    } finally {
      setTagsLoading(false);
    }
  };

  const saveTags = async () => {
    if (!user) return;

    try {
      setLoading(true);
      // Filter out empty tags
      const filteredTags = tags.filter(tag => tag.trim() !== "");

      // Detect tag renames
      const tagRenames: { oldTag: string; newTag: string }[] = [];

      // Check which tags were renamed
      originalTags.forEach((oldTag) => {
        if (oldTag.trim() !== "") {
          // If the old tag is not in the new filtered tags, check if it was renamed
          if (!filteredTags.includes(oldTag)) {
            // Find if there's a new tag at a similar position or if user edited it
            const oldIndex = tags.findIndex((tag) => {
              // Check if this position had the old tag before
              const originalIndex = originalTags.indexOf(oldTag);
              return originalIndex >= 0 && tags[originalIndex] === tag && tag !== oldTag;
            });

            // More robust: check by index matching
            const originalIndex = originalTags.indexOf(oldTag);
            if (originalIndex >= 0 && originalIndex < tags.length) {
              const newTagAtSameIndex = tags[originalIndex].trim();
              if (newTagAtSameIndex && newTagAtSameIndex !== oldTag) {
                tagRenames.push({ oldTag, newTag: newTagAtSameIndex });
              }
            }
          }
        }
      });

      // Update all time entries that use renamed tags
      if (tagRenames.length > 0) {
        const entriesRef = collection(db, "users", user.uid, "timeEntries");
        const entriesSnapshot = await getDocs(entriesRef);

        let updatedCount = 0;

        for (const entryDoc of entriesSnapshot.docs) {
          const entryData = entryDoc.data();
          if (entryData.tags && Array.isArray(entryData.tags)) {
            let tagsModified = false;
            const updatedTags = entryData.tags.map((tag: string) => {
              const rename = tagRenames.find((r) => r.oldTag === tag);
              if (rename) {
                tagsModified = true;
                return rename.newTag;
              }
              return tag;
            });

            if (tagsModified) {
              await updateDoc(doc(db, "users", user.uid, "timeEntries", entryDoc.id), {
                tags: updatedTags,
              });
              updatedCount++;
            }
          }
        }

        if (updatedCount > 0) {
          console.log(`Updated ${updatedCount} entries with renamed tags`);
        }
      }

      // Save the new tags to user document
      await setDoc(
        doc(db, "users", user.uid),
        { tags: filteredTags },
        { merge: true }
      );

      // Update originalTags to the new saved tags
      setOriginalTags(filteredTags);

      Alert.alert("Success", "Tags saved successfully");
    } catch (error: any) {
      console.error("Error saving tags:", error);
      Alert.alert("Error", "Failed to save tags");
    } finally {
      setLoading(false);
    }
  };

  const saveDayConfiguration = async () => {
    if (!user) return;

    // Validate time format
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(dayStartTime) || !timeRegex.test(dayEndTime)) {
      Alert.alert("Error", "Please enter valid times in HH:MM format (e.g., 09:00)");
      return;
    }

    // Validate end time is after start time
    const [startHour, startMin] = dayStartTime.split(':').map(Number);
    const [endHour, endMin] = dayEndTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;

    if (endMinutes <= startMinutes) {
      Alert.alert("Error", "Day end time must be after day start time");
      return;
    }

    try {
      setLoading(true);

      await setDoc(
        doc(db, "users", user.uid),
        { dayStartTime, dayEndTime },
        { merge: true }
      );

      Alert.alert("Success", "Day configuration saved successfully");
    } catch (error: any) {
      console.error("Error saving day configuration:", error);
      Alert.alert("Error", "Failed to save day configuration");
    } finally {
      setLoading(false);
    }
  };

  const updateTag = (index: number, value: string) => {
    const newTags = [...tags];
    newTags[index] = value;
    setTags(newTags);
  };

  const handleSignOut = async () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            try {
              await signOut(auth);
            } catch (error) {
              console.error("Error signing out:", error);
              Alert.alert("Error", "Failed to sign out");
            }
          },
        },
      ]
    );
  };

  const handleChangePassword = async () => {
    if (!user || !user.email) {
      Alert.alert("Error", "No user logged in");
      return;
    }

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      Alert.alert("Error", "Please fill in all password fields");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      Alert.alert("Error", "New passwords do not match");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert("Error", "New password must be at least 6 characters");
      return;
    }

    try {
      setLoading(true);

      // Re-authenticate user
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      // Update password
      await updatePassword(user, newPassword);

      Alert.alert("Success", "Password updated successfully");
      setShowPasswordSection(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (error: any) {
      console.error("Error changing password:", error);
      if (error.code === "auth/wrong-password") {
        Alert.alert("Error", "Current password is incorrect");
      } else if (error.code === "auth/too-many-requests") {
        Alert.alert("Error", "Too many attempts. Please try again later");
      } else {
        Alert.alert("Error", "Failed to update password");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;

    Alert.alert(
      "Delete Account",
      "Are you sure you want to delete your account? This action cannot be undone and will delete all your data.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            // Ask for password confirmation
            Alert.prompt(
              "Confirm Password",
              "Enter your password to confirm account deletion",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete Account",
                  style: "destructive",
                  onPress: async (password) => {
                    if (!password || !user.email) {
                      Alert.alert("Error", "Password is required");
                      return;
                    }

                    try {
                      setLoading(true);

                      // Re-authenticate user
                      const credential = EmailAuthProvider.credential(user.email, password);
                      await reauthenticateWithCredential(user, credential);

                      // Delete all user's time entries
                      const entriesRef = collection(db, "users", user.uid, "timeEntries");
                      const entriesSnap = await getDocs(entriesRef);
                      const deletePromises = entriesSnap.docs.map(doc => deleteDoc(doc.ref));
                      await Promise.all(deletePromises);

                      // Delete user document
                      await deleteDoc(doc(db, "users", user.uid));

                      // Delete user account
                      await deleteUser(user);

                      Alert.alert("Account Deleted", "Your account has been permanently deleted");
                    } catch (error: any) {
                      console.error("Error deleting account:", error);
                      if (error.code === "auth/wrong-password") {
                        Alert.alert("Error", "Incorrect password");
                      } else {
                        Alert.alert("Error", "Failed to delete account");
                      }
                      setLoading(false);
                    }
                  },
                },
              ],
              "secure-text"
            );
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView style={styles.scrollView}>
          <View style={styles.content}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Settings</Text>
            </View>

            {/* Account Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Account</Text>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user?.email}</Text>
              </View>

              <TouchableOpacity
                style={styles.button}
                onPress={() => setShowPasswordSection(!showPasswordSection)}
                activeOpacity={0.8}
              >
                <Text style={styles.buttonText}>Change Password</Text>
              </TouchableOpacity>

              {showPasswordSection && (
                <View style={styles.passwordSection}>
                  <View style={styles.inputContainer}>
                    <Text style={styles.label}>Current Password</Text>
                    <TextInput
                      style={styles.input}
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      placeholder="Enter current password"
                      placeholderTextColor={colors.textLight}
                      secureTextEntry
                      editable={!loading}
                    />
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.label}>New Password</Text>
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="Enter new password (min. 6 characters)"
                      placeholderTextColor={colors.textLight}
                      secureTextEntry
                      editable={!loading}
                    />
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.label}>Confirm New Password</Text>
                    <TextInput
                      style={styles.input}
                      value={confirmNewPassword}
                      onChangeText={setConfirmNewPassword}
                      placeholder="Re-enter new password"
                      placeholderTextColor={colors.textLight}
                      secureTextEntry
                      editable={!loading}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.button, styles.primaryButton, loading && styles.buttonDisabled]}
                    onPress={handleChangePassword}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryButtonText}>
                      {loading ? "Updating..." : "Update Password"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                style={[styles.button, styles.signOutButton]}
                onPress={handleSignOut}
                activeOpacity={0.8}
              >
                <Text style={styles.buttonText}>Sign Out</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.dangerButton]}
                onPress={handleDeleteAccount}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.dangerButtonText}>Delete Account</Text>
              </TouchableOpacity>
            </View>

            {/* Day Configuration Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Day Configuration</Text>
              <Text style={styles.sectionDescription}>
                Set your day start and end times for the timeline display
              </Text>

              {tagsLoading ? (
                <ActivityIndicator size="small" color={colors.primary} style={styles.loader} />
              ) : (
                <>
                  <View style={styles.timeRow}>
                    <View style={styles.timeField}>
                      <Text style={styles.label}>Day Start Time</Text>
                      <TextInput
                        style={styles.input}
                        value={dayStartTime}
                        onChangeText={setDayStartTime}
                        placeholder="09:00"
                        placeholderTextColor={colors.textLight}
                        keyboardType="numbers-and-punctuation"
                        editable={!loading}
                      />
                    </View>

                    <View style={styles.timeField}>
                      <Text style={styles.label}>Day End Time</Text>
                      <TextInput
                        style={styles.input}
                        value={dayEndTime}
                        onChangeText={setDayEndTime}
                        placeholder="17:00"
                        placeholderTextColor={colors.textLight}
                        keyboardType="numbers-and-punctuation"
                        editable={!loading}
                      />
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.button, styles.primaryButton, loading && styles.buttonDisabled]}
                    onPress={saveDayConfiguration}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryButtonText}>
                      {loading ? "Saving..." : "Save Day Configuration"}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Calendar Export Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Calendar Export</Text>
              <Text style={styles.sectionDescription}>
                Export your time entries to a calendar file (.ics) that can be imported into any calendar app
              </Text>

              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={() => setShowExportModal(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.primaryButtonText}>Export to Calendar</Text>
              </TouchableOpacity>
            </View>

            {/* Tags Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tags</Text>
              <Text style={styles.sectionDescription}>
                Set up to 10 custom tags for organizing your time entries
              </Text>

              {tagsLoading ? (
                <ActivityIndicator size="small" color={colors.primary} style={styles.loader} />
              ) : (
                <>
                  {tags.map((tag, index) => (
                    <View key={index} style={styles.inputContainer}>
                      <Text style={styles.label}>Tag {index + 1}</Text>
                      <TextInput
                        style={styles.input}
                        value={tag}
                        onChangeText={(value) => updateTag(index, value)}
                        placeholder={`Tag ${index + 1}`}
                        placeholderTextColor={colors.textLight}
                        editable={!loading}
                      />
                    </View>
                  ))}

                  <TouchableOpacity
                    style={[styles.button, styles.primaryButton, loading && styles.buttonDisabled]}
                    onPress={saveTags}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryButtonText}>
                      {loading ? "Saving..." : "Save Tags"}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Calendar Export Modal */}
      {user && (
        <CalendarExportModal
          visible={showExportModal}
          onClose={() => setShowExportModal(false)}
          userId={user.uid}
        />
      )}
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
  header: {
    marginBottom: spacing.xl,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.text,
  },
  section: {
    marginBottom: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    ...typography.h4,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  sectionDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  infoRow: {
    marginBottom: spacing.md,
  },
  infoLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  infoValue: {
    ...typography.body,
    color: colors.text,
    fontWeight: "600",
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
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...typography.body,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  buttonText: {
    ...typography.button,
    color: colors.text,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.textInverted,
  },
  signOutButton: {
    marginTop: spacing.md,
  },
  dangerButton: {
    backgroundColor: colors.surface,
    borderColor: colors.error,
    marginTop: spacing.md,
  },
  dangerButtonText: {
    ...typography.button,
    color: colors.error,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  passwordSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  timeRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  timeField: {
    flex: 1,
  },
  loader: {
    marginVertical: spacing.md,
  },
});
