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

const DADOS_INICIAIS = [
  {
    id: '1',
    cliente: 'Carlos Eduardo',
    veiculo: 'Sedan (Pneu Furado)',
    distancia: '1.8 km',
    origem: 'Av. Paulista, 1000',
    destino: 'Oficina Central Auto',
    valor: 150.00,
  },
  {
    id: '2',
    cliente: 'Mariana Souza',
    veiculo: 'SUV (Pane Elétrica)',
    distancia: '4.2 km',
    origem: 'Rua Augusta, 800',
    destino: 'Concessionária Zona Sul',
    valor: 220.00,
  },
];

export default function Home() {
  const router = useRouter();
  const [chamados, setChamados] = useState(DADOS_INICIAIS);

  // SIMULADOR: Dispara um chamado surpresa após 7 segundos com vibração
  useEffect(() => {
    const timer = setTimeout(() => {
      // Vibração dupla estilo notificação de aplicativo de corrida
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const novoChamado = {
        id: String(Date.now()),
        cliente: 'Felipe Alcantara (NOVO)',
        veiculo: 'Caminhonete 4x4 (Sem bateria)',
        distancia: '0.9 km',
        origem: 'Av. Brigadeiro Faria Lima, 2200',
        destino: 'Auto Elétrica Rápida',
        valor: 280.00,
      };

      setChamados((prev) => [novoChamado, ...prev]);
    }, 7000);

    return () => clearTimeout(timer);
  }, []);

  const handleAceitar = (item: any) => {
    router.push({
      pathname: '/corrida',
      params: {
        cliente: item.cliente,
        veiculo: item.veiculo,
        origem: item.origem,
        destino: item.destino,
        valor: String(item.valor),
      },
    });
  };

  const handleRecusar = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setChamados((prev) => prev.filter(item => item.id !== id));
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.veiculo}>{item.veiculo}</Text>
        <Text style={styles.valor}>R$ {Number(item.valor).toFixed(2)}</Text>
      </View>

      <Text style={styles.distancia}>📍 {item.distancia} de você</Text>
      
      <View style={styles.rotaContainer}>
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
        <Text style={styles.tituloApp}>Central de Reboques</Text>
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