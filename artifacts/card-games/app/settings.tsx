import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { DEFAULT_SETTINGS, loadSettings, resetAll, saveSettings, type AppSettings } from '@/src/storage';
import { DEFAULT_CATEGORY_ORDER, type PattiCategory } from '@/src/games/arrangement/rules';
import { PRIVACY_NOTICE, PRIVACY_SUMMARY, RESET_CONFIRMATION, resetGameDataAfterConfirmation } from '@/src/privacy';

const CARD_BACKS: AppSettings['cardBack'][] = ['felt', 'navy', 'red'];
const CATEGORY_NAMES: Record<PattiCategory, string> = {
  'high-card': 'High card',
  pair: 'Pair',
  'two-pair': 'Two pair',
  'three-kind': 'Three of a kind',
  straight: 'Straight',
  flush: 'Flush',
  'four-kind': 'Four of a kind',
  'straight-flush': 'Straight flush',
};

export function generateMetadata() {
  return createSeoMetadata('/settings');
}

export default function SettingsScreen() {
  const colors = useColors();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const update = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveSettings(next);
  };
  const finishReset = async (confirmed: boolean) => {
    try {
      await resetGameDataAfterConfirmation(confirmed, resetAll, () => {
        setSettings(DEFAULT_SETTINGS);
        router.replace('/' as never);
      });
    } catch {
      Alert.alert('Could not reset data', 'Your saved game data was not cleared. Please try again.');
    }
  };
  const requestReset = () => {
    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' &&
        window.confirm(`${RESET_CONFIRMATION.title}\n\n${RESET_CONFIRMATION.message}`);
      void finishReset(confirmed);
      return;
    }
    Alert.alert(RESET_CONFIRMATION.title, RESET_CONFIRMATION.message, [
      { text: RESET_CONFIRMATION.cancelLabel, style: 'cancel' },
      {
        text: RESET_CONFIRMATION.confirmLabel,
        style: 'destructive',
        onPress: () => void finishReset(true),
      },
    ]);
  };
  const moveCategory = (index: number, direction: -1 | 1) => {
    const order = [...settings.pattiCategoryOrder];
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= order.length) return;
    [order[index], order[nextIndex]] = [order[nextIndex]!, order[index]!];
    update({ pattiCategoryOrder: order });
  };
  const toggleRow = (title: string, subtitle: string, value: boolean, onChange: (next: boolean) => void, testID: string) => (
    <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
      <View style={styles.settingCopy}>
        <Text style={[styles.settingTitle, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>{subtitle}</Text>
      </View>
      <Switch
        testID={testID}
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityHint={subtitle}
        accessibilityState={{ checked: value }}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.gold }}
        thumbColor={colors.cream}
        style={styles.switch}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/settings" />
      <SeoStructuredData pathname="/settings" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'web' ? 0 : 12, paddingBottom: Platform.OS === 'web' ? 34 : 16 }]}>
        <Pressable testID="settings-back" accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>PREFERENCES</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>Settings</SeoHeading>
        </View>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Table</Text>
          <View style={[styles.rows, { borderTopColor: colors.border }]}>
            {toggleRow('Sound effects', 'Small sounds for card moves', settings.soundEnabled, (soundEnabled) => update({ soundEnabled }), 'setting-sound')}
          </View>
        </View>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Card back</Text>
          <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>Choose a color for face-down cards.</Text>
          <View style={styles.swatches}>
            {CARD_BACKS.map((back) => {
              const backColor = back === 'felt' ? colors.feltLight : back === 'navy' ? colors.cardBackNavy : colors.cardBackRed;
              return (
                <Pressable
                  key={back}
                  testID={`card-back-${back}`}
                  accessibilityRole="radio"
                  accessibilityLabel={`${back} card back`}
                  accessibilityState={{ selected: settings.cardBack === back }}
                  onPress={() => update({ cardBack: back })}
                  style={[styles.swatchChoice, { borderColor: settings.cardBack === back ? colors.gold : colors.border }]}
                >
                  <View style={[styles.swatch, { backgroundColor: backColor }]}>
                    <Feather name="layers" size={15} color={colors.cream} />
                  </View>
                  <Text style={[styles.swatchText, { color: colors.foreground }]}>{back}</Text>
                  {settings.cardBack === back && <Feather name="check" size={14} color={colors.gold} />}
                </Pressable>
              );
            })}
          </View>
        </View>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>House rules</Text>
          <View style={[styles.rows, { borderTopColor: colors.border }]}>
            {toggleRow('A–2–3 is the lowest run', 'Teen Patti sequence order', settings.a23Low, (a23Low) => update({ a23Low }), 'setting-a23')}
            {toggleRow('7–8 pulling', 'Blind card exchange between deals', settings.pulling78, (pulling78) => update({ pulling78 }), 'setting-pulling-78')}
            {toggleRow('3–2–5 pulling', 'Exchange unseen cards between deals', settings.pulling325, (pulling325) => update({ pulling325 }), 'setting-pulling-325')}
            {toggleRow('29 double and redouble', 'Contracts can score two or four game points', settings.doubleRedouble29, (doubleRedouble29) => update({ doubleRedouble29 }), 'setting-29-double')}
            {toggleRow('29 last trick +1', 'Add one card point to the last trick', settings.lastTrickPoint29, (lastTrickPoint29) => update({ lastTrickPoint29 }), 'setting-29-last-trick')}
            {toggleRow('Dehla: two tens + last trick', 'Allow this alternate hand-win rule', settings.dehlaTwoTensLastTrick, (dehlaTwoTensLastTrick) => update({ dehlaTwoTensLastTrick }), 'setting-dehla-two-tens')}
          </View>
        </View>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Privacy &amp; data</Text>
          <Text testID="privacy-notice" style={[styles.privacyCopy, { color: colors.mutedForeground }]}>
            {PRIVACY_NOTICE}
          </Text>
          <Text style={[styles.privacyCopy, { color: colors.mutedForeground }]}>
            {PRIVACY_SUMMARY}
          </Text>
          <Pressable
            testID="reset-all-data"
            accessibilityRole="button"
            accessibilityLabel="Reset all game data"
            accessibilityHint="Permanently deletes saved settings, scores, and unfinished games, then returns to Home"
            onPress={requestReset}
            style={({ pressed }) => [
              styles.resetButton,
              { borderColor: colors.redSuit, backgroundColor: colors.feltLight },
              pressed && styles.resetPressed,
            ]}
          >
            <Feather name="trash-2" size={17} color={colors.redSuit} />
            <Text style={[styles.resetButtonText, { color: colors.foreground }]}>Reset all game data</Text>
          </Pressable>
        </View>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Patti table rules</Text>
          <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>These apply to offline matches on this device.</Text>
          <View style={[styles.rows, { borderTopColor: colors.border }]}>
            <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
              <View style={styles.settingCopy}>
                <Text style={[styles.settingTitle, { color: colors.foreground }]}>Sweep bonus</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>Extra points for winning every hand position</Text>
              </View>
              <Pressable testID="sweep-bonus-decrease" accessibilityRole="button" accessibilityLabel="Decrease sweep bonus" onPress={() => update({ sweepBonus: Math.max(0, settings.sweepBonus - 1) })} style={styles.stepButton}>
                <Feather name="minus" size={15} color={colors.foreground} />
              </Pressable>
              <Text style={[styles.stepValue, { color: colors.foreground }]}>{settings.sweepBonus}</Text>
              <Pressable testID="sweep-bonus-increase" accessibilityRole="button" accessibilityLabel="Increase sweep bonus" onPress={() => update({ sweepBonus: Math.min(10, settings.sweepBonus + 1) })} style={styles.stepButton}>
                <Feather name="plus" size={15} color={colors.foreground} />
              </Pressable>
            </View>
            <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
              <View style={styles.settingCopy}>
                <Text style={[styles.settingTitle, { color: colors.foreground }]}>Arrange timer</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>Seconds before a suggested hand is used</Text>
              </View>
              {[30, 60, 90].map((seconds) => (
                <Pressable
                  key={seconds}
                  testID={`arrangement-time-${seconds}`}
                  accessibilityRole="radio"
                  accessibilityLabel={`${seconds} seconds`}
                  accessibilityState={{ selected: settings.arrangementSeconds === seconds }}
                  onPress={() => update({ arrangementSeconds: seconds })}
                  style={[styles.timeChoice, { borderColor: settings.arrangementSeconds === seconds ? colors.gold : colors.border }]}
                >
                  <Text style={[styles.timeText, { color: colors.foreground }]}>{seconds}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Four-card hand ranking</Text>
          <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>Move categories up or down to change their strength order.</Text>
          <View style={[styles.categoryList, { borderColor: colors.border }]}>
            {(settings.pattiCategoryOrder ?? DEFAULT_CATEGORY_ORDER).map((category, index) => (
              <View key={category} style={[styles.categoryRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.categoryRank, { color: colors.gold }]}>{String(index + 1).padStart(2, '0')}</Text>
                <Text style={[styles.categoryName, { color: colors.foreground }]}>{CATEGORY_NAMES[category]}</Text>
                <Pressable testID={`category-up-${category}`} accessibilityRole="button" accessibilityLabel={`Move ${CATEGORY_NAMES[category]} up`} disabled={index === 0} onPress={() => moveCategory(index, -1)} style={styles.orderButton}>
                  <Feather name="chevron-up" size={17} color={index === 0 ? colors.mutedForeground : colors.foreground} />
                </Pressable>
                <Pressable testID={`category-down-${category}`} accessibilityRole="button" accessibilityLabel={`Move ${CATEGORY_NAMES[category]} down`} disabled={index === settings.pattiCategoryOrder.length - 1} onPress={() => moveCategory(index, 1)} style={styles.orderButton}>
                  <Feather name="chevron-down" size={17} color={index === settings.pattiCategoryOrder.length - 1 ? colors.mutedForeground : colors.foreground} />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
        {__DEV__ && Platform.OS === 'web' && (
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Developer</Text>
            <Pressable
              testID="open-seo-scan"
              accessibilityRole="button"
              accessibilityLabel="Open SEO Scan developer tool"
              onPress={() => router.push('/developer/seo-scan' as never)}
              style={[styles.developerRow, { borderColor: colors.border }]}
            >
              <View style={styles.settingCopy}>
                <Text style={[styles.settingTitle, { color: colors.foreground }]}>SEO Scan</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>Check web pages and store text</Text>
              </View>
              <Feather name="search" size={17} color={colors.gold} />
            </Pressable>
          </View>
        )}
        <View style={[styles.offlineCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <Feather name="shield" size={17} color={colors.success} />
          <Text style={[styles.offlineCopy, { color: colors.mutedForeground }]}>Play is free and offline. Scores and settings stay on your device, and games use points only.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 24 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8, marginBottom: 5 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 15, marginBottom: 10 },
  sectionSub: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: -4, marginBottom: 12 },
  rows: { borderTopWidth: 1 },
  settingRow: { minHeight: 67, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  switch: { minWidth: 48, minHeight: 48 },
  settingCopy: { flex: 1, gap: 5 },
  settingTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  settingSub: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  swatches: { gap: 8 },
  swatchChoice: { minHeight: 54, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10 },
  swatch: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  swatchText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 12, textTransform: 'capitalize' },
  offlineCard: { borderWidth: 1, borderRadius: 15, padding: 13, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  offlineCopy: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17 },
  privacyCopy: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginBottom: 10 },
  resetButton: { minHeight: 52, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, marginTop: 2 },
  resetButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  resetPressed: { opacity: 0.8 },
  developerRow: { minHeight: 64, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 20, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 13 },
  timeChoice: { minWidth: 42, height: 36, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  timeText: { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  categoryList: { borderTopWidth: 1 },
  categoryRow: { minHeight: 42, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryRank: { width: 28, fontFamily: 'Inter_700Bold', fontSize: 9 },
  categoryName: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11 },
  orderButton: { width: 35, height: 38, alignItems: 'center', justifyContent: 'center' },
});
