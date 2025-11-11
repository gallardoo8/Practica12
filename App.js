import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,dogecoin,solana&vs_currencies=usd&include_24hr_change=true';
const CACHE_KEY = '@crypto_cache';
const CACHE_TIMESTAMP_KEY = '@crypto_cache_timestamp';

export default function App() {
  const [cryptoData, setCryptoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  // Configuración de criptomonedas con sus colores y símbolos
  const cryptoConfig = {
    bitcoin: { name: 'Bitcoin', symbol: 'BTC', color: '#F7931A', icon: '₿' },
    ethereum: { name: 'Ethereum', symbol: 'ETH', color: '#627EEA', icon: 'Ξ' },
    dogecoin: { name: 'Dogecoin', symbol: 'DOGE', color: '#C3A634', icon: 'Ð' },
    solana: { name: 'Solana', symbol: 'SOL', color: '#14F195', icon: '◎' },
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Cargar datos iniciales: primero del caché, luego actualizar desde API
  const loadInitialData = async () => {
    try {
      // 1. Cargar datos del caché inmediatamente
      const cachedData = await loadFromCache();
      if (cachedData) {
        setCryptoData(cachedData.data);
        setLastUpdate(cachedData.timestamp);
        setLoading(false);
      }

      // 2. Actualizar desde la API en segundo plano
      await fetchCryptoData(false);
    } catch (err) {
      console.error('Error loading initial data:', err);
      setLoading(false);
    }
  };

  // Cargar datos del caché local
  const loadFromCache = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CACHE_KEY);
      const cachedTimestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
      
      if (cachedData && cachedTimestamp) {
        return {
          data: JSON.parse(cachedData),
          timestamp: new Date(cachedTimestamp),
        };
      }
      return null;
    } catch (err) {
      console.error('Error loading from cache:', err);
      return null;
    }
  };

  // Guardar datos en el caché
  const saveToCache = async (data) => {
    try {
      const timestamp = new Date();
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
      await AsyncStorage.setItem(CACHE_TIMESTAMP_KEY, timestamp.toISOString());
      setLastUpdate(timestamp);
    } catch (err) {
      console.error('Error saving to cache:', err);
    }
  };

  // Obtener datos desde la API
  const fetchCryptoData = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }
      setError(null);
      setIsOffline(false);

      const response = await fetch(API_URL, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      setCryptoData(data);
      await saveToCache(data);
      setError(null);
      setIsOffline(false);
    } catch (err) {
      console.error('Error fetching crypto data:', err);
      
      // Si hay datos en caché, mostramos esos en modo offline
      const cachedData = await loadFromCache();
      if (cachedData) {
        setIsOffline(true);
        setError('Modo offline: mostrando últimos datos guardados');
      } else {
        setError('Error al obtener datos. Verifica tu conexión a internet.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Manejar el pull-to-refresh
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCryptoData(false);
  };

  // Formatear el precio en USD
  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  // Formatear el porcentaje de cambio
  const formatChange = (change) => {
    const sign = change >= 0 ? '+' : '';
    return `${sign}${change.toFixed(2)}%`;
  };

  // Formatear la última actualización
  const formatLastUpdate = (date) => {
    if (!date) return '';
    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // diferencia en segundos

    if (diff < 60) return 'Hace un momento';
    if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `Hace ${Math.floor(diff / 3600)} h`;
    return date.toLocaleString('es-ES', { 
      day: '2-digit', 
      month: '2-digit', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  // Renderizar una tarjeta de criptomoneda
  const renderCryptoCard = (cryptoId) => {
    if (!cryptoData || !cryptoData[cryptoId]) return null;

    const config = cryptoConfig[cryptoId];
    const data = cryptoData[cryptoId];
    const price = data.usd;
    const change24h = data.usd_24h_change;
    const isPositive = change24h >= 0;

    return (
      <View key={cryptoId} style={[styles.card, { borderLeftColor: config.color }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cryptoIcon}>
            <Text style={styles.iconText}>{config.icon}</Text>
          </View>
          <View style={styles.cryptoInfo}>
            <Text style={styles.cryptoName}>{config.name}</Text>
            <Text style={styles.cryptoSymbol}>{config.symbol}</Text>
          </View>
        </View>
        
        <View style={styles.cardBody}>
          <Text style={styles.price}>{formatPrice(price)}</Text>
          <View style={[
            styles.changeBadge, 
            { backgroundColor: isPositive ? '#10b98150' : '#ef444450' }
          ]}>
            <Text style={[
              styles.changeText,
              { color: isPositive ? '#10b981' : '#ef4444' }
            ]}>
              {isPositive ? '↑' : '↓'} {formatChange(change24h)}
            </Text>
          </View>
        </View>
        
        <Text style={styles.changeLabel}>Cambio 24h</Text>
      </View>
    );
  };

  // Pantalla de carga inicial
  if (loading && !cryptoData) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
        <ActivityIndicator size="large" color="#00d4ff" />
        <Text style={styles.loadingText}>Cargando precios...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>💰 Crypto Tracker</Text>
        <Text style={styles.subtitle}>Precios en tiempo real</Text>
      </View>

      {/* Indicador de estado */}
      {(error || isOffline) && (
        <View style={[styles.statusBar, { backgroundColor: isOffline ? '#f59e0b' : '#ef4444' }]}>
          <Text style={styles.statusText}>
            {isOffline ? '📱 Modo Offline' : '⚠️ ' + error}
          </Text>
        </View>
      )}

      {/* Última actualización */}
      {lastUpdate && (
        <View style={styles.updateInfo}>
          <Text style={styles.updateText}>
            🕐 Última actualización: {formatLastUpdate(lastUpdate)}
          </Text>
        </View>
      )}

      {/* Lista de criptomonedas */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#00d4ff']}
            tintColor="#00d4ff"
            title="Actualizando..."
            titleColor="#8892b0"
          />
        }
      >
        {cryptoData && Object.keys(cryptoConfig).map(renderCryptoCard)}

        {/* Botón de actualización manual */}
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={() => fetchCryptoData(true)}
          disabled={loading}
        >
          <Text style={styles.refreshButtonText}>
            {loading ? '⏳ Actualizando...' : '🔄 Actualizar Precios'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1e',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#0f0f1e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#8892b0',
  },
  header: {
    backgroundColor: '#1a1a2e',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a3e',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ccd6f6',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#8892b0',
  },
  statusBar: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  statusText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  updateInfo: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: '#1a1a2e',
  },
  updateText: {
    color: '#8892b0',
    fontSize: 12,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  card: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  cryptoIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2a2a3e',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconText: {
    fontSize: 24,
  },
  cryptoInfo: {
    flex: 1,
  },
  cryptoName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ccd6f6',
    marginBottom: 2,
  },
  cryptoSymbol: {
    fontSize: 14,
    color: '#8892b0',
  },
  cardBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  price: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#00d4ff',
  },
  changeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  changeText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  changeLabel: {
    fontSize: 12,
    color: '#8892b0',
  },
  refreshButton: {
    backgroundColor: '#2a2a3e',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#00d4ff50',
  },
  refreshButtonText: {
    color: '#00d4ff',
    fontSize: 16,
    fontWeight: '600',
  },
});
