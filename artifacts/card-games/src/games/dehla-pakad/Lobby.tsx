import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { DEFAULT_SETTINGS, loadSettings, type AppSettings } from '@/src/storage';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';

const KOT_TARGETS = [1, 2, 3, 5];

export function generateMetadata() {
  return createSeoMetadata('/trick/dehla-pakad/lobby');
}

export default function DehlaPakadLobby() {
  const colors = useColors();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [kotTarget, setKotTarget] = useState(3);

  useEffect(() => {
    let mounted = true;
    void loadSettings().then((value) => {
      if (mounted) setSettings(value);
    });
    return () => { mounted = false; };
  }, []);

  const start = () => router.push({
    pathname: '/trick/[game]/table',
    params: {
      game: 'dehla-pakad',
      seed: String(Date.now()),
      difficulty: settings.difficulty,
      kotTarget: String(kotTarget),
      twoTens: String(settings.dehlaTwoTensLastTrick),
    },
  } as never);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/trick/dehla-pakad/lobby" />
      <SeoStructuredData pathname="/trick/dehla-pakad/lobby" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 20 }]} showsVerticalScrollIndicator={false}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>FOUR PLAYERS · TWO TEAMS</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>Dehla Pakad</SeoHeading>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Capture the tens with your partner. The centre pile is collected by the same player winning two tricks in a row.</Text>
        </View>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.primary }]}><Feather name="cpu" size={16} color={colors.primaryForeground} /></View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>Bot difficulty</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>{settings.difficulty[0]!.toUpperCase() + settings.difficulty.slice(1)} · change in Settings</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.primary }]}><Feather name="layers" size={16} color={colors.primaryForeground} /></View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>Match length</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>First team to the selected Kot target wins</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.primary }]}><Feather name="target" size={16} color={colors.primaryForeground} /></View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>Kots to win</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>Choose a shorter or longer match</Text>
            </View>
          </View>
          <View style={styles.targetChoices}>
            {KOT_TARGETS.map((target) => (
              <Pressable
                key={target}
                accessibilityRole="radio"
                accessibilityState={{ selected: kotTarget === target }}
                accessibilityLabel={`${target} ${target === 1 ? 'Kot' : 'Kots'} to win`}
                testID={`dehla-kot-target-${target}`}
                onPress={() => setKotTarget(target)}
                style={[
                  styles.targetOption,
                  { backgroundColor: kotTarget === target ? colors.primary : colors.feltLight, borderColor: kotTarget === target ? colors.primary : colors.border },
                ]}
              >
                <Text style={[styles.targetValue, { color: kotTarget === target ? colors.primaryForeground : colors.foreground }]}>{target}</Text>
                <Text style={[styles.targetLabel, { color: kotTarget === target ? colors.primaryForeground : colors.mutedForeground }]}>{target === 1 ? 'Kot' : 'Kots'}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[styles.houseRules, { borderColor: colors.border }]}>
          <Text style={[styles.houseTitle, { color: colors.foreground }]}>House rule from Settings</Text>
          <Text style={[styles.houseText, { color: colors.mutedForeground }]}>
            Two tens plus the last trick: {settings.dehlaTwoTensLastTrick ? 'On' : 'Off'}
          </Text>
        </View>
        <Pressable testID="start-dehla-pakad-game" accessibilityRole="button" accessibilityLabel="Start Dehla Pakad" onPress={start} style={({ pressed }) => [styles.start, { backgroundColor: colors.primary }, pressed && styles.pressed]}>
          <Text style={[styles.startText, { color: colors.primaryForeground }]}>Start game</Text>
          <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/rules/dehla-pakad' as never)} style={styles.rulesLink}>
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, gap: 21 },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  titleBlock: { gap: 7 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.6 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  card: { borderWidth: 1, borderRadius: 17, padding: 13, gap: 12 },
  infoRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 11 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  infoCopy: { flex: 1, gap: 4 },
  infoTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  infoSub: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15 },
  divider: { height: 1 },
  targetChoices: { flexDirection: 'row', gap: 8 },
  targetOption: { minHeight: 58, flex: 1, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  targetValue: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  targetLabel: { fontFamily: 'Inter_500Medium', fontSize: 9 },
  houseRules: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 5 },
  houseTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  houseText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  start: { minHeight: 54, borderRadius: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  startText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  rulesLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: -14 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  pressed: { opacity: 0.82 },
});
