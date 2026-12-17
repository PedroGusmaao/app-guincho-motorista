import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '../supabase';

// Raio progressivo: tempo de espera da chamada -> raio de busca
const ETAPAS_RAIO = [
  { ateSegundos: 45, raioKm: 5 },
  { ateSegundos: 90, raioKm: 10 },
  { ateSegundos: 135, raioKm: 20 },
  { ateSegundos: Infinity, raioKm: Infinity },
];

function raioAtualKm(criadaEm: string, agora: number) {
  const idadeSegundos = Math.max(
    0,
    (agora - new Date(criadaEm).getTime()) / 1000
  );

  const etapa = ETAPAS_RAIO.find(
    (item) => idadeSegundos <= item.ateSegundos
  );

  return etapa?.raioKm ?? Infinity;
}

function distanciaKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const raioTerra = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);

  return raioTerra * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function Home() {
  const router = useRouter();
  const [chamadas, setChamadas] = useState<any[]>([]);
  const [recusadas, setRecusadas] = useState<string[]>([]);
  const [localizacao, setLocalizacao] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [gpsNegado, setGpsNegado] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  const idsVisiveisRef = useRef<Set<string>>(new Set());
  const primeiraCargaRef = useRef(true);

  async function carregarChamadas() {
    const { data, error } = await supabase
      .from('chamadas')
      .select('*')
      .eq('status', 'aguardando')
      .order('created_at', { ascending: false });

    if (!error && data) setChamadas(data);
  }

  // GPS do motorista
  useEffect(() => {
    let inscricao: Location.LocationSubscription | null = null;

    (async () => {
      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        setGpsNegado(true);
        return;
      }

      const locInicial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setLocalizacao({
        latitude: locInicial.coords.latitude,
        longitude: locInicial.coords.longitude,
      });

      inscricao = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 50,
          timeInterval: 10000,
        },
        (novaLoc) => {
          setLocalizacao({
            latitude: novaLoc.coords.latitude,
            longitude: novaLoc.coords.longitude,
          });
        }
      );
    })();

    return () => {
      inscricao?.remove();
    };
  }, []);

  // Chamadas em tempo real
  useEffect(() => {
    carregarChamadas();

    const canal = supabase
      .channel('chamadas-novas')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chamadas' },
        () => {
          carregarChamadas();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  // Relógio para ampliar o raio mesmo sem chamada nova
  useEffect(() => {
    const intervalo = setInterval(() => {
      setAgora(Date.now());
    }, 5000);

    return () => clearInterval(intervalo);
  }, []);

  const chamadasVisiveis = useMemo(() => {
    return chamadas
      .filter((item) => !recusadas.includes(item.id))
      .map((item) => {
        const temCoordenadaCliente =
          item.latitude !== null &&
          item.latitude !== undefined &&
          item.longitude !== null &&
          item.longitude !== undefined;

        const distanciaAteCliente =
          localizacao && temCoordenadaCliente
            ? distanciaKm(
              localizacao.latitude,
              localizacao.longitude,
              Number(item.latitude),
              Number(item.longitude)
            )
            : null;

        const raio = raioAtualKm(item.created_at, agora);

        return {
          ...item,
          distanciaAteCliente,
          raioAtual: raio,
        };
      })
      .filter((item) => {
        // Sem GPS ou sem coordenada do cliente, mostra para não perder chamada.
        if (!localizacao || item.distanciaAteCliente === null) {
          return true;
        }

        return item.distanciaAteCliente <= item.raioAtual;
      })
      .sort((a, b) => {
        const distA = a.distanciaAteCliente ?? 9999;
        const distB = b.distanciaAteCliente ?? 9999;
        return distA - distB;
      });
  }, [chamadas, recusadas, localizacao, agora]);

  // Vibra quando uma chamada entra no raio do motorista
  useEffect(() => {
    const idsAtuais = new Set(chamadasVisiveis.map((item) => item.id));

    if (!primeiraCargaRef.current) {
      const entrouNova = chamadasVisiveis.some(
        (item) => !idsVisiveisRef.current.has(item.id)
      );

      if (entrouNova) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        );
      }
    }

    idsVisiveisRef.current = idsAtuais;
    primeiraCargaRef.current = false;
  }, [chamadasVisiveis]);

  const handleAceitar = async (item: any) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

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
        id: item.id,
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
    setRecusadas((prev) => [...prev, id]);
  };

  const formatarKm = (valor: number) =>
    valor.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.veiculo}>{item.veiculo}</Text>
        <Text style={styles.valor}>
          R$ {Number(item.valor).toFixed(2).replace('.', ',')}
        </Text>
      </View>

      <Text style={styles.distancia}>
        📍{' '}
        {item.distanciaAteCliente !== null
          ? `Você está a ${formatarKm(item.distanciaAteCliente)} km do cliente`
          : 'Distância até o cliente a calcular'}
      </Text>

      <Text style={styles.raio}>
        Busca atual:{' '}
        {item.raioAtual === Infinity
          ? 'sem limite de raio'
          : `até ${item.raioAtual} km`}
      </Text>

      {item.distancia_km ? (
        <Text style={styles.distanciaReboque}>
          Reboque: {formatarKm(Number(item.distancia_km))} km até o destino
        </Text>
      ) : null}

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
        <Text
          style={[
            styles.statusMotorista,
            gpsNegado && styles.statusGpsNegado,
          ]}
        >
          {gpsNegado
            ? '● GPS desligado'
            : localizacao
              ? '● Disponível'
              : '● Buscando GPS...'}
        </Text>
      </View>

      <FlatList
        data={chamadasVisiveis}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          <View style={styles.vazioContainer}>
            <Text style={styles.textoVazio}>
              Nenhuma ocorrência no seu raio.
            </Text>
            <Text style={styles.subtextoVazio}>
              A busca começa em 5 km e amplia automaticamente se ninguém
              perto aceitar.
            </Text>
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
  statusGpsNegado: { color: '#FF5252' },
  lista: { padding: 16 },
  card: {
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  veiculo: { fontSize: 16, fontWeight: 'bold', color: '#FFF', flex: 1 },
  valor: { fontSize: 18, fontWeight: 'bold', color: '#00E676' },
  distancia: { color: '#FFB300', fontSize: 13, marginBottom: 4 },
  raio: { color: '#00E676', fontSize: 12, marginBottom: 4 },
  distanciaReboque: { color: '#AAA', fontSize: 12, marginBottom: 12 },
  rotaContainer: {
    backgroundColor: '#1E1E1E',
    padding: 10,
    borderRadius: 6,
    marginBottom: 14,
  },
  label: { fontSize: 11, color: '#888', textTransform: 'uppercase' },
  textoRota: { fontSize: 14, color: '#DDD', marginBottom: 6 },
  botoesContainer: { flexDirection: 'row', gap: 12 },
  botao: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  botaoRecusar: { backgroundColor: '#3E3E3E' },
  botaoAceitar: { backgroundColor: '#00E676' },
  textoBotaoRecusar: { color: '#FFF', fontWeight: 'bold' },
  textoBotaoAceitar: { color: '#121212', fontWeight: 'bold' },
  vazioContainer: { alignItems: 'center', marginTop: 60, paddingHorizontal: 24 },
  textoVazio: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  subtextoVazio: {
    color: '#888',
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
});