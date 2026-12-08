import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { runSeoScan, type SeoCheck, type SeoScanReport } from '@/src/seo/scan';

function CheckRow({ check }: { check: SeoCheck }) {
  const colors = useColors();
  return (
    <View style={[styles.checkRow, { borderBottomColor: colors.border }]}>
      <Feather
        name={check.passed ? 'check-circle' : 'x-circle'}
        size={16}
        color={check.passed ? colors.success : colors.destructive}
      />
      <View style={styles.checkCopy}>
        <Text style={[styles.checkLabel, { color: colors.foreground }]}>{check.label}</Text>
        <Text style={[styles.checkDetail, { color: colors.mutedForeground }]}>{check.detail}</Text>
      </View>
      <Text style={[styles.checkStatus, { color: check.passed ? colors.success : colors.destructive }]}>
        {check.passed ? 'PASS' : 'FAIL'}
      </Text>
    </View>
  );
}

function SeoScanContent() {
  const colors = useColors();
  const router = useRouter();
  const [report, setReport] = useState<SeoScanReport | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const scan = useCallback(async () => {
    setRunning(true);
    setError('');
    try {
      setReport(await runSeoScan());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The scan could not be completed.');
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    void scan();
  }, [scan]);

  const allChecks = report
    ? [...report.routes.flatMap((route) => route.checks), ...report.storeListing]
    : [];
  const failedCount = allChecks.filter((check) => !check.passed).length;
  const topPadding = Platform.OS === 'web' ? 67 : 0;
  const bottomPadding = Platform.OS === 'web' ? 34 : 16;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: topPadding }]}>
      <SeoHead pathname="/developer/seo-scan" />
      <SeoStructuredData pathname="/developer/seo-scan" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]} showsVerticalScrollIndicator={false}>
        <Pressable testID="seo-scan-back" accessibilityRole="button" accessibilityLabel="Back to settings" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Settings</Text>
        </Pressable>

        <View style={styles.headingBlock}>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>DEVELOPER</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>SEO Scan</SeoHeading>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Checks rendered web routes and store-listing limits. This tool appears only in development.
          </Text>
        </View>

        {report && (
          <View style={[styles.summary, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Feather name={failedCount === 0 ? 'check-circle' : 'alert-circle'} size={20} color={failedCount === 0 ? colors.success : colors.destructive} />
            <Text style={[styles.summaryText, { color: colors.foreground }]}>
              {failedCount === 0 ? 'All checks passed' : `${failedCount} check${failedCount === 1 ? '' : 's'} need attention`}
            </Text>
            <Text style={[styles.summaryCount, { color: colors.mutedForeground }]}>{report.routes.length} routes</Text>
          </View>
        )}

        {running && <Text style={[styles.status, { color: colors.mutedForeground }]}>Scanning web routes…</Text>}
        {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

        {report?.routes.map((route) => (
          <View key={route.path} style={[styles.routeCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <View style={styles.routeHeading}>
              <View style={styles.routeCopy}>
                <Text style={[styles.routeTitle, { color: colors.foreground }]}>{route.title || route.path}</Text>
                <Text style={[styles.routePath, { color: colors.mutedForeground }]}>{route.path}</Text>
              </View>
              <Text style={[styles.routeStatus, { color: route.checks.every((check) => check.passed) ? colors.success : colors.destructive }]}>
                {route.checks.every((check) => check.passed) ? 'PASS' : 'FAIL'}
              </Text>
            </View>
            {route.checks.map((check) => <CheckRow key={check.label} check={check} />)}
          </View>
        ))}

        {report && (
          <View style={[styles.routeCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.routeTitle, { color: colors.foreground }]}>Store listing</Text>
            {report.storeListing.map((check) => <CheckRow key={check.label} check={check} />)}
          </View>
        )}

        <Pressable
          testID="run-seo-scan"
          accessibilityRole="button"
          accessibilityLabel={running ? 'SEO scan running' : 'Run SEO scan again'}
          accessibilityState={{ disabled: running, busy: running }}
          onPress={() => void scan()}
          disabled={running}
          style={[styles.scanButton, { backgroundColor: colors.gold, opacity: running ? 0.6 : 1 }]}
        >
          <Feather name="refresh-cw" size={16} color={colors.primaryForeground} />
          <Text style={[styles.scanButtonText, { color: colors.primaryForeground }]}>
            {running ? 'Scanning…' : 'Scan again'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

export function generateMetadata() {
  return createSeoMetadata('/developer/seo-scan');
}

export default function SeoScanScreen() {
  if (!__DEV__ || Platform.OS !== 'web') return <Redirect href="/" />;
  return <SeoScanContent />;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 12, gap: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  headingBlock: { gap: 7, marginBottom: 2 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  summary: { minHeight: 55, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 9 },
  summaryText: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  summaryCount: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  status: { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  error: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 18 },
  routeCard: { borderWidth: 1, borderRadius: 15, paddingHorizontal: 12, paddingTop: 12, gap: 2 },
  routeHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 },
  routeCopy: { flex: 1, gap: 3 },
  routeTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  routePath: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  routeStatus: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  checkRow: { minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkCopy: { flex: 1, gap: 2 },
  checkLabel: { fontFamily: 'Inter_500Medium', fontSize: 10 },
  checkDetail: { fontFamily: 'Inter_400Regular', fontSize: 9 },
  checkStatus: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.4 },
  scanButton: { minHeight: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 3 },
  scanButtonText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
});
