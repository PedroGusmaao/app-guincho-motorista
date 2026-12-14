import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../supabase';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);

  // Login com Email/Senha
  const handleLogin = async () => {
    if (!email || !senha) {
      Alert.alert('Erro', 'Preencha email e senha!');
      return;
    }

    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });

    setCarregando(false);

    if (error) {
      // Se der erro por usar chaves fictícias, descomente a linha abaixo para bypassar o teste:
      // router.replace('/');
      Alert.alert('Falha no Login', error.message);
    } else {
      router.replace('/'); // Vai para a Home dos chamados
    }
  };

  // Cadastro de novo motorista
  const handleCadastro = async () => {
    if (!email || !senha) {
      Alert.alert('Erro', 'Preencha email e senha!');
      return;
    }

    setCarregando(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password: senha,
    });

    setCarregando(false);

    if (error) {
      Alert.alert('Falha no Cadastro', error.message);
    } else {
      Alert.alert('Sucesso', 'Conta de motorista criada! Faça o login.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <View style={styles.header}>
        <Text style={styles.icone}>🚛</Text>
        <Text style={styles.titulo}>REBOQUE PRO</Text>
        <Text style={styles.subtitulo}>Acesso exclusivo para motoristas parceiros</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>E-mail</Text>
        <TextInput
          style={styles.input}
          placeholder="seuemail@exemplo.com"
          placeholderTextColor="#777"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Text style={styles.label}>Senha</Text>
        <TextInput
          style={styles.input}
          placeholder="Sua senha secreta"
          placeholderTextColor="#777"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
        />

        <TouchableOpacity 
          style={styles.botaoLogin} 
          onPress={handleLogin}
          disabled={carregando}
        >
          {carregando ? (
            <ActivityIndicator color="#121212" />
          ) : (
            <Text style={styles.textoBotaoLogin}>ENTRAR</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.botaoCadastro} 
          onPress={handleCadastro}
          disabled={carregando}
        >
          <Text style={styles.textoBotaoCadastro}>Quero me cadastrar</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  icone: {
    fontSize: 60,
    marginBottom: 10,
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#00E676',
    letterSpacing: 2,
  },
  subtitulo: {
    fontSize: 14,
    color: '#888',
    marginTop: 6,
    textAlign: 'center',
  },
  form: {
    backgroundColor: '#2A2A2A',
    padding: 20,
    borderRadius: 12,
  },
  label: {
    color: '#AAA',
    fontSize: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
    fontWeight: 'bold',
  },
  input: {
    backgroundColor: '#1E1E1E',
    color: '#FFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#3E3E3E',
  },
  botaoLogin: {
    backgroundColor: '#00E676',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  textoBotaoLogin: {
    color: '#121212',
    fontWeight: 'bold',
    fontSize: 16,
  },
  botaoCadastro: {
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  textoBotaoCadastro: {
    color: '#FFF',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});