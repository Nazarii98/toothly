import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../../i18n";
import { useBusy } from "../../hooks/useBusy";
import type { Profile } from "../../store/profileStore";
import { loadDataForProfile } from "../../store/teethStore";
import { useAppTheme } from "../../theme";
import { doctorReportHtml } from "../../utils/doctorReport";
import { exportFileName, sharePdf } from "../../utils/profileExportFile";
import { ChoiceChip } from "../ChoiceChip";
import { Sheet } from "../Sheet";
import { SheetButton } from "../SheetButton";

/** A4 in points, and its margins on iOS, which ignores those of the page style. */
const PAGE = { width: 595, height: 842 };
const MARGIN = 40;

type Props = {
  /** The sheet is open while a profile is set. */
  profile: Profile | null;
  onClose: () => void;
};

/** Makes a file with the chart and all records, e.g. for a new dentist. */
export function DoctorPdfSheet({ profile, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const [chosen, setChosen] = useState<string>();
  const [busy, run] = useBusy();
  const language = chosen ?? i18n.language;

  const create = () =>
    run(async () => {
      if (!profile) return;
      try {
        const data = await loadDataForProfile(profile.id);
        // Loaded here, because it is only needed for this.
        const { printToFileAsync } = await import("expo-print");
        const { uri } = await printToFileAsync({
          html: doctorReportHtml(profile, data, language),
          ...PAGE,
          margins: {
            top: MARGIN,
            bottom: MARGIN,
            left: MARGIN,
            right: MARGIN,
          },
        });
        await sharePdf(uri, exportFileName(profile.name, new Date(), "pdf"));
      } catch (e) {
        console.warn("PDF was not created:", e);
        Alert.alert(t("common.error"), t("profiles.pdfError"));
      }
    });

  return (
    <Sheet visible={!!profile} onClose={onClose} title={t("profiles.pdfTitle")}>
      <View style={styles.content}>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t("profiles.pdfHint")}
        </Text>
        <View>
          <Text
            style={[styles.label, { color: colors.textSecondary }]}
            accessibilityRole="header"
          >
            {t("profiles.pdfLanguage")}
          </Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {LANGUAGES.map(({ code, label }) => (
              <ChoiceChip
                key={code}
                label={label}
                checked={code === language}
                disabled={busy}
                onPress={() => setChosen(code)}
              />
            ))}
          </View>
        </View>
        <SheetButton
          label={t("profiles.pdfButton")}
          busy={busy}
          onPress={create}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 14 },
  hint: { fontSize: 15, lineHeight: 21, marginHorizontal: 4 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
