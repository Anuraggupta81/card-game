import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { loadGameResumes, loadSolitaireResume, loadStats, type GameStats } from '@/src/storage';
import { claimDailyTokens, type DailyClaim } from '@/src/tokens';

type Game = {
  id: string;
  name: string;
  players: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  status: 'ready' | 'coming';
  description: string;
};

const GAMES: Game[] = [
  { id: 'solitaire', name: 'Solitaire', players: '1 player', icon: 'layers', status: 'ready', description: 'Klondike · Draw 1 or 3' },
  { id: 'teen-patti', name: 'Teen Patti', players: '3–6 players', icon: 'circle', status: 'ready', description: 'Three-card showdown' },
  { id: '13-patti', name: '13 Patti', players: '4 players', icon: 'grid', status: 'ready', description: 'Arrange and reveal' },
  { id: '17-patti', name: '17 Patti', players: '3 players', icon: 'copy', status: 'ready', description: 'Arrange five hands' },
  { id: '7-8', name: '7–8', players: '2 players', icon: 'target', status: 'ready', description: '15 tricks · trump and targets' },
  { id: '3-2-5', name: '3–2–5', players: '3 players', icon: 'shuffle', status: 'ready', description: '10 tricks · rotating targets' },
  { id: '29', name: '29', players: '4 players', icon: 'award', status: 'ready', description: 'Partnership · 8 tricks' },
  { id: 'dehla-pakad', name: 'Dehla Pakad', players: '4 players', icon: 'users', status: 'ready', description: 'Partnership · capture tens' },
];

const RESUME_ROUTES: Record<string, { name: string; route: string }> = {
  'teen-patti': { name: 'Teen Patti', route: '/patti/teen-patti/table?resume=true' },
  '13-patti': { name: '13 Patti', route: '/patti/13-patti/table?resume=true' },
  '17-patti': { name: '17 Patti', route: '/patti/17-patti/table?resume=true' },
  '7-8': { name: '7–8', route: '/trick/7-8/table?resume=true' },
  '3-2-5': { name: '3–2–5', route: '/trick/3-2-5/table?resume=true' },
  '29': { name: '29', route: '/trick/29/table?resume=true' },
  'dehla-pakad': { name: 'Dehla Pakad', route: '/trick/dehla-pakad/table?resume=true' },
};

