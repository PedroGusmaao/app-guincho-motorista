import { Session } from '@supabase/supabase-js';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { supabase } from '../supabase';

export default function Layout() {
  const [carregando, setCarregando] = useState(true);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      tratarRedirecionamento(session);
      setCarregando(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      tratarRedirecionamento(session);
    });

    return () => subscription.unsubscribe();
  }, [segments]);

  const tratarRedirecionamento = (session: Session | null) => {
    // Casting para string evita o erro ts(2367)
    const rotaAtual = (segments[0] as string) || '';
    const naTelaDeLogin = rotaAtual === 'login';

    if (!session && !naTelaDeLogin) {
      // Cast 'as any' resolve o ts(2345) até o Expo atualizar os tipos automáticos
      router.replace('/login' as any);
    } else if (session && naTelaDeLogin) {
      router.replace('/' as any);
    }
  };

  if (carregando) {
    return (
      <View style={{ flex: 1, backgroundColor: '#1E1E1E', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#00E676" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="index" />
      <Stack.Screen name="corrida" />
    </Stack>
  );
}