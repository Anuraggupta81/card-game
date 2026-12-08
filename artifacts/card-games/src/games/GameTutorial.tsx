import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { hasSeenTutorial, markTutorialSeen } from '../storage';

export function GameTutorial({
  game,
  title,
  steps,
}: {
  game: string;
  title: string;
  steps: string[];
}) {
  const colors = useColors();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    void hasSeenTutorial(game).then((seen) => {
      if (mounted) setVisible(!seen);
    }).catch(() => {
      if (mounted) setVisible(true);
    });
    return () => {
      mounted = false;
    };
  }, [game]);

  const dismiss = () => {
    setVisible(false);
    void markTutorialSeen(game).catch(() => undefined);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={dismiss}
      statusBarTranslucent
    >
      <View style={styles.scrim}>
        <View
          accessibilityViewIsModal
          accessibilityRole="summary"
          style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.eyebrow, { color: colors.primary }]}>QUICK START</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          <ScrollView style={styles.steps} contentContainerStyle={styles.stepContent}>
            {steps.map((step, index) => (
              <View key={`${game}-${index}`} style={styles.stepRow}>
                <View style={[styles.stepNumber, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.stepNumberText, { color: colors.primaryForeground }]}>{index + 1}</Text>
                </View>
                <Text style={[styles.stepText, { color: colors.foreground }]}>{step}</Text>
              </View>
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close quick start"
            testID={`tutorial-dismiss-${game}`}
            onPress={dismiss}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(23, 17, 12, 0.64)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  panel: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    gap: 16,
  },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 12, letterSpacing: 1.1 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 24, lineHeight: 30 },
  steps: { flexGrow: 0 },
  stepContent: { gap: 14, paddingVertical: 2 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  stepText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 23 },
  button: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { fontFamily: 'Inter_700Bold', fontSize: 16 },
});
