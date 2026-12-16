import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '../supabase';

export default function Home() {
  const router = useRouter();
  const [chamados, setChamados] = useState<any[]>([]);

  async function carregarChamadas() {
    const { data, error } = await supabase
      .from('chamadas')
      .select('*')
      .eq('status', 'aguardando')
      .order('created_at', { ascending: false });
    if (!error && data) setChamados(data);
  }

  // Busca as chamadas reais e escuta novas em tempo real
  useEffect(() => {
    carregarChamadas();
    const canal = supabase
      .channel('chamadas-novas')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chamadas' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
          carregarChamadas();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  const handleAceitar = async (item: any) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('chamadas')
      .update({ status: 'aceita', motorista_id: user?.id })
      .eq('id', item.id)
      .eq('status', 'aguardando')
      .select();

    if (error || !data?.length) {
      alert('Essa chamada já foi aceita por outro motorista.');
      carregarChamadas();
      return;
    }

    router.push({
      pathname: '/corrida',
      params: {
        cliente: item.cliente,
        veiculo: item.veiculo,
        origem: item.origem,
        destino: item.destino,
        valor: String(item.valor),
        latitude: String(item.latitude ?? ''),
        longitude: String(item.longitude ?? ''),
      },
    });
  };

  const handleRecusar = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setChamados((prev) => prev.filter((item) => item.id !== id));
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.veiculo}>{item.veiculo}</Text>
        <Text style={styles.valor}>R$ {Number(item.valor).toFixed(2)}</Text>
      </View>

      <Text style={styles.distancia}>
        📍 {item.distancia_km ? `${String(item.distancia_km).replace('.', ',')} km de você` : 'Distância a calcular'}
      </Text>

      <View style={styles.rotaContainer}>
        <Text style={styles.label}>Cliente:</Text>
        <Text style={styles.textoRota}>{item.cliente}</Text>

        <Text style={styles.label}>Origem:</Text>
        <Text style={styles.textoRota}>{item.origem}</Text>

        <Text style={styles.label}>Destino:</Text>
        <Text style={styles.textoRota}>{item.destino}</Text>
      </View>

      <View style={styles.botoesContainer}>
        <TouchableOpacity
          style={[styles.botao, styles.botaoRecusar]}
          onPress={() => handleRecusar(item.id)}
        >
          <Text style={styles.textoBotaoRecusar}>Recusar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.botao, styles.botaoAceitar]}
          onPress={() => handleAceitar(item)}
        >
          <Text style={styles.textoBotaoAceitar}>Aceitar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.topBar}>
        <Text style={styles.tituloApp}>GuinchoJá</Text>
        <Text style={styles.statusMotorista}>● Disponível</Text>
      </View>

      <FlatList
        data={chamados}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          <View style={styles.vazioContainer}>
            <Text style={styles.textoVazio}>Nenhuma ocorrência no radar.</Text>
            <Text style={styles.subtextoVazio}>Aguardando novos chamados...</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1E1E1E' },
  topBar: {
    padding: 16,
    backgroundColor: '#121212',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2C',
  },
  tituloApp: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  statusMotorista: { color: '#00E676', fontWeight: '600' },
  lista: { padding: 16 },
  card: { backgroundColor: '#2A2A2A', borderRadius: 10, padding: 16, marginBottom: 16, elevation: 3 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  veiculo: { fontSize: 16, fontWeight: 'bold', color: '#FFF', flex: 1 },
  valor: { fontSize: 18, fontWeight: 'bold', color: '#00E676' },
  distancia: { color: '#FFB300', fontSize: 13, marginBottom: 12 },
  rotaContainer: { backgroundColor: '#1E1E1E', padding: 10, borderRadius: 6, marginBottom: 14 },
  label: { fontSize: 11, color: '#888', textTransform: 'uppercase' },
  textoRota: { fontSize: 14, color: '#DDD', marginBottom: 6 },
  botoesContainer: { flexDirection: 'row', gap: 12 },
  botao: { flex: 1, paddingVertical: 12, borderRadius: 6, alignItems: 'center' },
  botaoRecusar: { backgroundColor: '#3E3E3E' },
  botaoAceitar: { backgroundColor: '#00E676' },
  textoBotaoRecusar: { color: '#FFF', fontWeight: 'bold' },
  textoBotaoAceitar: { color: '#121212', fontWeight: 'bold' },
  vazioContainer: { alignItems: 'center', marginTop: 60 },
  textoVazio: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  subtextoVazio: { color: '#888', fontSize: 14, marginTop: 4 },
});
