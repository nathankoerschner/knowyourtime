import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { colors, typography, spacing, borderRadius } from "../theme";

interface Props {
  selectedTags: string[];
  onTagsChange: (tags: string[]) => void;
  userId: string;
}

export default function TagSelector({ selectedTags, onTagsChange, userId }: Props) {
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTags();
  }, [userId]);

  const loadTags = async () => {
    if (!userId) return;

    try {
      setLoading(true);
      const userDoc = await getDoc(doc(db, "users", userId));
      if (userDoc.exists() && userDoc.data().tags) {
        const userTags = userDoc.data().tags as string[];
        setAvailableTags(userTags);
      }
    } catch (error) {
      console.error("Error loading tags:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      // Remove tag
      onTagsChange(selectedTags.filter(t => t !== tag));
    } else {
      // Add tag
      onTagsChange([...selectedTags, tag]);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.label}>Tags</Text>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (availableTags.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.label}>Tags</Text>
        <Text style={styles.emptyText}>No tags configured. Add tags in Settings.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Tags (Optional)</Text>
      <View style={styles.tagsRow}>
        {availableTags.map((tag, index) => {
          const isSelected = selectedTags.includes(tag);
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.tagChip,
                isSelected && styles.tagChipSelected,
              ]}
              onPress={() => toggleTag(tag)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tagText,
                  isSelected && styles.tagTextSelected,
                ]}
              >
                {tag}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  tagChip: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  tagChipSelected: {
    backgroundColor: colors.primaryLighter,
    borderColor: colors.primary,
  },
  tagText: {
    ...typography.bodySmall,
    color: colors.text,
  },
  tagTextSelected: {
    color: colors.primaryDark,
    fontWeight: "600",
  },
  emptyText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontStyle: "italic",
  },
});
