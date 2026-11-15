import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRouter,
  usePathname,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { useFonts } from 'expo-font';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  PlayfairDisplay_500Medium,
  PlayfairDisplay_500Medium_Italic,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/lib/AuthContext';

const authRoutes = new Set([
  '/login',
  '/register',
  '/login-verify',
  '/login.recovery',
  '/2fa-setup',
  '/2fa-verify',
]);

const publicRoutes = new Set([
  '/',
  '/home',
  '/about',
  '/artworks',
  '/artists',
]);

SplashScreen.preventAutoHideAsync();

function AppNavigator() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isAuthRoute = authRoutes.has(pathname);
  const isPublicRoute =
    publicRoutes.has(pathname) ||
    pathname.startsWith('/artworks/') ||
    pathname.startsWith('/artists/');

  useEffect(() => {
    if (user && (pathname === '/' || pathname === '/login')) {
      router.replace('/home');
      return;
    }

    if (!user && !isAuthRoute && !isPublicRoute) {
      router.replace('/login');
    }
  }, [isAuthRoute, isPublicRoute, pathname, router, user]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    PlayfairDisplay_500Medium,
    PlayfairDisplay_500Medium_Italic,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) return null;
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <AnimatedSplashOverlay />
        <AppNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
