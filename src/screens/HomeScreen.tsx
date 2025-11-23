import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Alert } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useIsFocused } from "@react-navigation/native";
import { AppStackParamList } from "../types";
import { colors, typography, spacing, borderRadius, shadows } from "../theme";
import { useAuth } from "../auth/AuthContext";
import { db } from "../firebase";
import { collection, query, where, getDocs, doc, getDoc, Timestamp } from "firebase/firestore";
import DayProgressTimeline from "../components/DayProgressTimeline";
import * as ImagePicker from "expo-image-picker";

type HomeScreenNavigationProp = NativeStackNavigationProp<
  AppStackParamList,
  "Home"
>;

type Props = {
  navigation: HomeScreenNavigationProp;
};

interface TimeEntry {
  id: string;
  startTime: Timestamp;
  endTime: Timestamp;
  description: string;
  notes: string;
  tags: string[];
  createdAt: Timestamp;
}

export default function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const isFocused = useIsFocused();
  const [loading, setLoading] = useState(true);
  const [todayEntries, setTodayEntries] = useState<TimeEntry[]>([]);
  const [dayStartTime, setDayStartTime] = useState("09:00");
  const [dayEndTime, setDayEndTime] = useState("17:00");
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    if (isFocused) {
      loadData();
    }

    // Update current time every minute
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // 60 seconds

    return () => clearInterval(interval);
  }, [user, isFocused]);

  const loadData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Load user's day configuration
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        if (data.dayStartTime) setDayStartTime(data.dayStartTime);
        if (data.dayEndTime) setDayEndTime(data.dayEndTime);
      }

      // Load today's entries
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const entriesRef = collection(db, "users", user.uid, "timeEntries");
      const q = query(
        entriesRef,
        where("startTime", ">=", Timestamp.fromDate(today)),
        where("startTime", "<", Timestamp.fromDate(tomorrow))
      );

      const querySnapshot = await getDocs(q);
      const entries: TimeEntry[] = [];
      querySnapshot.forEach((doc) => {
        entries.push({ id: doc.id, ...doc.data() } as TimeEntry);
      });

      setTodayEntries(entries);
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  const requestCameraPermissions = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Camera permission is required to take photos of your schedule"
      );
      return false;
    }
    return true;
  };

  const openCamera = async () => {
    const hasPermission = await requestCameraPermissions();
    if (!hasPermission) return;

    // Navigate to CameraEntry first, which will open the camera
    navigation.navigate("CameraEntry", {});
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          {loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <DayProgressTimeline
              entries={todayEntries}
              dayStartTime={dayStartTime}
              dayEndTime={dayEndTime}
              currentTime={currentTime}
            />
          )}
        </View>

        <View style={styles.quickActionsGrid}>
          <TouchableOpacity
            style={styles.quickActionCard}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("History")}
          >
            <Text style={styles.quickActionIcon}>📅</Text>
            <Text style={styles.quickActionTitle}>History</Text>
            <Text style={styles.quickActionSubtitle}>Past entries</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Settings")}
          >
            <Text style={styles.quickActionIcon}>⚙️</Text>
            <Text style={styles.quickActionTitle}>Settings</Text>
            <Text style={styles.quickActionSubtitle}>Preferences</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={openCamera}
          activeOpacity={0.8}
        >
          <View style={styles.buttonIcon}>
            <Text style={styles.iconText}>📷</Text>
          </View>
          <View style={styles.buttonContent}>
            <Text style={styles.primaryButtonTitle}>Scan Schedule</Text>
            <Text style={styles.primaryButtonSubtitle}>Take photo to add entries</Text>
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: "space-between",
  },
  header: {
    marginBottom: spacing.xl,
  },
  loadingCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 100,
  },
  primaryButton: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.primary,
    ...shadows.md,
  },
  buttonIcon: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  iconText: {
    fontSize: 32,
    color: colors.textInverted,
    fontWeight: "300",
  },
  buttonContent: {
    flex: 1,
  },
  primaryButtonTitle: {
    ...typography.h4,
    color: colors.text,
    marginBottom: spacing.xs / 2,
  },
  primaryButtonSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  quickActionsGrid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    alignContent: "flex-start",
  },
  quickActionCard: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  quickActionIcon: {
    fontSize: 32,
    marginBottom: spacing.sm,
  },
  quickActionTitle: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: "600",
    marginBottom: spacing.xs / 2,
  },
  quickActionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
