import React from "react";
import { StyleSheet, Text } from "react-native";
import { useAppTheme } from "../../theme";
import type { RecordSummary } from "../../utils/toothRecords";

type Props = Pick<RecordSummary, "detail" | "notes"> & {
  /** Email, when somebody else made the record. */
  author?: string;
};

/** The lines of a record below its title. */
export function RecordDetails({ detail, notes, author }: Props) {
  const { colors } = useAppTheme();
  return (
    <>
      {[detail, notes].map((text, i) =>
        text ? (
          <Text
            key={i}
            style={[styles.text, { color: colors.textSecondary }]}
            numberOfLines={2}
          >
            {text}
          </Text>
        ) : null,
      )}
      {author && (
        <Text
          style={[styles.author, { color: colors.textTertiary }]}
          numberOfLines={1}
        >
          {author}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 13, lineHeight: 18 },
  author: { fontSize: 12, lineHeight: 16 },
});
