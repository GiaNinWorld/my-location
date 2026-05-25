import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
	StyleSheet,
	Text,
	View,
	FlatList,
	Button,
	ActivityIndicator,
	Alert,
} from 'react-native';
import * as SQLite from 'expo-sqlite';
import * as Location from 'expo-location';

const db = SQLite.openDatabaseSync("locations.db");


export default function App() {
	const [locations, setLocations] = useState([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		initDb();
		loadLocations();
	}, []);

	async function initDb() {
		await db.execAsync(`CREATE TABLE IF NOT EXISTS locations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            latitude REAL,
            longitude REAL,
            timestamp INTEGER
          );`).catch((err) => {
			console.warn('DB init async error', err);
		});
	}

	async function loadLocations() {
		setLoading(true);
		const rows = await db.getAllAsync('SELECT * FROM locations ORDER BY timestamp DESC')
			.catch((err) => {
				console.warn('Load error', err);
				setLoading(false);
			}
			);

		const items = rows.map(row => ({
			id: row.id,
			latitude: row.latitude,
			longitude: row.longitude,
			timestamp: row.timestamp,
		}));

		setLocations(items);
		setLoading(false);
	}

	async function addCurrentLocation() {
		try {
			setSaving(true);
			const { status } = await Location.requestForegroundPermissionsAsync();
			if (status !== 'granted') {
				Alert.alert('Permissão negada', 'Permissão de localização é necessária.');
				setSaving(false);
				return;
			}

			const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
			const { latitude, longitude } = loc.coords;
			const timestamp = Date.now();

			await db.execAsync(`INSERT INTO locations (latitude, longitude, timestamp) VALUES (${latitude}, ${longitude}, ${timestamp});`)
				.then(() => {
					loadLocations();
					setSaving(false);
				})
				.catch((err) => {
					console.warn('Insert async error', err);
					Alert.alert('Erro', 'Não foi possível salvar a localização.');
					setSaving(false);
				});
		} catch (err) {
			console.warn('Error getting location', err);
			Alert.alert('Erro', 'Não foi possível obter a localização.');
			setSaving(false);
		}
	}

	async function deleteLocation(id) {
		await db.execAsync(`DELETE FROM locations WHERE id = ${id};`)
			.then(() => loadLocations())
			.catch((err) => {
				console.warn('Delete async error', err);
				Alert.alert('Erro', 'Não foi possível deletar a localização.');
			});
	}

	function renderItem({ item }) {
		const date = new Date(item.timestamp);
		return (
			<View style={styles.item}>
				<View style={styles.itemRow}>
					<View style={styles.itemText}>
						<Text style={styles.coord}>Lat: {item.latitude.toFixed(6)}  Lon: {item.longitude.toFixed(6)}</Text>
						<Text style={styles.ts}>{date.toLocaleString()}</Text>
					</View>
					<Button title="🗑️" color="" onPress={() => deleteLocation(item.id)} />
				</View>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<Text style={styles.title}>Minhas Localizações</Text>

			<View style={styles.buttonRow}>
				<Button title={saving ? 'Salvando...' : 'Adicionar localização'} onPress={addCurrentLocation} disabled={saving} />
				<View style={{ width: 12 }} />
				<Button title="Atualizar" onPress={loadLocations} />
			</View>

			{loading ? (
				<ActivityIndicator style={{ marginTop: 24 }} />
			) : locations.length === 0 ? (
				<Text style={{ marginTop: 24 }}>Nenhuma localização salva ainda.</Text>
			) : (
				<FlatList
					data={locations}
					keyExtractor={(item) => item.id.toString()}
					renderItem={renderItem}
					style={{ width: '100%', marginTop: 12 }}
				/>
			)}

			<StatusBar style="auto" />
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#fff',
		alignItems: 'center',
		paddingTop: 48,
		paddingHorizontal: 16,
	},
	title: {
		fontSize: 20,
		fontWeight: '600',
	},
	buttonRow: {
		flexDirection: 'row',
		marginTop: 16,
		alignItems: 'center',
	},
	item: {
		padding: 12,
		borderBottomWidth: 1,
		borderColor: '#eee',
	},
	itemRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	itemText: {
		flex: 1,
		paddingRight: 10,
	},
	coord: {
		fontSize: 14,
	},
	ts: {
		fontSize: 12,
		color: '#666',
		marginTop: 4,
	},
});
