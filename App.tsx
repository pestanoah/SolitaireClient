import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameScreen } from './src/screens/GameScreen';
import { colors } from './src/theme';
import { isStandaloneWebApp } from './src/utils/webChrome';

export default function App() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.overscrollBehavior = 'none';
      document.body.style.overscrollBehavior = 'none';
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      if (isStandaloneWebApp()) {
        document.documentElement.classList.add('pwa-standalone');
        document.documentElement.style.height = '100vh';
        document.body.style.height = '100vh';
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar style="light" />
        <GameScreen />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    height: '100%',
    backgroundColor: Platform.OS === 'web' ? 'transparent' : colors.felt.background,
    overflow: 'hidden',
    overscrollBehavior: 'none',
  } as any,
});
