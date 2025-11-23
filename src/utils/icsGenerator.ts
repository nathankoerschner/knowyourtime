import { Timestamp } from "firebase/firestore";

interface TimeEntry {
  id: string;
  startTime: Timestamp;
  endTime: Timestamp;
  description: string;
  notes: string;
  tags: string[];
}

/**
 * Formats a date to iCalendar format (YYYYMMDDTHHMMSSZ)
 */
const formatICalDate = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");

  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
};

/**
 * Escapes special characters in iCalendar text fields
 */
const escapeICalText = (text: string): string => {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
};

/**
 * Folds lines to 75 octets as per RFC 5545
 */
const foldLine = (line: string): string => {
  if (line.length <= 75) return line;

  const lines: string[] = [];
  let start = 0;

  while (start < line.length) {
    const end = start + (start === 0 ? 75 : 74); // First line 75, continuation 74 + space
    lines.push(line.substring(start, end));
    start = end;
  }

  return lines.join("\r\n "); // Continuation lines start with space
};

/**
 * Generates .ics file content from time entries
 */
export const generateICS = (entries: TimeEntry[]): string => {
  const now = new Date();
  const lines: string[] = [];

  // Calendar header
  lines.push("BEGIN:VCALENDAR");
  lines.push("VERSION:2.0");
  lines.push("PRODID:-//Know Your Time//Time Tracking App//EN");
  lines.push("CALSCALE:GREGORIAN");
  lines.push("METHOD:PUBLISH");

  // Add each entry as a VEVENT
  entries.forEach((entry) => {
    const startDate = entry.startTime.toDate();
    const endDate = entry.endTime.toDate();
    const uid = `${entry.id}@knowyourtime.app`;

    // Build description with notes and tags
    let description = entry.notes || "";
    if (entry.tags && entry.tags.length > 0) {
      if (description) description += "\\n\\n";
      description += `Tags: ${entry.tags.join(", ")}`;
    }

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${formatICalDate(now)}`);
    lines.push(`DTSTART:${formatICalDate(startDate)}`);
    lines.push(`DTEND:${formatICalDate(endDate)}`);
    lines.push(foldLine(`SUMMARY:${escapeICalText(entry.description)}`));

    if (description) {
      lines.push(foldLine(`DESCRIPTION:${escapeICalText(description)}`));
    }

    // Add tags as categories
    if (entry.tags && entry.tags.length > 0) {
      lines.push(foldLine(`CATEGORIES:${entry.tags.map(escapeICalText).join(",")}`));
    }

    lines.push("STATUS:CONFIRMED");
    lines.push("TRANSP:OPAQUE");
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");

  // Join with CRLF as per spec
  return lines.join("\r\n");
};

/**
 * Generates a filename for the export
 */
export const generateFilename = (startDate: Date, endDate: Date): string => {
  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  return `time-entries-${formatDate(startDate)}-to-${formatDate(endDate)}.ics`;
};
