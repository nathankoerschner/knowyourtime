import { writeAsStringAsync, cacheDirectory } from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { generateICS, generateFilename } from "../utils/icsGenerator";

interface TimeEntry {
  id: string;
  startTime: Timestamp;
  endTime: Timestamp;
  description: string;
  notes: string;
  tags: string[];
}

export interface ExportOptions {
  userId: string;
  startDate: Date;
  endDate: Date;
}

/**
 * Fetches time entries from Firestore within the specified date range
 */
const fetchTimeEntries = async (
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<TimeEntry[]> => {
  try {
    const entriesRef = collection(db, "users", userId, "timeEntries");

    // Set time to start/end of day
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const q = query(
      entriesRef,
      where("startTime", ">=", Timestamp.fromDate(start)),
      where("startTime", "<=", Timestamp.fromDate(end))
    );

    const querySnapshot = await getDocs(q);
    const entries: TimeEntry[] = [];

    querySnapshot.forEach((doc) => {
      entries.push({
        id: doc.id,
        ...doc.data(),
      } as TimeEntry);
    });

    // Sort by start time
    entries.sort((a, b) => a.startTime.toMillis() - b.startTime.toMillis());

    return entries;
  } catch (error) {
    console.error("Error fetching time entries:", error);
    throw new Error("Failed to fetch time entries from database");
  }
};

/**
 * Exports time entries to a .ics calendar file
 */
export const exportToCalendar = async (
  options: ExportOptions
): Promise<{ success: boolean; message: string }> => {
  try {
    // Fetch entries from Firestore
    const entries = await fetchTimeEntries(
      options.userId,
      options.startDate,
      options.endDate
    );

    if (entries.length === 0) {
      return {
        success: false,
        message: "No time entries found in the selected date range",
      };
    }

    // Generate .ics content
    const icsContent = generateICS(entries);

    // Create filename
    const filename = generateFilename(options.startDate, options.endDate);

    // Write file to cache directory using legacy API
    const fileUri = `${cacheDirectory}${filename}`;
    await writeAsStringAsync(fileUri, icsContent);

    // Check if sharing is available
    const isSharingAvailable = await Sharing.isAvailableAsync();

    if (!isSharingAvailable) {
      return {
        success: false,
        message: "Sharing is not available on this device",
      };
    }

    // Share the file
    await Sharing.shareAsync(fileUri, {
      mimeType: "text/calendar",
      dialogTitle: "Export Time Entries to Calendar",
      UTI: "public.calendar-event", // iOS Universal Type Identifier
    });

    return {
      success: true,
      message: `Successfully exported ${entries.length} ${entries.length === 1 ? "entry" : "entries"}`,
    };
  } catch (error: any) {
    console.error("Error exporting calendar:", error);
    return {
      success: false,
      message: error.message || "Failed to export calendar",
    };
  }
};
