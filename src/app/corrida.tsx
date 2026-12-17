import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../supabase';

export default function Corrida() {
  const router = useRouter();
  const { id, cliente, veiculo, origem, destino, valor, latitude, longitude } = useLocalSearchParams();

  // Coordenada REAL do cliente, gravada na chamada quando ele pediu o guincho
  const latCliente = Number(latitude);
  const lngCliente = Number(longitude);
  const temCoordenadaCliente =
    Number.isFinite(latCliente) && Number.isFinite(lngCliente) && latCliente !== 0 && lngCliente !== 0;

  const mapRef = useRef<MapView>(null);
  const [localizacao, setLocalizacao] = useState<{ latitude: number; longitude: number } | null>(null);
  const [localCliente, setLocalCliente] = useState<{ latitude: number; longitude: number } | null>(null);
  const [carregandoGps, setCarregandoGps] = useState(true);
  const [rota, setRota] = useState<{ latitude: number; longitude: number }[]>([]);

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

      // 2. Carro quebrado na coordenada real do cliente (sem simulação).
      // Se o cliente pediu sem GPS, o mapa mostra só o guincho e os botões
      // de navegação usam o endereço de origem digitado.
      setLocalizacao(motoristaCoord);
      setLocalCliente(
        temCoordenadaCliente ? { latitude: latCliente, longitude: lngCliente } : null
      );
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

  // Navega pela coordenada real quando existe; senão, pelo endereço digitado
  useEffect(() => {
    if (!localizacao || !localCliente) return;
    (async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${localizacao.longitude},${localizacao.latitude};${localCliente.longitude},${localCliente.latitude}?overview=full&geometries=geojson`;
        const resp = await fetch(url);
        const dados = await resp.json();
        const coords = dados.routes[0].geometry.coordinates.map(
          ([lng, lat]: number[]) => ({ latitude: lat, longitude: lng })
        );
        setRota(coords);
      } catch (e) { /* sem rota: fica a linha reta */ }
    })();
  }, [localizacao, localCliente]);

  const abrirGoogleMaps = () => {
    const destinoBusca = temCoordenadaCliente
      ? `${latCliente},${lngCliente}`
      : encodeURIComponent(origem as string);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${destinoBusca}`);
  };

  const abrirWaze = () => {
    if (temCoordenadaCliente) {
      Linking.openURL(`https://waze.com/ul?ll=${latCliente},${lngCliente}&navigate=yes`);
    } else {
      const enderecoFormatado = encodeURIComponent(origem as string);
      Linking.openURL(`https://waze.com/ul?q=${enderecoFormatado}&navigate=yes`);
    }
  };

  const finalizarReboque = async () => {
    if (!id) {
      alert('Não encontrei o código desta chamada.');
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('chamadas')
      .update({ status: 'concluida' })
      .eq('id', String(id))
      .eq('motorista_id', user?.id)
      .eq('status', 'aceita')
      .select();

    if (error || !data?.length) {
      alert('Não consegui finalizar o reboque. Tente novamente.');
      return;
    }

    alert('Reboque finalizado com sucesso!');
    router.back();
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
        ) : localizacao ? (
          <MapView
            ref={mapRef}
            style={styles.mapa}
            initialRegion={{
              latitude: localizacao.latitude,
              longitude: localizacao.longitude,
              latitudeDelta: 0.03,
              longitudeDelta: 0.03,
            }}
            onMapReady={() => {
              if (localCliente) {
                mapRef.current?.fitToCoordinates([localizacao, localCliente], {
                  edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
                  animated: true,
                });
              }
            }}
          >
            {/* 1. Marcador do Reboque */}
            <Marker
              coordinate={localizacao}
              title="Você (Guincho)"
              description="Sua viatura a caminho"
              pinColor="blue"
            />

            {/* 2. Marcador do Carro Quebrado (coordenada real do cliente) */}
            {localCliente && (
              <Marker
                coordinate={localCliente}
                title={`Carro de ${cliente}`}
                description={veiculo as string}
                pinColor="red"
              />
            )}

            {/* 3. Traçado NATIVO conectando os dois pontos */}
            {localCliente && (
              <Polyline
                coordinates={rota.length ? rota : [localizacao, localCliente]}
                strokeColor="#00E676"
                strokeWidth={4}
              />
            )}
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

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={[styles.botaoGPS, { flex: 1 }]} onPress={abrirGoogleMaps}>
            <Text style={styles.textoBotaoGPS}>Google Maps</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.botaoGPS, { flex: 1, backgroundColor: '#33CCFF' }]} onPress={abrirWaze}>
            <Text style={[styles.textoBotaoGPS, { color: '#121212' }]}>Waze</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.divisor} />

        <Text style={styles.label}>Ponto de Encontro:</Text>
        <Text style={styles.enderecoTexto}>{origem}</Text>

        <Text style={styles.label}>Destino Final:</Text>
        <Text style={styles.enderecoTexto}>{destino}</Text>

        <TouchableOpacity
          style={styles.botaoFinalizar}
          onPress={finalizarReboque}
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