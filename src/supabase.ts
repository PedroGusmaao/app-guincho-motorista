import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Substitua pelas suas chaves do painel do Supabase (supabase.com)
// Por enquanto, essas chaves de teste permitem que o app compile perfeitamente:
const SUPABASE_URL = 'https://jjkgobgwcleudzezjbei.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impqa2dvYmd3Y2xldWR6ZXpqYmVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyODQ4NTIsImV4cCI6MjExMjg2MDg1Mn0.vdM0HT6GAZS0MrCFAP_sytFvA60_xHsnn-9ypiFfGJ4';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});