export function generateMetadata() {
  return createSeoMetadata('/');
}

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const [tableStats, setTableStats] = useState<GameStats>({
    played: 0,
    won: 0,
    bestScore: 0,
  });
  const [hasResume, setHasResume] = useState(false);
  const [resumableGames, setResumableGames] = useState<string[]>([]);
  const [wallet, setWallet] = useState<DailyClaim | null>(null);

  useEffect(() => {
    // Claim today's free tokens once, on the first open of the day.
    void claimDailyTokens().then(setWallet);
    Promise.all([loadStats(), loadSolitaireResume(), loadGameResumes()]).then(([stats, resume, gameResumes]) => {
      setTableStats({
        played: Object.values(stats).reduce((sum, item) => sum + item.played, 0),
        won: Object.values(stats).reduce((sum, item) => sum + item.won, 0),
        bestScore: Math.max(0, ...Object.values(stats).map((item) => item.bestScore)),
      });
      setHasResume(resume?.status === 'playing');
      setResumableGames(Object.keys(gameResumes).filter((game) => game in RESUME_ROUTES));
    });
  }, []);

  const goTo = (route: string) => router.push(route as never);
  const gameRoute = (id: string) => {
    if (id === 'solitaire') return '/solitaire/lobby';
    if (id === '7-8' || id === '3-2-5' || id === '29' || id === 'dehla-pakad') return `/trick/${id}/lobby`;
    return `/patti/${id}/lobby`;
  };
  const webTop = Platform.OS === 'web' ? 67 : 0;
  const webBottom = Platform.OS === 'web' ? 34 : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: webTop, paddingBottom: webBottom }]}>
      <SeoHead pathname="/" />
      <SeoStructuredData pathname="/" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'web' ? 0 : 12 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>THE CARD TABLE</Text>
            <SeoHeading style={[styles.heading, { color: colors.foreground }]}>Free Offline Card Games</SeoHeading>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            accessibilityHint="Opens app preferences"
            testID="open-settings"
            onPress={() => goTo('/settings')}
            style={[styles.iconButton, { borderColor: colors.border }]}
          >
            <Feather name="settings" size={19} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={[styles.feature, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <View style={[styles.featureMark, { backgroundColor: colors.gold }]}>
            <Feather name="layers" size={22} color={colors.primaryForeground} />
          </View>
          <View style={styles.featureCopy}>
            <Text style={[styles.featureTitle, { color: colors.foreground }]}>A quiet game, whenever.</Text>
            <Text style={[styles.featureSubtitle, { color: colors.mutedForeground }]}>
              No accounts. No internet. Just cards.
            </Text>
          </View>
          <Feather name="wifi-off" size={17} color={colors.mutedForeground} />
        </View>
        {hasResume && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Resume Solitaire"
            accessibilityHint="Returns to your saved game"
            testID="resume-solitaire"
            onPress={() => goTo('/solitaire/table')}
            style={({ pressed }) => [styles.resumeButton, { borderColor: colors.gold }, pressed && styles.pressed]}
          >
            <Feather name="play" size={15} color={colors.gold} />
            <Text style={[styles.resumeText, { color: colors.foreground }]}>Resume Solitaire</Text>
            <Feather name="arrow-up-right" size={15} color={colors.gold} />
          </Pressable>
        )}
        {resumableGames.map((game) => {
          const resume = RESUME_ROUTES[game]!;
          return (
            <Pressable
              key={game}
              accessibilityRole="button"
              accessibilityLabel={`Resume ${resume.name}`}
              accessibilityHint="Returns to your saved game"
              testID={`resume-${game}`}
              onPress={() => goTo(resume.route)}
              style={({ pressed }) => [styles.resumeButton, { borderColor: colors.gold }, pressed && styles.pressed]}
            >
              <Feather name="play" size={15} color={colors.gold} />
              <Text style={[styles.resumeText, { color: colors.foreground }]}>Resume {resume.name}</Text>
              <Feather name="arrow-up-right" size={15} color={colors.gold} />
            </Pressable>
          );
        })}

          {wallet && (
            <View testID="home-tokens" style={[styles.tokenCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
              <Text style={[styles.tokenLabel, { color: colors.mutedForeground }]}>TOKENS</Text>
              <Text style={[styles.tokenValue, { color: colors.foreground }]}>{wallet.balance.toLocaleString('en-US')}</Text>
              <Text style={[styles.tokenNote, { color: colors.mutedForeground }]}>
                {wallet.granted > 0
                  ? `+${wallet.granted.toLocaleString('en-US')} free today · day ${wallet.streak} of your streak`
                  : `Today's free tokens already claimed · day ${wallet.streak} of your streak`}
              </Text>
            </View>
          )}
        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>All games</Text>
          <Text style={[styles.sectionCount, { color: colors.mutedForeground }]}>{GAMES.filter((game) => game.status === 'ready').length} READY</Text>
        </View>
        <View style={styles.grid}>
          {GAMES.map((game) => {
            const ready = game.status === 'ready';
            return (
              <Pressable
                key={game.id}
                accessibilityRole="button"
                accessibilityLabel={`${game.name}, ${game.players}${ready ? '' : ', coming soon'}`}
                testID={`game-${game.id}`}
                onPress={() => goTo(ready ? gameRoute(game.id) : `/rules/${game.id}`)}
                style={({ pressed }) => [
                  styles.gameTile,
                  { backgroundColor: colors.feltLight, borderColor: ready ? colors.gold : colors.border },
                  ready && pressed ? styles.pressed : null,
                ]}
              >
                <View style={styles.tileTop}>
                  <View style={[styles.tileIcon, { backgroundColor: ready ? colors.gold : colors.felt }]}>
                    <Feather name={game.icon} size={19} color={ready ? colors.primaryForeground : colors.mutedForeground} />
                  </View>
                  {ready ? (
                    <View style={[styles.readyDot, { backgroundColor: colors.success }]} />
                  ) : (
                    <Text style={[styles.soonTag, { color: colors.gold }]}>COMING SOON</Text>
                  )}
                </View>
                <Text style={[styles.gameName, { color: colors.foreground }]}>{game.name}</Text>
                <Text style={[styles.gamePlayers, { color: colors.mutedForeground }]}>{game.players}</Text>
                <Text numberOfLines={1} style={[styles.gameDescription, { color: colors.mutedForeground }]}>{game.description}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          testID="open-stats"
          onPress={() => goTo('/stats')}
          style={[styles.statsStrip, { borderColor: colors.border }]}
        >
          <View style={styles.statsIcon}>
            <Feather name="bar-chart-2" size={17} color={colors.gold} />
          </View>
          <View style={styles.statsCopy}>
            <Text style={[styles.statsTitle, { color: colors.foreground }]}>Your table</Text>
            <Text style={[styles.statsSub, { color: colors.mutedForeground }]}>
              {tableStats.played} {tableStats.played === 1 ? 'game' : 'games'} played · {tableStats.won} won
            </Text>
          </View>
          <Feather name="chevron-right" size={19} color={colors.mutedForeground} />
        </Pressable>

        <View style={styles.footerActions}>
          <Pressable
            testID="open-rules"
            accessibilityRole="button"
            accessibilityLabel="Read Solitaire rules"
            onPress={() => goTo('/rules/solitaire')}
            style={styles.footerLink}
            hitSlop={8}
          >
            <Feather name="book-open" size={14} color={colors.mutedForeground} />
            <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Rules</Text>
          </Pressable>
          <View style={[styles.footerDivider, { backgroundColor: colors.border }]} />
          <View style={styles.offlineLabel}>
            <View style={[styles.offlineDot, { backgroundColor: colors.success }]} />
            <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Always offline</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 24, gap: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 2.1, marginBottom: 7 },
  heading: { fontFamily: 'Inter_700Bold', fontSize: 31, letterSpacing: -0.8 },
  iconButton: { width: 48, height: 48, borderWidth: 1, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  feature: { minHeight: 82, borderRadius: 18, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureMark: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  featureCopy: { flex: 1, gap: 4 },
  featureTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  featureSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  resumeButton: { minHeight: 48, borderRadius: 13, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  resumeText: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -10 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 18 },
  sectionCount: { fontFamily: 'Inter_500Medium', fontSize: 11, letterSpacing: 0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gameTile: { width: '48.5%', minHeight: 140, borderRadius: 16, borderWidth: 1, padding: 13, justifyContent: 'space-between' },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tileIcon: { height: 37, width: 37, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  readyDot: { width: 7, height: 7, borderRadius: 5 },
  soonTag: { fontFamily: 'Inter_700Bold', fontSize: 7, letterSpacing: 0.5 },
  gameName: { fontFamily: 'Inter_600SemiBold', fontSize: 15, marginTop: 11 },
  gamePlayers: { fontFamily: 'Inter_500Medium', fontSize: 11, marginTop: 2 },
  gameDescription: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 7 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  statsStrip: { minHeight: 70, borderTopWidth: 1, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  statsIcon: { width: 36, alignItems: 'center' },
  statsCopy: { flex: 1, gap: 4 },
  statsTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  statsSub: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  footerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, paddingTop: 1 },
  footerLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 },
  footerText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  footerDivider: { width: 1, height: 14 },
  offlineLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  offlineDot: { width: 6, height: 6, borderRadius: 4 },
  tokenCard: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 },
  tokenLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2 },
  tokenValue: { fontFamily: 'Inter_700Bold', fontSize: 26 },
  tokenNote: { fontFamily: 'Inter_400Regular', fontSize: 11 },
});
