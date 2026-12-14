import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Corrida() {
  const router = useRouter();
  const { cliente, veiculo, origem, destino, valor } = useLocalSearchParams();

  const mapRef = useRef<MapView>(null);
  const [localizacao, setLocalizacao] = useState<{ latitude: number; longitude: number } | null>(null);
  const [localCliente, setLocalCliente] = useState<{ latitude: number; longitude: number } | null>(null);
  const [carregandoGps, setCarregandoGps] = useState(true);

  useEffect(() => {
    let inscricaoWatcher: Location.LocationSubscription | null = null;

    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        alert('Permissão de GPS negada.');
        setCarregandoGps(false);
        return;
      }

      // 1. Pega a coordenada inicial
      let locInicial = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const motoristaCoord = {
        latitude: locInicial.coords.latitude,
        longitude: locInicial.coords.longitude,
      };

      // 2. Simula o carro quebrado a cerca de 1km de distância do motorista
      const clienteCoord = {
        latitude: motoristaCoord.latitude + 0.007,
        longitude: motoristaCoord.longitude + 0.005,
      };

      setLocalizacao(motoristaCoord);
      setLocalCliente(clienteCoord);
      setCarregandoGps(false);

      // 3. Rastreamento contínuo: se o guincho se mexer, atualiza sem travar a tela
      inscricaoWatcher = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5, // Atualiza a cada 5 metros percorridos
        },
        (novaLoc) => {
          setLocalizacao({
            latitude: novaLoc.coords.latitude,
            longitude: novaLoc.coords.longitude,
          });
        }
      );
    })();

    // Desliga o GPS quando sair da tela para não comer bateria
    return () => {
      if (inscricaoWatcher) {
        inscricaoWatcher.remove();
      }
    };
  }, []);

  const abrirNavegador = () => {
    const enderecoFormatado = encodeURIComponent(origem as string);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${enderecoFormatado}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.mapaArea}>
        {carregandoGps ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00E676" />
            <Text style={styles.loadingText}>Conectando ao satélite GPS...</Text>
          </View>
        ) : localizacao && localCliente ? (
          <MapView
            ref={mapRef}
            style={styles.mapa}
            initialRegion={{
              latitude: localizacao.latitude,
              longitude: localizacao.longitude,
              latitudeDelta: 0.03,
              longitudeDelta: 0.03,
            }}
          >
            {/* 1. Marcador do Reboque */}
            <Marker
              coordinate={localizacao}
              title="Você (Guincho)"
              description="Sua viatura a caminho"
              pinColor="blue"
            />

            {/* 2. Marcador do Carro Quebrado */}
            <Marker
              coordinate={localCliente}
              title={`Carro de ${cliente}`}
              description={veiculo as string}
              pinColor="red"
            />

            {/* 3. Traçado NATIVO conectando os dois pontos */}
            <Polyline
              coordinates={[localizacao, localCliente]}
              strokeColor="#00E676"
              strokeWidth={4}
            />
          </MapView>
        ) : (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Sem sinal de GPS.</Text>
          </View>
        )}
      </View>

      <View style={styles.painelInferior}>
        <View style={styles.barraStatus}>
          <Text style={styles.statusTexto}>A CAMINHO DO RESGATE</Text>
          <Text style={styles.valorTexto}>R$ {Number(valor).toFixed(2)}</Text>
        </View>

        <Text style={styles.clienteNome}>{cliente}</Text>
        <Text style={styles.veiculoDescricao}>{veiculo}</Text>

        <TouchableOpacity style={styles.botaoGPS} onPress={abrirNavegador}>
          <Text style={styles.textoBotaoGPS}>Abrir no Google Maps / Waze</Text>
        </TouchableOpacity>

        <View style={styles.divisor} />

        <Text style={styles.label}>Ponto de Encontro:</Text>
        <Text style={styles.enderecoTexto}>{origem}</Text>

        <Text style={styles.label}>Destino Final:</Text>
        <Text style={styles.enderecoTexto}>{destino}</Text>

        <TouchableOpacity 
          style={styles.botaoFinalizar} 
          onPress={() => {
            alert('Reboque finalizado com sucesso!');
            router.back();
          }}
        >
          <Text style={styles.textoFinalizar}>FINALIZAR REBOQUE</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1E1E1E' },
  mapaArea: { flex: 1, backgroundColor: '#263238' },
  mapa: { width: '100%', height: '100%' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingText: { color: '#FFF', marginTop: 10, fontSize: 14 },
  painelInferior: { backgroundColor: '#121212', padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  barraStatus: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  statusTexto: { color: '#FFB300', fontWeight: 'bold', fontSize: 12, letterSpacing: 1 },
  valorTexto: { color: '#00E676', fontWeight: 'bold', fontSize: 20 },
  clienteNome: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  veiculoDescricao: { color: '#AAA', fontSize: 14, marginBottom: 10 },
  botaoGPS: { backgroundColor: '#0288D1', paddingVertical: 8, borderRadius: 6, alignItems: 'center', marginBottom: 10 },
  textoBotaoGPS: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
  divisor: { height: 1, backgroundColor: '#2C2C2C', marginVertical: 8 },
  label: { color: '#777', fontSize: 11, textTransform: 'uppercase' },
  enderecoTexto: { color: '#DDD', fontSize: 13, marginBottom: 4 },
  botaoFinalizar: { backgroundColor: '#E53935', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  textoFinalizar: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
});