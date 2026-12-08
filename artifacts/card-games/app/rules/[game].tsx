import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { getSeoRoute, RULES_ROUTES } from '@/src/seo/routes';
import { getRulesPage } from '@/src/seo/rules';

export function generateStaticParams() {
  return RULES_ROUTES.map((route) => ({ game: route.slug! }));
}

export function generateMetadata(_request: Request | undefined, params: Record<string, string | string[]>) {
  const game = params.game;
  const slug = Array.isArray(game) ? game[0] : game;
  return createSeoMetadata(`/rules/${slug ?? 'solitaire'}`);
}

export default function RulesScreen() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ game?: string }>();
  const slug = typeof params.game === 'string' ? params.game : 'solitaire';
  const page = getRulesPage(slug) ?? getRulesPage('solitaire')!;
  const route = getSeoRoute(`/rules/${slug}`);
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/rules/${slug}`} />
      <SeoStructuredData pathname={`/rules/${slug}`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'web' ? 0 : 12, paddingBottom: Platform.OS === 'web' ? 34 : 16 }]} showsVerticalScrollIndicator={false}>
        <Pressable testID="rules-back" accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>HOW TO PLAY</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>{route?.h1 ?? `${page.name} Rules`}</SeoHeading>
        </View>
        <View style={[styles.rulesCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          {page.sections.map((section, index) => (
            <View key={section.heading} style={styles.section}>
              <View style={styles.sectionHeading}>
                <View style={[styles.number, { backgroundColor: colors.gold }]}>
                  <Text style={[styles.numberText, { color: colors.primaryForeground }]}>{String(index + 1).padStart(2, '0')}</Text>
                </View>
                <SeoHeading level={2} style={[styles.sectionTitle, { color: colors.foreground }]}>{section.heading}</SeoHeading>
              </View>
              {section.paragraphs.map((paragraph) => (
                <Text key={paragraph} style={[styles.ruleText, { color: colors.mutedForeground }]}>{paragraph}</Text>
              ))}
            </View>
          ))}
        </View>
        <Pressable testID="rules-done" accessibilityRole="button" accessibilityLabel="Close rules" onPress={() => router.back()} style={[styles.doneButton, { backgroundColor: colors.gold }]}>
          <Text style={[styles.doneText, { color: colors.primaryForeground }]}>Got it</Text>
          <Feather name="check" size={17} color={colors.primaryForeground} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 22 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  titleBlock: { gap: 7 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  comingSoon: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  rulesCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 19 },
  section: { gap: 10 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  number: { width: 31, height: 31, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.4 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 16 },
  ruleText: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 21, paddingLeft: 43 },
  doneButton: { minHeight: 51, borderRadius: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  doneText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
});
